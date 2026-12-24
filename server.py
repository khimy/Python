#!/usr/bin/env python3
"""Rawdah Quest server.

A location-based plant-finding game for Saudi neighbourhood gardens.
Run `python server.py` and open http://localhost:8000. Only the optional photo recognition
(recognise.py) needs a package; the game itself uses the standard library.
"""
import argparse
import base64
import csv
import hashlib
import hmac
import io
import json
import math
import mimetypes
import os
import random
import re
import secrets
import sqlite3
import threading
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from recognise import RecogniseError, choose

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
RIYADH = timezone(timedelta(hours=3))

RARITY_POINTS = {"common": 10, "uncommon": 25, "rare": 50, "legendary": 120}
LEVELS = [0, 100, 250, 500, 900, 1500, 2500, 4000, 6000, 9000]
SAME_PLANT_M = 16       # a second log of one species this close is the same plant
VERIFY_RANGE_M = 50     # how close you must stand to confirm someone's finding
VERIFY_POINTS = 15
CONFIRMED_POINTS = 5    # paid to the original finder
PIONEER_POINTS = 30     # first player ever to log a species
MAX_BODY = 4 * 1024 * 1024
MAX_PHOTO = 2_500_000
MIN_SECONDS_BETWEEN_FINDS = 5
IDENTIFY_PER_PLAYER = 40   # photo recognitions a day, to share a free allowance or cap a paid one
IDENTIFY_PER_DAY = 500
ADMIN_KEY_MIN = 12         # shorter admin passwords are refused
ADMIN_TRIES = 10           # wrong passwords allowed in ADMIN_WINDOW_S before a pause
ADMIN_WINDOW_S = 600

PLANTS = {p["id"]: p for p in json.loads((STATIC / "plants.json").read_text("utf-8"))}

SCHEMA = """
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  avatar TEXT NOT NULL, token_hash TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0,
  created_at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS findings (
  id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id),
  plant_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL,
  accuracy REAL NOT NULL, altitude REAL, photo TEXT,
  verify_of INTEGER REFERENCES findings(id), created_at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id),
  points INTEGER NOT NULL, kind TEXT NOT NULL, finding_id INTEGER, created_at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS badges (
  player_id INTEGER NOT NULL, badge_id TEXT NOT NULL, created_at REAL NOT NULL,
  PRIMARY KEY (player_id, badge_id));
CREATE TABLE IF NOT EXISTS species (
  id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS identifications (
  id TEXT PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id),
  photo_hash TEXT NOT NULL, result TEXT, created_at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS photos (name TEXT PRIMARY KEY, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS idx_identifications_time ON identifications(created_at);
CREATE INDEX IF NOT EXISTS idx_findings_player ON findings(player_id);
CREATE INDEX IF NOT EXISTS idx_findings_plant ON findings(plant_id);
CREATE INDEX IF NOT EXISTS idx_events_player ON events(player_id, created_at);
"""

# added after the first release; older databases get them on start
FINDING_COLUMNS = {"ai_confidence": "INTEGER", "attributes": "TEXT", "photo_hash": "TEXT"}


class ApiError(Exception):
    def __init__(self, status, code, **extra):
        super().__init__(code)
        self.status, self.code, self.extra = status, code, extra


