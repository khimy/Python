import base64
import itertools
import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

import server
from server import ApiError, Game

JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"0" * 64).decode()
_shots = itertools.count()
DAY = 86400
T0 = 1_800_000_000  # fixed clock so streak maths is deterministic


def shot():
    """A new photo each time: the same one may not be used twice."""
    return "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0%064d" % next(_shots)).decode()


def find(plant, lat=24.7136, lng=46.6753, acc=5, **kw):
    return {"plant_id": plant, "lat": lat, "lng": lng, "accuracy": acc, "photo": shot(), **kw}


class GameTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.g = Game(self.tmp.name)
        self.a = self.player("Noura")
        self.b = self.player("Faisal")

    def player(self, name):
        return self.g.player_by_token(self.g.create_player(name, "🌴")["token"])

    def code(self, fn, *a, **kw):
        with self.assertRaises(ApiError) as cm:
            fn(*a, **kw)
        return cm.exception.code

    def test_first_find_scores_base_pioneer_new_species_precision(self):
        r = self.g.add_finding(self.a, find("date_palm"), now=T0)
        self.assertEqual({b["kind"]: b["points"] for b in r["breakdown"]},
                         {"base": 10, "pioneer": 30, "new_species": 20, "precision": 10})
        self.assertEqual(r["total"], 70)
        self.assertEqual(r["me"]["score"], 70)
        self.assertTrue(r["new_species"])
        self.assertIn("first_find", r["new_badges"])
        self.assertTrue(self.g.load_photo(r["photo"].split("/")[-1]).startswith(b"\xff\xd8\xff"))

    def test_second_plant_of_same_species_only_scores_base(self):
        self.g.add_finding(self.a, find("date_palm"), now=T0)
        r = self.g.add_finding(self.a, find("date_palm", lat=24.7146, acc=30), now=T0 + 60)
        self.assertEqual(r["breakdown"], [{"kind": "base", "points": 10}])
        self.assertEqual(r["me"]["species"], {"date_palm": 2})

    def test_same_plant_cannot_be_logged_twice(self):
        self.g.add_finding(self.a, find("date_palm"), now=T0)
        self.assertEqual(self.code(self.g.add_finding, self.a, find("date_palm", lat=24.71362), now=T0 + 60), "duplicate_own")
        self.assertEqual(self.code(self.g.add_finding, self.b, find("date_palm", lat=24.71362), now=T0 + 60), "duplicate_other")
        # a different species on the same spot is fine
        self.g.add_finding(self.b, find("bougainvillea"), now=T0 + 60)

    def test_same_type_within_16_m_is_one_plant(self):
        m = 1 / 111195  # degrees of latitude in a metre
        first = self.g.add_finding(self.a, find("date_palm"), now=T0)["finding_id"]
        for metres in (0, 10, 15.9):
            with self.assertRaises(server.ApiError) as cm:
                self.g.add_finding(self.b, find("date_palm", lat=24.7136 + metres * m), now=T0 + 60)
            self.assertEqual((cm.exception.code, cm.exception.extra), ("duplicate_other", {"finding_id": first}))
        self.g.add_finding(self.b, find("sidr", lat=24.7136), now=T0 + 60)  # another type may be right beside it
        second = self.g.add_finding(self.b, find("date_palm", lat=24.7136 + 16.2 * m), now=T0 + 120)["finding_id"]
        with self.assertRaises(server.ApiError) as cm:  # between the two: points at the nearest
            self.g.add_finding(self.a, find("date_palm", lat=24.7136 + 14 * m), now=T0 + 120)
        self.assertEqual((cm.exception.code, cm.exception.extra), ("duplicate_other", {"finding_id": second}))
        self.assertEqual(self.g.species_counts()["counts"], {"date_palm": 2, "sidr": 1})

    def test_a_photo_counts_once(self):
        photo = find("neem")["photo"]
        self.g.add_finding(self.a, find("neem", photo=photo), now=T0)
        self.assertEqual(self.code(self.g.add_finding, self.b, find("neem", lat=24.8, photo=photo), now=T0), "duplicate_photo")

    def test_a_player_can_be_removed_with_their_finds(self):
        mine = self.g.add_finding(self.a, find("neem"), now=T0)
        kept = self.g.add_finding(self.b, find("sidr"), now=T0)["finding_id"]
        self.g.add_finding(self.b, find("neem", verify_of=mine["finding_id"]), now=T0 + 60)
        self.g.add_finding(self.a, find("sidr", verify_of=kept), now=T0 + 60)
        self.g.delete_player(self.a)
        self.assertEqual([(f["id"], f["verifications"]) for f in self.g.findings()], [(kept, 0)])
        self.assertIsNone(self.g.load_photo(mine["photo"].split("/")[-1]))
        self.assertEqual(self.g.profile(self.b)["score"], 25 + 30 + 50 + 10)  # nothing left from the removed find
        self.player("Noura")  # the name is free again

    def test_admin_removes_a_wrong_find(self):
        wrong = self.g.add_finding(self.a, find("taif_rose"), now=T0)
        kept = self.g.add_finding(self.a, find("neem"), now=T0 + 60)["finding_id"]
        self.g.add_finding(self.b, find("taif_rose", verify_of=wrong["finding_id"]), now=T0 + 60)
        self.assertIn("legend", self.g.profile(self.a)["badges"])
        self.assertEqual(self.g.remove_finding(wrong["finding_id"]), {"removed": wrong["finding_id"], "confirmations": 1})
        self.assertEqual([f["id"] for f in self.g.findings()], [kept])
        self.assertIsNone(self.g.load_photo(wrong["photo"].split("/")[-1]))
        me = self.g.profile(self.a)
        self.assertEqual((me["score"], me["species"], me["badges"]), (10 + 30 + 20 + 10, {"neem": 1}, ["first_find"]))
        self.assertEqual((self.g.profile(self.b)["score"], self.g.profile(self.b)["badges"]), (0, []))
        for bad, code in ((wrong["finding_id"], "not_found"), ("1", "bad_request"), (None, "bad_request"), (True, "bad_request")):
            self.assertEqual(self.code(self.g.remove_finding, bad), code)
        self.g.add_finding(self.b, find("taif_rose"), now=T0 + 120)  # the spot is free again

    def test_admin_password(self):
        for unset in ("", "short"):
            self.g.admin_key = unset
            self.assertEqual(self.code(self.g.check_admin, unset, now=T0), "admin_off")
        self.g.admin_key = "كلمة سر طويلة"
        self.g.check_admin("كلمة سر طويلة ", now=T0)
        for wrong in ["", None, 5, "x"] + ["guess"] * 6:
            self.assertEqual(self.code(self.g.check_admin, wrong, now=T0), "admin_wrong")
        self.assertEqual(self.code(self.g.check_admin, "كلمة سر طويلة", now=T0 + 1), "admin_wait")
        self.g.check_admin("كلمة سر طويلة", now=T0 + 601)

    def test_rejects_bad_input(self):
        self.assertEqual(self.code(self.g.add_finding, self.a, find("date_palm", acc=80), now=T0), "gps_weak")
        self.assertEqual(self.code(self.g.add_finding, self.a, find("triffid"), now=T0), "bad_plant")
        self.assertEqual(self.code(self.g.add_finding, self.a, find("date_palm", lat=95), now=T0), "bad_location")
        self.assertEqual(self.code(self.g.add_finding, self.a, {**find("date_palm"), "photo": "data:image/jpeg;base64,AAAA"}, now=T0),
                         "photo_required")
        self.g.add_finding(self.a, find("date_palm"), now=T0)
        self.assertEqual(self.code(self.g.add_finding, self.a, find("neem"), now=T0 + 1), "too_fast")
        self.assertEqual(self.code(self.g.create_player, "noura", "🌴"), "name_taken")
        self.assertEqual(self.code(self.g.create_player, "x", "🌴"), "bad_name")

    def test_confirming_someone_elses_finding(self):
        fid = self.g.add_finding(self.a, find("taif_rose"), now=T0)["finding_id"]
        self.assertEqual(self.code(self.g.add_finding, self.a, find("taif_rose", verify_of=fid), now=T0 + 60), "own_finding")
        self.assertEqual(self.code(self.g.add_finding, self.b, find("taif_rose", lat=24.72, verify_of=fid), now=T0 + 60), "too_far")
        r = self.g.add_finding(self.b, find("taif_rose", lat=24.7137, verify_of=fid), now=T0 + 60)
        self.assertTrue(r["is_verify"])
        self.assertEqual({b["kind"]: b["points"] for b in r["breakdown"]}, {"verify": 15, "new_species": 240, "precision": 10})
        self.assertEqual(self.code(self.g.add_finding, self.b, find("taif_rose", lat=24.7137, verify_of=fid), now=T0 + 120),
                         "already_verified")
        self.assertEqual(self.g.profile(self.a)["score"], 120 + 30 + 240 + 10 + 5)  # +5 for being confirmed
        pins = self.g.findings(self.b["id"])
        self.assertEqual(len(pins), 1)  # confirmations are not separate pins
        self.assertEqual((pins[0]["verifications"], pins[0]["verified_by_me"], pins[0]["mine"]), (1, True, False))
        self.assertEqual(self.g.species_counts()["counts"], {"taif_rose": 1})

    def test_daily_streak_bonus(self):
        self.g.add_finding(self.a, find("date_palm"), now=T0)
        r = self.g.add_finding(self.a, find("neem", lat=24.72), now=T0 + DAY)
        self.assertIn({"kind": "streak", "points": 10}, r["breakdown"])
        self.assertEqual(r["me"]["streak"], 2)
        r = self.g.add_finding(self.a, find("ficus", lat=24.73), now=T0 + DAY + 60)
        self.assertNotIn("streak", [b["kind"] for b in r["breakdown"]])
        r = self.g.add_finding(self.a, find("lemon", lat=24.74), now=T0 + 4 * DAY)
        self.assertEqual(r["me"]["streak"], 1)

    def test_levels_and_leaderboard(self):
        self.assertEqual([server.level_for(s) for s in (0, 99, 100, 9000)], [1, 1, 2, 10])
        self.g.add_finding(self.a, find("date_palm"), now=T0)
        self.g.add_finding(self.b, find("juniper", lat=24.72), now=T0 + 10 * DAY)
        lb = self.g.leaderboard("all", self.a["id"], now=T0 + 10 * DAY)
        self.assertEqual([(r["name"], r["score"], r["rank"]) for r in lb["top"]], [("Faisal", 400, 1), ("Noura", 70, 2)])
        self.assertEqual(lb["me"]["rank"], 2)
        week = self.g.leaderboard("week", self.a["id"], now=T0 + 10 * DAY)
        self.assertEqual([(r["name"], r["score"]) for r in week["top"]], [("Faisal", 400), ("Noura", 0)])

    def test_export_and_demo_seed(self):
        self.g.add_finding(self.a, find("sidr"), now=T0)
        csv_text = self.g.export_csv("https://x.test")
        self.assertIn("السدر", csv_text)
        self.assertIn("24.7136,46.6753,5.0", csv_text)
        self.assertIn("https://x.test/photos/", csv_text)
        geo = self.g.export_geojson()
        self.assertEqual(geo["features"][0]["geometry"]["coordinates"], [46.6753, 24.7136])
        self.assertGreater(self.g.seed_demo(24.7136, 46.6753), 20)
        self.assertEqual(self.g.seed_demo_near(21.5, 39.2), 0)  # only in demo mode
        self.g.demo = True
        self.assertEqual(self.g.seed_demo_near(24.7140, 46.6750), 0)  # plants already nearby
        self.assertGreater(self.g.seed_demo_near(21.5, 39.2), 20)  # new area, same demo players
        self.assertEqual(self.g.clear_demo(), 8)
        self.assertEqual(self.g.species_counts()["total"], 1)


class HttpTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.srv = server.make_server(Game(self.tmp.name), "127.0.0.1", 0, quiet=True)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.base = f"http://127.0.0.1:{self.srv.server_address[1]}"

    def test_admin_needs_the_password(self):
        self.assertEqual(self.call("/admin")[0], 200)
        self.assertEqual(self.call("/api/admin/remove", {"id": 1})[0], 503)
        self.srv.RequestHandlerClass.game.admin_key = "long enough key"
        self.assertEqual(self.call("/api/admin/remove", {"id": 1})[0], 403)
        self.assertEqual(self.call("/api/admin/remove", {"id": 1, "key": "long enough key"})[0], 404)
        self.assertEqual(self.call("/api/admin/check", {"key": "long enough key"})[0], 200)

    def call(self, path, body=None, token=None):
        req = urllib.request.Request(self.base + path, data=json.dumps(body).encode() if body else None,
                                     headers={"X-Token": token or ""})
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, r.read(), r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read(), e.headers

    def test_full_round_trip(self):
        status, body, _ = self.call("/api/players", {"name": "Reem", "avatar": "🌸"})
        self.assertEqual(status, 201)
        token = json.loads(body)["token"]
        self.assertEqual(self.call("/api/me")[0], 401)
        self.assertEqual(json.loads(self.call("/api/me", token=token)[1])["name"], "Reem")
        status, body, _ = self.call("/api/findings", find("bougainvillea"), token)
        self.assertEqual(status, 201)
        photo = json.loads(body)["photo"]
        status, raw, headers = self.call(photo)
        self.assertEqual((status, headers["Content-Type"], raw[:3]), (200, "image/jpeg", b"\xff\xd8\xff"))
        self.assertEqual(len(json.loads(self.call("/api/findings")[1])), 1)
        self.assertEqual(json.loads(self.call("/api/leaderboard?period=week", token=token)[1])["me"]["rank"], 1)
        self.assertIn(b"Bougainvillea", self.call("/api/export.csv")[1])

    def test_static_files_and_path_safety(self):
        self.assertIn(b"Rawdah Quest", self.call("/")[1])
        self.assertEqual(self.call("/plants.json")[0], 200)
        self.assertEqual(self.call("/../server.py")[0], 404)
        self.assertEqual(self.call("/photos/../rawdah.db")[0], 404)
        self.assertEqual(self.call("/api/nope")[0], 404)


if __name__ == "__main__":
    unittest.main()
