"""Vercel entry point: runs the Rawdah Quest API as a serverless function.

Vercel functions have no permanent disk, so this keeps the database and photos in /tmp.
That is fine for a public demo (data disappears whenever Vercel recycles the instance)
and not for real play: for that, run server.py on a machine with a disk.
"""
import os
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from recognise import Recogniser  # noqa: E402
from server import PLANTS, Game, Handler  # noqa: E402

_game = Game(os.environ.get("RAWDAH_DATA", "/tmp/rawdah"),
             max_accuracy=float(os.environ.get("RAWDAH_MAX_ACCURACY", "150")),
             demo=os.environ.get("RAWDAH_DEMO", "1") == "1",
             recogniser=Recogniser(PLANTS, on_vercel=True),
             identify_per_day=int(os.environ.get("RAWDAH_IDENTIFY_PER_DAY", "150")))


class handler(Handler):
    game = _game

    def _route(self, method):
        # vercel.json passes the original path in ?p= ; restore it so routing matches server.py
        url = urlparse(self.path)
        query = parse_qsl(url.query, keep_blank_values=True)
        original = next((v for k, v in query if k == "p"), None)
        if original:
            rest = urlencode([(k, v) for k, v in query if k != "p"])
            self.path = original + ("?" + rest if rest else "")
        return super()._route(method)
