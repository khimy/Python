"""Vercel entry point: runs the Rawdah Quest API as a serverless function.

Vercel functions have no permanent disk. With a Turso database connected to the project (see
store.py) players, finds and photos are kept there, and no sample players are added to them.
Without one, everything sits in /tmp and disappears whenever Vercel recycles the instance.
"""
import os
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from recognise import choose  # noqa: E402
from server import PLANTS, Game, Handler  # noqa: E402
from store import from_env  # noqa: E402

_remote = from_env()
_game = Game(os.environ.get("RAWDAH_DATA", "/tmp/rawdah"),
             max_accuracy=float(os.environ.get("RAWDAH_MAX_ACCURACY", "150")),
             demo=os.environ.get("RAWDAH_DEMO", "0" if _remote else "1") == "1",
             recogniser=choose(PLANTS, on_vercel=True),
             identify_per_day=int(os.environ.get("RAWDAH_IDENTIFY_PER_DAY", "500")),
             remote=_remote,
             admin_key=os.environ.get("RAWDAH_ADMIN_KEY", ""))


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
