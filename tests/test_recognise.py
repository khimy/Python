import contextlib
import io
import json
import sqlite3
import tempfile
import types
import unittest
from unittest import mock

import recognise
import server
from recognise import PlantNet, RecogniseError, Recogniser
from server import PLANTS, ApiError, Game
from tests.test_game import DAY, JPEG, T0, find

OTHER_JPEG = JPEG[:-4] + "MDAw"


def guess(**kw):
    return {"list_id": "none", "scientific_name": "Cordia sebestena", "name_en": "Geiger tree", "name_ar": "كورديا",
            "confidence": 82, "type": "tree", "form": "tree", "foliage_colour": "#3F8F4F", "accent_colour": "#ff6a2b",
            "saudi_status": "cultivated", "fact_en": "Has orange flowers.", "fact_ar": "أزهارها برتقالية.", **kw}


def answer(*candidates, photo="plant"):
    return {"photo": photo, "attributes": [{"part": "leaf", "en": "Broad rough leaves", "ar": "أوراق عريضة خشنة"}],
            "candidates": list(candidates)}


class TidyTest(unittest.TestCase):
    def setUp(self):
        self.r = Recogniser(PLANTS)
        p = mock.patch.object(recognise, "check_name", side_effect=lambda n: n)
        self.check = p.start()
        self.addCleanup(p.stop)

    def test_schema_is_strict_and_prompt_lists_every_plant(self):
        def walk(node):
            if node.get("type") == "object":
                self.assertFalse(node["additionalProperties"])
                self.assertEqual(node["required"], list(node["properties"]))
                for child in node["properties"].values():
                    walk(child)
            if "items" in node:
                walk(node["items"])
        walk(self.r.schema)
        for p in PLANTS.values():
            self.assertIn(p["sci"], self.r.system)

    def test_listed_and_unlisted_plants_best_first(self):
        out = self.r.tidy(answer(guess(confidence=30), guess(list_id="neem", confidence=65)))
        self.assertEqual([(c["plant"]["id"], c["confidence"]) for c in out["candidates"]],
                         [("neem", 65), ("x_cordia_sebestena", 30)])
        extra = out["candidates"][1]["plant"]
        self.assertEqual((extra["sci"], extra["c1"], extra["rarity"]), ("Cordia sebestena", "#3f8f4f", "uncommon"))

    def test_listed_plant_is_matched_by_scientific_name(self):
        out = self.r.tidy(answer(guess(scientific_name="Rosa x damascena Mill.")))
        self.assertEqual(out["candidates"][0]["plant"], {"id": "taif_rose"})
        self.check.side_effect = lambda n: "Vachellia gerrardii"  # GBIF gives the current name for an old one
        out = self.r.tidy(answer(guess(scientific_name="Acacia gerrardii")))
        self.assertEqual(out["candidates"][0]["plant"], {"id": "talh"})

    def test_made_up_names_and_unsafe_values_are_dropped(self):
        self.check.side_effect = lambda n: None
        out = self.r.tidy(answer(guess(scientific_name="Fakeus plantus")))
        self.assertEqual((out["photo"], out["candidates"]), ("unclear", []))
        self.check.side_effect = lambda n: n
        p = self.r.tidy(answer(guess(foliage_colour='red"/><script>', form="triffid", confidence=900)))["candidates"][0]
        self.assertEqual((p["plant"]["c1"], p["plant"]["form"], p["confidence"]), ("#4c9a52", "herb", 100))

    def test_not_a_plant(self):
        out = self.r.tidy(answer(guess(), photo="not_a_plant"))
        self.assertEqual(out, {"photo": "not_a_plant", "attributes": [], "candidates": []})

    def test_unusable_replies_are_reported(self):
        for stop, text in (("refusal", ""), ("schema_enforcement_failed", ""), ("max_tokens", '{"photo": "pl'), ("end_turn", "")):
            reply = types.SimpleNamespace(stop_reason=stop, content=[types.SimpleNamespace(type="text", text=text)])
            client = mock.Mock()
            client.messages.create.return_value = reply
            errors = types.SimpleNamespace(APIStatusError=ZeroDivisionError, APIConnectionError=ZeroDivisionError)
            with mock.patch.object(self.r, "_client", return_value=(client, True)), \
                    mock.patch.object(recognise, "anthropic", errors), self.assertRaises(RecogniseError) as cm:
                self.r.identify(b"x")
            self.assertEqual(cm.exception.code, "ai_no_answer")