def distance_m(lat1, lng1, lat2, lng2):
    """Great-circle distance in metres."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = (math.sin((p2 - p1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2)
    return 6371000 * 2 * math.asin(math.sqrt(a))


def level_for(score):
    return sum(1 for t in LEVELS if score >= t)


def local_day(ts):
    return datetime.fromtimestamp(ts, RIYADH).date()


def streak_days(days, today):
    """Consecutive days ending today (or yesterday, so a streak survives overnight)."""
    days = set(days)
    cur = today if today in days else today - timedelta(days=1)
    n = 0
    while cur in days:
        n += 1
        cur -= timedelta(days=1)
    return n


class Game:
    def __init__(self, data_dir, max_accuracy=50.0, demo=False, recogniser=None, identify_per_day=IDENTIFY_PER_DAY,
                 remote=None, admin_key=""):
        self.demo = demo  # hosted demo: visitors may ask for sample players near them
        self.data_dir = Path(data_dir)
        self.photo_dir = self.data_dir / "photos"
        self.remote = remote  # shared database (store.py) holding everything, photos too; None = the data folder
        if not remote:
            self.photo_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = self.data_dir / "rawdah.db"
        self.max_accuracy = max_accuracy
        self.recogniser = recogniser
        self.identify_per_day = identify_per_day
        self.admin_key = admin_key.strip()
        self.admin_misses = []
        self.lock = threading.Lock()
        self.extra = {}  # species players found that are not in plants.json
        with self.db() as c:
            c.executescript(SCHEMA)
        with self.db(write=True) as c:
            have = {row["name"] for row in c.execute("SELECT name FROM pragma_table_info('findings')")}
            for col, kind in FINDING_COLUMNS.items():
                if col not in have:
                    c.execute(f"ALTER TABLE findings ADD COLUMN {col} {kind}")
            c.execute("CREATE INDEX IF NOT EXISTS idx_findings_photo ON findings(photo_hash)")
            self._load_extra(c)

    @contextmanager
    def db(self, write=False):
        """One connection per unit of work: commit on success, roll back on error.

        With write=True nobody else can write until it ends, so what it checks stays true.
        """
        if self.remote:
            conn = self.remote.connect()
        else:
            conn = sqlite3.connect(self.db_path, timeout=10)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA journal_mode=WAL")
        try:
            if write:
                conn.begin() if self.remote else conn.execute("BEGIN IMMEDIATE")
            yield conn
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()

    # ---- species -------------------------------------------------------
    def _load_extra(self, c):
        self.extra = {row["id"]: json.loads(row["data"]) for row in c.execute("SELECT id, data FROM species")}

    def plant(self, plant_id):
        if not isinstance(plant_id, str):
            return None
        if plant_id.startswith("x_") and plant_id not in self.extra:
            with self.db() as c:  # another copy of the server may have added it
                self._load_extra(c)
        return PLANTS.get(plant_id) or self.extra.get(plant_id)

    def extra_species(self):
        """Species outside plants.json that someone has logged."""
        with self.db() as c:
            self._load_extra(c)
            logged = {row[0] for row in c.execute("SELECT DISTINCT plant_id FROM findings")}
        return [p for pid, p in self.extra.items() if pid in logged]

    def identify(self, player, body, headers=None, now=None):
        """Recognise the plant in a photo and remember the answer for add_finding."""
        now = now or time.time()
        if not self.recogniser or not self.recogniser.available(headers):
            raise ApiError(503, "ai_unavailable")
        raw = self.decode_photo(body.get("photo"))
        iid = secrets.token_urlsafe(12)
        with self.lock, self.db(write=True) as c:
            mine, everyone = c.execute(
                "SELECT COALESCE(SUM(player_id=?),0), COUNT(*) FROM identifications WHERE created_at>?",
                (player["id"], now - 86400)).fetchone()
            if mine >= IDENTIFY_PER_PLAYER or everyone >= self.identify_per_day:
                raise ApiError(429, "ai_limit")
            c.execute("INSERT INTO identifications VALUES (?,?,?,NULL,?)",
                      (iid, player["id"], hashlib.sha256(raw).hexdigest(), now))
        try:
            result = self.recogniser.identify(raw, headers)
        except RecogniseError as e:
            if e.code != "ai_no_answer":  # nothing was recognised, so it does not use up the allowance
                with self.lock, self.db(write=True) as c:
                    c.execute("DELETE FROM identifications WHERE id=?", (iid,))
            raise ApiError({"ai_unavailable": 503, "ai_limit": 429}.get(e.code, 422), e.code)
        with self.lock, self.db(write=True) as c:
            c.execute("UPDATE identifications SET result=? WHERE id=?", (json.dumps(result, ensure_ascii=False), iid))
        return {"id": iid, "photo": result["photo"], "attributes": result["attributes"],
                "candidates": [{**cand, "plant": self.plant(cand["plant"]["id"]) or cand["plant"]}
                               for cand in result["candidates"]]}

    def _recognised(self, player, body):
        """What the server itself recognised in this very photo: (attributes, {plant_id: candidate})."""
        iid = body.get("identify_id")
        if not isinstance(iid, str):
            return [], {}
        with self.db() as c:
            row = c.execute("SELECT photo_hash, result FROM identifications WHERE id=? AND player_id=?",
                            (iid, player["id"])).fetchone()
        if not row or not row["result"]:
            return [], {}
        if hashlib.sha256(self.decode_photo(body.get("photo"))).hexdigest() != row["photo_hash"]:
            return [], {}
        result = json.loads(row["result"])
        return result["attributes"], {cand["plant"]["id"]: cand for cand in result["candidates"]}

    # ---- players -------------------------------------------------------
    def create_player(self, name, avatar, is_demo=0, now=None):
        name = re.sub(r"\s+", " ", str(name or "")).strip()
        if not 2 <= len(name) <= 20:
            raise ApiError(400, "bad_name")
        avatar = str(avatar or "🌴")[:8]
        token = secrets.token_urlsafe(24)
        with self.lock, self.db(write=True) as c:
            try:
                cur = c.execute(
                    "INSERT INTO players(name, avatar, token_hash, is_demo, created_at) VALUES (?,?,?,?,?)",
                    (name, avatar, hashlib.sha256(token.encode()).hexdigest(), is_demo, now or time.time()))
            except sqlite3.IntegrityError:
                raise ApiError(409, "name_taken")
            return {"id": cur.lastrowid, "token": token}

    def player_by_token(self, token):
        if not token:
            return None
        with self.db() as c:
            return c.execute("SELECT * FROM players WHERE token_hash=?",
                             (hashlib.sha256(token.encode()).hexdigest(),)).fetchone()

    def stats(self, c, pid, now=None):
        now = now or time.time()
        score = c.execute("SELECT COALESCE(SUM(points),0) FROM events WHERE player_id=?", (pid,)).fetchone()[0]
        rows = c.execute("SELECT plant_id, accuracy, verify_of, created_at FROM findings WHERE player_id=?",
                         (pid,)).fetchall()
        species = {}
        for r in rows:
            species[r["plant_id"]] = species.get(r["plant_id"], 0) + 1
        level = level_for(score)
        return {
            "score": score,
            "level": level,
            "level_floor": LEVELS[level - 1],
            "level_next": LEVELS[level] if level < len(LEVELS) else None,
            "finds": sum(1 for r in rows if r["verify_of"] is None),
            "verifications": sum(1 for r in rows if r["verify_of"] is not None),
            "precise": sum(1 for r in rows if r["accuracy"] <= 10),
            "species": species,
            "streak": streak_days((local_day(r["created_at"]) for r in rows), local_day(now)),
            "badges": [r[0] for r in c.execute(
                "SELECT badge_id FROM badges WHERE player_id=? ORDER BY created_at", (pid,))],
        }

    def profile(self, player):
        with self.db() as c:
            return {"id": player["id"], "name": player["name"], "avatar": player["avatar"],
                    **self.stats(c, player["id"])}

    def _earned_badges(self, s):
        sp = [p for p in map(self.plant, s["species"]) if p]
        checks = {
            "first_find": s["finds"] + s["verifications"] >= 1,
            "five_species": len(sp) >= 5,
            "fifteen_species": len(sp) >= 15,
            "all_species": all(p in s["species"] for p in PLANTS),
            "discoverer": any(p.get("extra") for p in sp),
            "tree_hugger": sum(p["type"] == "tree" for p in sp) >= 5,
            "flower_power": sum(p["type"] in ("flower", "shrub") for p in sp) >= 5,
            "sharp_eye": s["precise"] >= 5,
            "streak_3": s["streak"] >= 3,
            "streak_7": s["streak"] >= 7,
            "verifier": s["verifications"] >= 5,
            "rare_find": any(p["rarity"] in ("rare", "legendary") for p in sp),
            "legend": any(p["rarity"] == "legendary" for p in sp),
            "collector_25": s["finds"] >= 25,
        }
        return [b for b, ok in checks.items() if ok]

    # ---- findings ------------------------------------------------------
    @staticmethod
    def decode_photo(data_url):
        m = re.match(r"^data:image/jpeg;base64,(.+)$", data_url if isinstance(data_url, str) else "", re.S)
        if not m:
            raise ApiError(400, "photo_required")
        try:
            raw = base64.b64decode(m.group(1), validate=True)
        except Exception:
            raise ApiError(400, "photo_required")
        if raw[:3] != b"\xff\xd8\xff":
            raise ApiError(400, "photo_required")
        if len(raw) > MAX_PHOTO:
            raise ApiError(413, "photo_too_large")
        return raw

    def save_photo(self, c, raw):
        name = secrets.token_hex(16) + ".jpg"
        if self.remote:
            c.execute("INSERT INTO photos VALUES (?,?)", (name, raw))
        else:
            (self.photo_dir / name).write_bytes(raw)
        return name

    def load_photo(self, name):
        if self.remote:
            with self.db() as c:
                row = c.execute("SELECT data FROM photos WHERE name=?", (name,)).fetchone()
            return row and row["data"]
        path = self.photo_dir / name
        return path.read_bytes() if path.is_file() else None

    def add_finding(self, player, body, now=None, photo_optional=False):
        now = now or time.time()
        pid = player["id"]
        attributes, recognised = self._recognised(player, body)
        chosen = recognised.get(body.get("plant_id")) if isinstance(body.get("plant_id"), str) else None
        plant = self.plant(body.get("plant_id")) or (chosen and chosen["plant"])
        if not plant:
            raise ApiError(400, "bad_plant")
        try:
            lat, lng, acc = float(body["lat"]), float(body["lng"]), float(body["accuracy"])
            alt = body.get("altitude")
            alt = float(alt) if alt is not None else None
        except (KeyError, TypeError, ValueError):
            raise ApiError(400, "bad_location")
        if not (-90 <= lat <= 90 and -180 <= lng <= 180 and 0 <= acc < 1e5) or math.isnan(lat + lng + acc):
            raise ApiError(400, "bad_location")
        if acc > self.max_accuracy:
            raise ApiError(422, "gps_weak", max_accuracy=self.max_accuracy)
        verify_of = body.get("verify_of")
        raw = None if photo_optional and not body.get("photo") else self.decode_photo(body.get("photo"))
        photo_hash = hashlib.sha256(raw).hexdigest() if raw else None
        if plant.get("extra") and plant["id"] not in self.extra:
            with self.lock, self.db(write=True) as c:
                c.execute("INSERT OR IGNORE INTO species VALUES (?,?,?)",
                          (plant["id"], json.dumps(plant, ensure_ascii=False), now))
                self._load_extra(c)

        with self.lock, self.db(write=True) as c:
            last = c.execute("SELECT MAX(created_at) FROM findings WHERE player_id=?", (pid,)).fetchone()[0]
            if last and 0 <= now - last < MIN_SECONDS_BETWEEN_FINDS:
                raise ApiError(429, "too_fast")
            before = self.stats(c, pid, now)
            breakdown = []
            target = None
            if raw and c.execute("SELECT 1 FROM findings WHERE photo_hash=?", (photo_hash,)).fetchone():
                raise ApiError(409, "duplicate_photo")

            if verify_of is not None:
                target = c.execute("SELECT * FROM findings WHERE id=? AND verify_of IS NULL",
                                   (verify_of,)).fetchone()
                if not target:
                    raise ApiError(404, "not_found")
                if target["player_id"] == pid:
                    raise ApiError(409, "own_finding")
                if c.execute("SELECT 1 FROM findings WHERE verify_of=? AND player_id=?",
                             (verify_of, pid)).fetchone():
                    raise ApiError(409, "already_verified")
                if distance_m(lat, lng, target["lat"], target["lng"]) > VERIFY_RANGE_M:
                    raise ApiError(422, "too_far")
                plant = self.plant(target["plant_id"])
                chosen = recognised.get(plant["id"])
                breakdown.append({"kind": "verify", "points": VERIFY_POINTS})
            else:
                near = [(distance_m(lat, lng, r["lat"], r["lng"]), r["id"], r["player_id"])
                        for r in c.execute("SELECT id, player_id, lat, lng FROM findings "
                                           "WHERE plant_id=? AND verify_of IS NULL", (plant["id"],))]
                if near and min(near)[0] <= SAME_PLANT_M:
                    _, fid, owner = min(near)
                    raise ApiError(409, "duplicate_own" if owner == pid else "duplicate_other", finding_id=fid)
                base = RARITY_POINTS[plant["rarity"]]
                breakdown.append({"kind": "base", "points": base})
                if not c.execute("SELECT 1 FROM findings WHERE plant_id=? LIMIT 1", (plant["id"],)).fetchone():
                    breakdown.append({"kind": "pioneer", "points": PIONEER_POINTS})

            new_species = plant["id"] not in before["species"]
            if new_species:
                breakdown.append({"kind": "new_species", "points": RARITY_POINTS[plant["rarity"]] * 2})
            if acc <= 10:
                breakdown.append({"kind": "precision", "points": 10})
            elif acc <= 20:
                breakdown.append({"kind": "precision", "points": 5})

            photo = self.save_photo(c, raw) if raw else None

            cur = c.execute(
                "INSERT INTO findings(player_id, plant_id, lat, lng, accuracy, altitude, photo, verify_of, created_at,"
                " ai_confidence, attributes, photo_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (pid, plant["id"], lat, lng, acc, alt, photo, verify_of, now,
                 chosen["confidence"] if chosen else None,
                 json.dumps(attributes, ensure_ascii=False) if attributes else None, photo_hash))
            fid = cur.lastrowid

            mid = self.stats(c, pid, now)
            if mid["streak"] >= 2 and mid["streak"] > before["streak"]:
                breakdown.append({"kind": "streak", "points": min(5 * mid["streak"], 30)})

            c.executemany("INSERT INTO events(player_id, points, kind, finding_id, created_at) VALUES (?,?,?,?,?)",
                          [(pid, b["points"], b["kind"], fid, now) for b in breakdown])
            if target is not None:
                c.execute("INSERT INTO events(player_id, points, kind, finding_id, created_at) VALUES (?,?,?,?,?)",
                          (target["player_id"], CONFIRMED_POINTS, "confirmed", fid, now))

            after = self.stats(c, pid, now)
            new_badges = [b for b in self._earned_badges(after) if b not in after["badges"]]
            c.executemany("INSERT OR IGNORE INTO badges VALUES (?,?,?)", [(pid, b, now) for b in new_badges])
            after["badges"] += new_badges

        return {
            "finding_id": fid, "plant_id": plant["id"], "plant": plant, "lat": lat, "lng": lng, "accuracy": acc,
            "photo": f"/photos/{photo}" if photo else None,
            "breakdown": breakdown, "total": sum(b["points"] for b in breakdown),
            "new_species": new_species, "is_verify": target is not None,
            "level_before": before["level"], "score_before": before["score"],
            "new_badges": new_badges,
            "me": {"id": pid, "name": player["name"], "avatar": player["avatar"], **after},
        }

    def findings(self, viewer_id=None, limit=2000):
        with self.db() as c:
            rows = c.execute(
                "SELECT f.*, p.name, p.avatar,"
                " (SELECT COUNT(*) FROM findings v WHERE v.verify_of=f.id) AS verifications,"
                " (SELECT COUNT(*) FROM findings v WHERE v.verify_of=f.id AND v.player_id=?) AS by_me"
                " FROM findings f JOIN players p ON p.id=f.player_id"
                " WHERE f.verify_of IS NULL ORDER BY f.created_at DESC LIMIT ?",
                (viewer_id or -1, limit)).fetchall()
        return [{
            "id": r["id"], "plant_id": r["plant_id"], "lat": r["lat"], "lng": r["lng"],
            "accuracy": r["accuracy"], "altitude": r["altitude"],
            "photo": f"/photos/{r['photo']}" if r["photo"] else None,
            "player": r["name"], "avatar": r["avatar"], "created_at": r["created_at"],
            "verifications": r["verifications"], "mine": r["player_id"] == viewer_id,
            "verified_by_me": bool(r["by_me"]), "ai_confidence": r["ai_confidence"],
            "attributes": json.loads(r["attributes"]) if r["attributes"] else [],
        } for r in rows]

    def leaderboard(self, period="all", viewer_id=None, now=None):
        since = (now or time.time()) - 7 * 86400 if period == "week" else 0
        with self.db() as c:
            rows = c.execute(
                "SELECT p.id, p.name, p.avatar, COALESCE(SUM(e.points),0) AS score,"
                " (SELECT COUNT(*) FROM findings f WHERE f.player_id=p.id AND f.created_at>=?) AS finds,"
                " (SELECT COUNT(DISTINCT plant_id) FROM findings f WHERE f.player_id=p.id AND f.created_at>=?) AS species"
                " FROM players p LEFT JOIN events e ON e.player_id=p.id AND e.created_at>=?"
                " GROUP BY p.id HAVING score>0 OR p.id=? ORDER BY score DESC, p.created_at ASC",
                (since, since, since, viewer_id or -1)).fetchall()
            totals = c.execute("SELECT COALESCE(SUM(points),0) s FROM events").fetchone()
            all_scores = dict(c.execute("SELECT player_id, SUM(points) FROM events GROUP BY player_id").fetchall())
        board = [{"rank": i + 1, "id": r["id"], "name": r["name"], "avatar": r["avatar"],
                  "score": r["score"], "finds": r["finds"], "species": r["species"],
                  "level": level_for(all_scores.get(r["id"], 0)), "me": r["id"] == viewer_id}
                 for i, r in enumerate(rows)]
        return {"period": period, "top": board[:50],
                "me": next((b for b in board if b["me"]), None), "players": len(board),
                "total_points": totals["s"]}

    def species_counts(self):
        with self.db() as c:
            rows = c.execute("SELECT plant_id, COUNT(*) n FROM findings WHERE verify_of IS NULL GROUP BY plant_id")
            counts = {r["plant_id"]: r["n"] for r in rows}
            players = c.execute("SELECT COUNT(*) FROM players").fetchone()[0]
        return {"counts": counts, "total": sum(counts.values()), "species_found": sum(p in PLANTS for p in counts),
                "extra_found": sum(p not in PLANTS for p in counts),
                "species_total": len(PLANTS), "players": players}

    # ---- export --------------------------------------------------------
    def export_rows(self, base_url=""):
        for f in sorted(self.findings(limit=1_000_000), key=lambda f: f["id"]):
            p = self.plant(f["plant_id"]) or {}
            yield {
                "id": f["id"], "plant_id": f["plant_id"], "name_en": p.get("name_en", ""),
                "name_ar": p.get("name_ar", ""), "scientific_name": p.get("sci", ""), "type": p.get("type", ""),
                "latitude": round(f["lat"], 7), "longitude": round(f["lng"], 7),
                "accuracy_m": round(f["accuracy"], 1), "altitude_m": f["altitude"],
                "found_by": f["player"],
                "found_at": datetime.fromtimestamp(f["created_at"], RIYADH).isoformat(timespec="seconds"),
                "confirmations": f["verifications"],
                "identified_by": "photo recognition" if f["ai_confidence"] is not None else "player",
                "recognition_confidence": f["ai_confidence"],
                "visible_attributes": "; ".join(f"{a['part']}: {a['en']}" for a in f["attributes"]),
                "photo_url": (base_url + f["photo"]) if f["photo"] else "",
            }

    def export_csv(self, base_url=""):
        rows = list(self.export_rows(base_url))
        out = io.StringIO()
        fields = ["id", "plant_id", "name_en", "name_ar", "scientific_name", "type", "latitude", "longitude",
                  "accuracy_m", "altitude_m", "found_by", "found_at", "confirmations", "identified_by",
                  "recognition_confidence", "visible_attributes", "photo_url"]
        w = csv.DictWriter(out, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
        return "﻿" + out.getvalue()  # BOM so Excel reads the Arabic names

    def export_geojson(self, base_url=""):
        feats = []
        for r in self.export_rows(base_url):
            lat, lng = r.pop("latitude"), r.pop("longitude")
            feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [lng, lat]}, "properties": r})
        return {"type": "FeatureCollection", "features": feats}

    # ---- demo data -----------------------------------------------------
    def seed_demo(self, lat, lng, seed=7):
        rnd = random.Random(seed)
        names = [("Noura", "🌸"), ("Faisal", "🌴"), ("Reem", "🦋"), ("Abdullah", "🐪"),
                 ("Lama", "🌙"), ("Saud", "🦅"), ("Hessa", "🌼"), ("Turki", "🌵")]
        weights = {"common": 12, "uncommon": 5, "rare": 2, "legendary": 0.4}
        ids = list(PLANTS)
        now = time.time()
        made = 0
        for i, (name, avatar) in enumerate(names):
            try:
                pid = self.create_player(f"{name} (demo)", avatar, is_demo=1, now=now - 12 * 86400)["id"]
            except ApiError:  # already there from an earlier seed
                with self.db() as c:
                    row = c.execute("SELECT id FROM players WHERE name=? AND is_demo=1", (f"{name} (demo)",)).fetchone()
                if not row:
                    continue
                pid = row["id"]
            player = {"id": pid, "name": name, "avatar": avatar}
            for k in range(rnd.randint(3, 16 - i)):
                plant_id = rnd.choices(ids, [weights[PLANTS[p]["rarity"]] for p in ids])[0]
                ang, dist = rnd.uniform(0, 2 * math.pi), rnd.uniform(25, 650)
                body = {"plant_id": plant_id,
                        "lat": lat + dist * math.cos(ang) / 111320,
                        "lng": lng + dist * math.sin(ang) / (111320 * math.cos(math.radians(lat))),
                        "accuracy": rnd.choice([4, 6, 8, 12, 18])}
                try:
                    self.add_finding(player, body, now=now - rnd.uniform(0, 9) * 86400 - k * 60, photo_optional=True)
                    made += 1
                except ApiError:
                    pass
        return made

    def seed_demo_near(self, lat, lng, radius_m=1500, max_total=3000):
        """Hosted demo only: give a visitor sample plants to walk to if none are near them yet."""
        if not self.demo or not (-90 <= lat <= 90 and -180 <= lng <= 180):
            return 0
        with self.db() as c:
            rows = c.execute("SELECT lat, lng FROM findings WHERE verify_of IS NULL").fetchall()
        if len(rows) >= max_total or any(distance_m(lat, lng, r["lat"], r["lng"]) < radius_m for r in rows):
            return 0
        return self.seed_demo(lat, lng, seed=len(rows) + 1)

    # ---- removing players ----------------------------------------------
    def clear_demo(self):
        with self.lock, self.db(write=True) as c:
            ids = [r[0] for r in c.execute("SELECT id FROM players WHERE is_demo=1")]
            for pid in ids:
                self._remove_player(c, pid)
        return len(ids)

    def delete_player(self, player):
        """A player removes their own account with everything they logged."""
        with self.lock, self.db(write=True) as c:
            self._remove_player(c, player["id"])
        return {"deleted": True}

    def _remove_player(self, c, pid):
        # confirmations others made of these finds go too, with the points they gave
        rows = c.execute("SELECT id, photo FROM findings WHERE player_id=? OR verify_of IN"
                         " (SELECT id FROM findings WHERE player_id=?)", (pid, pid)).fetchall()
        self._remove_findings(c, rows)
        for table in ("events", "badges", "identifications"):
            c.execute(f"DELETE FROM {table} WHERE player_id=?", (pid,))
        c.execute("DELETE FROM players WHERE id=?", (pid,))

    def _remove_findings(self, c, rows):
        c.executemany("DELETE FROM events WHERE finding_id=?", [(r["id"],) for r in rows])
        c.executemany("DELETE FROM findings WHERE id=?",
                      [(r["id"],) for r in sorted(rows, key=lambda r: -r["id"])])  # confirmations first
        for name in [r["photo"] for r in rows if r["photo"]]:
            if self.remote:
                c.execute("DELETE FROM photos WHERE name=?", (name,))
            else:
                (self.photo_dir / name).unlink(missing_ok=True)

    # ---- admin ---------------------------------------------------------
    def check_admin(self, key, now=None):
        now = now or time.time()
        if len(self.admin_key) < ADMIN_KEY_MIN:
            raise ApiError(503, "admin_off")
        self.admin_misses = [t for t in self.admin_misses if now - t < ADMIN_WINDOW_S]
        if len(self.admin_misses) >= ADMIN_TRIES:
            raise ApiError(429, "admin_wait")
        if not isinstance(key, str) or not hmac.compare_digest(key.strip().encode(), self.admin_key.encode()):
            self.admin_misses.append(now)
            raise ApiError(403, "admin_wrong")

    def remove_finding(self, finding_id):
        """Take a wrong find off the map with its photo, its confirmations and the points they all gave."""
        if type(finding_id) is not int:
            raise ApiError(400, "bad_request")
        with self.lock, self.db(write=True) as c:
            if not c.execute("SELECT 1 FROM findings WHERE id=? AND verify_of IS NULL", (finding_id,)).fetchone():
                raise ApiError(404, "not_found")
            rows = c.execute("SELECT id, player_id, photo FROM findings WHERE id=? OR verify_of=?",
                             (finding_id, finding_id)).fetchall()
            self._remove_findings(c, rows)
            for pid in {r["player_id"] for r in rows}:
                s = self.stats(c, pid)
                # streak badges stay: a streak that has ended cannot be worked out again
                lost = set(s["badges"]) - set(self._earned_badges(s)) - {"streak_3", "streak_7"}
                c.executemany("DELETE FROM badges WHERE player_id=? AND badge_id=?", [(pid, b) for b in lost])
        return {"removed": finding_id, "confirmations": len(rows) - 1}


class Handler(BaseHTTPRequestHandler):
    game: Game = None
    server_version = "RawdahQuest/1.0"

    def log_message(self, fmt, *args):
        if not getattr(self.server, "quiet", False):
            super().log_message(fmt, *args)

    def _send(self, status, body, ctype, extra=None):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, obj, status=200):
        self._send(status, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8",
                   {"Cache-Control": "no-store"})

    def _player(self, required=True):
        p = self.game.player_by_token(self.headers.get("X-Token"))
        if not p and required:
            raise ApiError(401, "unauthorized")
        return p

    def _body(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise ApiError(400, "bad_request")
        if n > MAX_BODY:
            raise ApiError(413, "photo_too_large")
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            raise ApiError(400, "bad_request")
        if not isinstance(data, dict):
            raise ApiError(400, "bad_request")
        return data

    def _base_url(self):
        proto = self.headers.get("X-Forwarded-Proto", "http")
        return f"{proto}://{self.headers.get('Host', 'localhost')}"

    def _file(self, path, cache):
        if not path.is_file():
            return self._json({"error": "not_found"}, 404)
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if path.suffix == ".webmanifest":
            ctype = "application/manifest+json"
        if ctype.startswith("text/") or ctype.endswith(("json", "javascript")):
            ctype += "; charset=utf-8"
        self._send(200, path.read_bytes(), ctype, {"Cache-Control": cache})

    def _route(self, method):
        url = urlparse(self.path)
        path, q = url.path, parse_qs(url.query)
        g = self.game
        if method == "POST":
            if path == "/api/players":
                b = self._body()
                created = g.create_player(b.get("name"), b.get("avatar"))
                player = g.player_by_token(created["token"])
                return self._json({"token": created["token"], "me": g.profile(player)}, 201)
            if path == "/api/findings":
                return self._json(g.add_finding(self._player(), self._body()), 201)
            if path == "/api/identify":
                return self._json(g.identify(self._player(), self._body(), self.headers))
            if path in ("/api/admin/check", "/api/admin/remove"):
                b = self._body()
                g.check_admin(b.get("key"))
                return self._json({"ok": True} if path.endswith("check") else g.remove_finding(b.get("id")))
            if path == "/api/me/delete":
                return self._json(g.delete_player(self._player()))
            if path == "/api/demo/seed":
                b = self._body()
                try:
                    lat, lng = float(b.get("lat")), float(b.get("lng"))
                except (TypeError, ValueError):
                    raise ApiError(400, "bad_location")
                return self._json({"seeded": g.seed_demo_near(lat, lng)})
            raise ApiError(404, "not_found")

        if path == "/api/me":
            return self._json(g.profile(self._player()))
        if path == "/api/config":
            return self._json({"max_accuracy": g.max_accuracy, "verify_range": VERIFY_RANGE_M, "same_plant": SAME_PLANT_M,
                               "saved": bool(g.remote), "demo": g.demo,
                               "levels": LEVELS, "rarity_points": RARITY_POINTS,
                               "recognition": bool(g.recogniser and g.recogniser.available(self.headers))})
        if path == "/api/species":
            return self._json(g.extra_species())
        if path == "/api/findings":
            p = self._player(required=False)
            return self._json(g.findings(p["id"] if p else None))
        if path == "/api/leaderboard":
            p = self._player(required=False)
            period = "week" if q.get("period", [""])[0] == "week" else "all"
            return self._json(g.leaderboard(period, p["id"] if p else None))
        if path == "/api/stats":
            return self._json(g.species_counts())
        if path == "/api/export.csv":
            return self._send(200, g.export_csv(self._base_url()).encode("utf-8"), "text/csv; charset=utf-8",
                              {"Content-Disposition": 'attachment; filename="rawdah-findings.csv"'})
        if path == "/api/export.geojson":
            return self._send(200, json.dumps(g.export_geojson(self._base_url()), ensure_ascii=False).encode(),
                              "application/geo+json",
                              {"Content-Disposition": 'attachment; filename="rawdah-findings.geojson"'})
        if path.startswith("/api/"):
            raise ApiError(404, "not_found")
        m = re.fullmatch(r"/photos/([a-f0-9]{32}\.jpg)", path)
        if m:
            raw = g.load_photo(m.group(1))
            if not raw:
                raise ApiError(404, "not_found")
            return self._send(200, raw, "image/jpeg",
                              {"Cache-Control": "public, max-age=31536000, s-maxage=600, immutable"})
        rel = {"/": "index.html", "/admin": "admin.html"}.get(path) or path.lstrip("/")
        target = (STATIC / rel).resolve()
        if STATIC not in target.parents:
            raise ApiError(404, "not_found")
        return self._file(target, "no-cache")

    def _handle(self, method):
        try:
            self._route(method)
        except ApiError as e:
            self._json({"error": e.code, **e.extra}, e.status)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # keep the server up, report a clean 500
            self.log_error("unhandled: %r", e)
            self._json({"error": "server_error"}, 500)

    def do_GET(self):
        self._handle("GET")

    def do_HEAD(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")


def make_server(game, host="0.0.0.0", port=8000, quiet=False):
    handler = type("BoundHandler", (Handler,), {"game": game})
    srv = ThreadingHTTPServer((host, port), handler)
    srv.daemon_threads = True
    srv.quiet = quiet
    return srv


def main():
    ap = argparse.ArgumentParser(description="Rawdah Quest: find the plants of your neighbourhood gardens")
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--data", default=str(ROOT / "data"), help="folder for the database and photos")
    ap.add_argument("--max-accuracy", type=float, default=50.0,
                    help="reject findings whose GPS accuracy is worse than this many metres")
    ap.add_argument("--demo", action="store_true",
                    help="public demo mode: visitors get sample players and plants around wherever they are")
    ap.add_argument("--seed-demo", metavar="LAT,LNG", help="add demo players and findings around a point, then exit")
    ap.add_argument("--clear-demo", action="store_true", help="remove demo players and their findings, then exit")
    ap.add_argument("--identify-per-day", type=int, default=IDENTIFY_PER_DAY,
                    help="most photo recognitions per day, all players together")
    args = ap.parse_args()

    game = Game(args.data, args.max_accuracy, demo=args.demo, recogniser=choose(PLANTS),
                identify_per_day=args.identify_per_day, admin_key=os.environ.get("RAWDAH_ADMIN_KEY", ""))
    if args.clear_demo:
        print(f"Removed {game.clear_demo()} demo players")
        return
    if args.seed_demo:
        lat, lng = (float(x) for x in args.seed_demo.split(","))
        print(f"Added {game.seed_demo(lat, lng)} demo findings around {lat},{lng}")
        return
    srv = make_server(game, args.host, args.port)
    print(f"Rawdah Quest is running on http://localhost:{args.port}  (data in {game.data_dir})")
    print("Photo recognition is " + ("on" if game.recogniser.available() else "off: see README.md to turn it on"))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nBye")


if __name__ == "__main__":
    main()
