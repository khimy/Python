"""Runs the whole game against a stand-in for Turso's HTTP API (the /v2/pipeline protocol over SQLite)."""
import base64
import http.server
import json
import secrets
import sqlite3
import tempfile
import threading
import time
import unittest
import unittest.mock
from pathlib import Path

import store
from server import ApiError, Game
from tests import test_game
from tests.test_game import T0, find


def dec(v):
    return {"null": lambda: None, "integer": lambda: int(v["value"]), "float": lambda: float(v["value"]),
            "text": lambda: v["value"], "blob": lambda: base64.b64decode(v["base64"])}[v["type"]]()


def enc(v):
    if v is None:
        return {"type": "null"}
    if isinstance(v, bytes):  # the real server leaves the padding out
        return {"type": "blob", "base64": base64.b64encode(v).decode().rstrip("=")}
    return {"type": {int: "integer", float: "float", str: "text"}[type(v)], "value": str(v) if isinstance(v, int) else v}


class FakeTurso(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    wbufsize, disable_nagle_algorithm = -1, True  # one packet per reply
    file, streams, delay = None, {}, 0

    def log_message(self, *args):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.headers["Authorization"] != "Bearer tok" or self.path != "/v2/pipeline":
            return self.reply(401, {"error": "Unauthorized"})
        conn = self.streams.pop(body["baton"]) if body["baton"] else sqlite3.connect(
            self.file, isolation_level=None, check_same_thread=False, timeout=0.05)
        results, closed = [], False
        for r in body["requests"]:
            try:
                res = {"type": r["type"]}
                if r["type"] == "execute":
                    time.sleep(self.delay)
                    cur = conn.execute(r["stmt"]["sql"], [dec(a) for a in r["stmt"]["args"]] if "args" in r["stmt"] else [])
                    res["result"] = {"cols": [{"name": d[0]} for d in cur.description or []],
                                     "rows": [[enc(v) for v in row] for row in cur],
                                     "affected_row_count": 0, "last_insert_rowid": str(cur.lastrowid or 0)}
                elif r["type"] == "sequence":
                    conn.executescript(r["sql"])
                else:
                    closed = True
                results.append({"type": "ok", "response": res})
            except sqlite3.Error as e:
                code = "SQLITE_BUSY" if "locked" in str(e) else "SQLITE_CONSTRAINT" if "constraint" in str(e) else "SQLITE_ERROR"
                results.append({"type": "error", "error": {"message": str(e), "code": code}})
        baton = None
        if closed:
            conn.close()
        else:
            baton = secrets.token_hex(8)
            self.streams[baton] = conn
        self.reply(200, {"baton": baton, "base_url": None, "results": results})

    def reply(self, status, obj):
        data = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class Remote:
    def start(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.nowhere = Path(tmp.name) / "unused"
        self.fake = type("Fake", (FakeTurso,), {"file": tmp.name + "/turso.db", "streams": {}})
        with sqlite3.connect(self.fake.file) as c:
            c.execute("PRAGMA journal_mode=WAL")
        c.close()
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), self.fake)
        srv.daemon_threads = True
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        self.url = f"http://127.0.0.1:{srv.server_address[1]}"

    def game(self):
        """A separate copy of the app on the same database, as Vercel runs them."""
        return Game(self.nowhere, remote=store.Turso(self.url, "tok"))


class SharedGameTest(Remote, test_game.GameTest):
    """Every rule in GameTest, on the shared database."""
    def setUp(self):
        self.start()
        self.g = self.game()
        self.a, self.b = self.players(self.g)

    @staticmethod
    def players(g):
        return tuple(g.player_by_token(g.create_player(n, "🌴")["token"]) for n in ("Noura", "Faisal"))

    def test_another_copy_sees_everything(self):
        photo = find("neem")["photo"]
        r = self.g.add_finding(self.a, find("neem", photo=photo), now=T0)
        other = self.game()
        self.assertEqual([f["id"] for f in other.findings()], [r["finding_id"]])
        self.assertEqual(other.profile(self.a)["score"], self.g.profile(self.a)["score"])
        self.assertEqual(other.load_photo(r["photo"].split("/")[-1]), base64.b64decode(photo.split(",")[1]))
        self.assertIsNone(other.load_photo("f" * 32 + ".jpg"))
        self.assertFalse(self.nowhere.exists())  # nothing is left on the function's own disk

    def test_simultaneous_logs_of_one_plant_are_saved_once(self):
        self.fake.delay = 0.005
        copies, start, out = [self.game(), self.game()], threading.Barrier(2), []

        def log(g, player):
            start.wait()
            try:
                g.add_finding(player, find("date_palm"), now=T0)
                out.append("saved")
            except ApiError as e:
                out.append(e.code)
        threads = [threading.Thread(target=log, args=x) for x in zip(copies, (self.a, self.b))]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual(sorted(out), ["duplicate_other", "saved"])
        self.assertEqual(self.g.species_counts()["counts"], {"date_palm": 1})

    def test_a_failure_undoes_everything(self):
        with unittest.mock.patch.object(self.g, "_earned_badges", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                self.g.add_finding(self.a, find("neem"), now=T0)
        self.assertEqual((self.g.findings(), self.g.profile(self.a)["score"]), ([], 0))
        self.assertEqual(self.fake.streams, {})
        self.g.add_finding(self.a, find("neem"), now=T0)

    def test_errors_never_show_the_token(self):
        with self.assertRaises(store.StoreError) as cm:
            Game(self.nowhere, remote=store.Turso(self.url, "very-secret"))
        self.assertIn("401", str(cm.exception))
        self.assertNotIn("very-secret", str(cm.exception))


class EnvTest(unittest.TestCase):
    def test_finds_the_connected_database(self):
        self.assertIsNone(store.from_env({}))
        for prefix in ("", "STORAGE_"):
            t = store.from_env({prefix + "TURSO_DATABASE_URL": "libsql://a-b.turso.io", prefix + "TURSO_AUTH_TOKEN": "k"})
            self.assertEqual((t.url, t.token), ("https://a-b.turso.io", "k"))
        with self.assertRaises(store.StoreError):
            store.from_env({"TURSO_DATABASE_URL": "libsql://a"})