class CheckNameTest(unittest.TestCase):
    def gbif(self, reply):
        opened = mock.MagicMock()
        opened.__enter__.return_value.read.return_value = json.dumps(reply).encode()
        return mock.patch.object(recognise.urllib.request, "urlopen", return_value=opened)

    def test_names(self):
        self.assertEqual(recognise.bare_name("Citrus × limon"), "citrus limon")
        self.assertEqual(recognise.bare_name("Ficus sp."), "ficus")
        self.assertEqual(recognise.bare_name("<b>"), "")
        with self.gbif({"kingdom": "Plantae", "genus": "Vachellia", "species": "Vachellia gerrardii"}):
            self.assertEqual(recognise.check_name("Acacia gerrardii"), "Vachellia gerrardii")
        with self.gbif({"kingdom": "Plantae", "canonicalName": "Plantae"}):
            self.assertIsNone(recognise.check_name("Fakeus plantus"))
        with mock.patch.object(recognise.urllib.request, "urlopen", side_effect=OSError):
            self.assertEqual(recognise.check_name("Cordia sebestena L."), "Cordia sebestena")


def match(name, score, family="Bignoniaceae", common=()):
    return {"score": score, "gbif": {"id": "1"}, "species": {
        "scientificNameWithoutAuthor": name, "commonNames": list(common),
        "family": {"scientificNameWithoutAuthor": family}}}


class PlantNetTest(unittest.TestCase):
    def setUp(self):
        self.p = PlantNet(PLANTS, "secret-key")
        for name, fn in (("check_name", lambda n: n), ("english_name", lambda i, genus: "Blue jacaranda")):
            m = mock.patch.object(recognise, name, side_effect=fn)
            m.start()
            self.addCleanup(m.stop)

    def reply(self, body=None, status=None):
        if status:
            err = recognise.urllib.error.HTTPError("https://x/?api-key=secret-key", status, "no", {},
                                                   io.BytesIO(b'{"message": "bad secret-key"}'))
            return mock.patch.object(recognise.urllib.request, "urlopen", side_effect=err)
        opened = mock.MagicMock()
        opened.__enter__.return_value.read.return_value = json.dumps(body).encode()
        return mock.patch.object(recognise.urllib.request, "urlopen", return_value=opened)

    def test_listed_and_other_plants(self):
        body = {"predictedOrgans": [{"organ": "flower"}], "results": [
            match("Jacaranda mimosifolia", .71, common=["جكرندا"]), match("Tecoma stans", .2), match("Vitex agnus", .01)]}
        with self.reply(body) as sent:
            out = self.p.identify(b"\xff\xd8\xffphoto")
        self.assertEqual([(c["plant"]["id"], c["confidence"]) for c in out["candidates"]],
                         [("x_jacaranda_mimosifolia", 71), ("tecoma", 20)])
        plant = out["candidates"][0]["plant"]
        self.assertEqual((plant["name_en"], plant["name_ar"], plant["type"]), ("Blue jacaranda", "جكرندا", "other"))
        self.assertEqual(out["attributes"][0]["part"], "flower")
        request = sent.call_args.args[0]
        self.assertIn(b"\xff\xd8\xffphoto\r\n--", request.data)
        self.assertIn("lang=ar", request.full_url)

    def test_species_of_a_listed_genus_add_up(self):
        with self.reply({"results": [match("Bougainvillea buttiana", .48), match("Bougainvillea glabra", .29)]}):
            out = self.p.identify(b"x")
        self.assertEqual([(c["plant"]["id"], c["confidence"]) for c in out["candidates"]], [("bougainvillea", 77)])

    def test_names_fall_back_when_there_is_no_arabic_one(self):
        with self.reply({"results": [match("Caryota mitis", .9, "Arecaceae", ["Fishtail palm"])]}):
            plant = self.p.identify(b"x")["candidates"][0]["plant"]
        self.assertEqual((plant["name_ar"], plant["type"], plant["form"]), ("Blue jacaranda", "tree", "palm"))

    def test_errors(self):
        with self.reply(status=404):
            self.assertEqual(self.p.identify(b"x")["photo"], "not_a_plant")
        for status, code in ((429, "ai_limit"), (401, "ai_unavailable"), (500, "ai_unavailable")):
            log = io.StringIO()
            with self.reply(status=status), contextlib.redirect_stderr(log), self.assertRaises(RecogniseError) as cm:
                self.p.identify(b"x")
            self.assertEqual(cm.exception.code, code)
            self.assertIn("bad [key]", log.getvalue())
            self.assertNotIn("secret-key", log.getvalue() + str(cm.exception))

    def test_free_service_is_preferred_and_paid_one_is_opt_in(self):
        with mock.patch.dict(recognise.os.environ, {"PLANTNET_API_KEY": ' "k"\n'}):
            r = recognise.choose(PLANTS, on_vercel=True)
            self.assertIsInstance(r, PlantNet)
            self.assertEqual(r.key, "k")
        with mock.patch.dict(recognise.os.environ, clear=True):
            r = recognise.choose(PLANTS, on_vercel=True)
            self.assertFalse(r.on_vercel)
            self.assertFalse(r.available({"x-vercel-oidc-token": "t"}))


