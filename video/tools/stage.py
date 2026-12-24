"""A local copy of the game with sample players, for recording. Never touches the live site.
usage: stage.py <empty data folder> <recognition answers.json> <port> <photo,photo,...> [ar]"""
import base64, json, sys, time
from pathlib import Path
root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root.parent))
import server
ARABIC = {"Noura": "نورة", "Faisal": "فيصل", "Reem": "ريم", "Abdullah": "عبدالله", "Lama": "لمى", "Saud": "سعود", "Hessa": "حصة", "Turki": "تركي"}
LAT, LNG = 24.6652, 46.7378
answers = json.loads(Path(sys.argv[2]).read_text())  # real answers the live app gave for these photos
class Replay:
    order = sys.argv[4].split(",")
    def available(self, headers=None): return True
    def identify(self, jpeg, headers=None):
        time.sleep(2.6)
        a = answers[self.order.pop(0)]
        return {"photo": a["photo"], "attributes": a["attributes"], "candidates": [dict(c) for c in a["candidates"]]}
g = server.Game(sys.argv[1], recogniser=Replay())
g.seed_demo(LAT, LNG, seed=11)
with g.db(write=True) as c:
    c.execute("UPDATE players SET name=replace(name,' (demo)',''), is_demo=0")
    noura = dict(c.execute("SELECT * FROM players WHERE name='Noura'").fetchone())
    if sys.argv[5:] == ["ar"]:
        for en, ar in ARABIC.items(): c.execute("UPDATE players SET name=? WHERE name=?", (ar, en))
photo = "data:image/jpeg;base64," + base64.b64encode((root / "public/plants/oleander_3.jpg").read_bytes()).decode()
r = g.add_finding(noura, {"plant_id": "oleander", "lat": LAT + 0.00105, "lng": LNG + 0.00045, "accuracy": 4, "photo": photo}, now=time.time() - 90000)
print("target", r["finding_id"], flush=True)
server.make_server(g, "127.0.0.1", int(sys.argv[3]), quiet=True).serve_forever()