class StubRecogniser:
    def __init__(self, result):
        self.result = result

    def available(self, headers=None):
        return True

    def identify(self, jpeg, headers=None):
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


class IdentifyTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        with mock.patch.object(recognise, "check_name", side_effect=lambda n: n):
            self.result = Recogniser(PLANTS).tidy(answer(guess(), guess(list_id="neem", confidence=20)))
        self.stub = StubRecogniser(self.result)
        self.g = Game(self.tmp.name, recogniser=self.stub)
        self.a, self.b = (self.g.player_by_token(self.g.create_player(n, "🌴")["token"]) for n in ("Noura", "Faisal"))

    def code(self, fn, *a, **kw):
        with self.assertRaises(ApiError) as cm:
            fn(*a, **kw)
        return cm.exception.code

    def test_unlisted_plant_can_be_logged_after_recognition(self):
        res = self.g.identify(self.a, {"photo": JPEG}, now=T0)
        self.assertEqual(res["candidates"][1]["plant"]["name_en"], PLANTS["neem"]["name_en"])
        self.assertEqual(self.g.extra_species(), [])  # only once someone logs it
        r = self.g.add_finding(self.a, find("x_cordia_sebestena", identify_id=res["id"], photo=JPEG), now=T0)
        self.assertEqual({b["kind"]: b["points"] for b in r["breakdown"]},
                         {"base": 25, "pioneer": 30, "new_species": 50, "precision": 10})
        self.assertIn("discoverer", r["new_badges"])
        self.assertEqual([p["id"] for p in self.g.extra_species()], ["x_cordia_sebestena"])
        # from now on anyone can confirm it or pick it by hand, also after a restart
        again = Game(self.tmp.name)
        r2 = again.add_finding(self.b, find("x_cordia_sebestena", verify_of=r["finding_id"]), now=T0 + 60)
        self.assertTrue(r2["is_verify"])
        again.add_finding(self.b, find("x_cordia_sebestena", lat=24.72), now=T0 + 120)
        stats = again.species_counts()
        self.assertEqual((stats["species_found"], stats["extra_found"], stats["total"]), (0, 1, 2))
        rows = list(again.export_rows())
        self.assertEqual([(x["scientific_name"], x["identified_by"], x["recognition_confidence"]) for x in rows],
                         [("Cordia sebestena", "photo recognition", 82), ("Cordia sebestena", "player", None)])
        self.assertEqual(rows[0]["visible_attributes"], "leaf: Broad rough leaves")
        self.assertIn("كورديا", again.export_csv())

    def test_unlisted_plant_needs_the_players_own_recognition_of_that_photo(self):
        iid = self.g.identify(self.a, {"photo": JPEG}, now=T0)["id"]
        plant = "x_cordia_sebestena"
        self.assertEqual(self.code(self.g.add_finding, self.a, find(plant), now=T0), "bad_plant")
        self.assertEqual(self.code(self.g.add_finding, self.b, find(plant, identify_id=iid, photo=JPEG), now=T0), "bad_plant")
        self.assertEqual(self.code(self.g.add_finding, self.a, {**find(plant, identify_id=iid), "photo": OTHER_JPEG}, now=T0),
                         "bad_plant")
        self.assertEqual(self.code(self.g.add_finding, self.a, find("x_made_up", identify_id=iid, photo=JPEG), now=T0), "bad_plant")
        self.assertEqual(self.code(self.g.add_finding, self.a, find(["x"], identify_id={}), now=T0), "bad_plant")

    def test_player_may_overrule_recognition(self):
        iid = self.g.identify(self.a, {"photo": JPEG}, now=T0)["id"]
        self.g.add_finding(self.a, find("sidr", identify_id=iid, photo=JPEG), now=T0)
        f = self.g.findings()[0]
        self.assertEqual((f["plant_id"], f["ai_confidence"], len(f["attributes"])), ("sidr", None, 1))

    def test_daily_limits(self):
        self.g.identify_per_day = 3
        with mock.patch.object(server, "IDENTIFY_PER_PLAYER", 2):
            for _ in range(2):
                self.g.identify(self.a, {"photo": JPEG}, now=T0)
            self.assertEqual(self.code(self.g.identify, self.a, {"photo": JPEG}, now=T0), "ai_limit")
            self.g.identify(self.b, {"photo": JPEG}, now=T0)
            self.assertEqual(self.code(self.g.identify, self.b, {"photo": JPEG}, now=T0), "ai_limit")
            self.g.identify(self.a, {"photo": JPEG}, now=T0 + DAY + 1)

    def test_failures(self):
        self.assertEqual(self.code(self.g.identify, self.a, {"photo": "nope"}), "photo_required")
        self.g.identify_per_day = 1
        self.stub.result = RecogniseError("ai_unavailable")
        for _ in range(2):  # an outage does not use up the allowance
            self.assertEqual(self.code(self.g.identify, self.a, {"photo": JPEG}), "ai_unavailable")
        self.stub.result = RecogniseError("ai_limit")
        self.assertEqual(self.code(self.g.identify, self.a, {"photo": JPEG}), "ai_limit")
        self.stub.result = RecogniseError("ai_no_answer")
        self.assertEqual(self.code(self.g.identify, self.a, {"photo": JPEG}), "ai_no_answer")
        self.g.recogniser = None
        self.assertEqual(self.code(self.g.identify, self.a, {"photo": JPEG}), "ai_unavailable")

    def test_older_database_is_upgraded(self):
        with tempfile.TemporaryDirectory() as d:
            old = sqlite3.connect(d + "/rawdah.db")
            old.execute("CREATE TABLE findings (id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL, plant_id TEXT NOT NULL,"
                        " lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL NOT NULL, altitude REAL, photo TEXT,"
                        " verify_of INTEGER, created_at REAL NOT NULL)")
            old.execute("INSERT INTO findings VALUES (1, 1, 'neem', 24.7, 46.6, 5, NULL, NULL, NULL, 1)")
            old.commit()
            old.close()
            g = Game(d)
            g.create_player("Noura", "🌴")
            self.assertEqual(g.findings()[0]["attributes"], [])


if __name__ == "__main__":
    unittest.main()
