"""Shared database for hosted play: Turso (https://turso.tech) spoken to over its HTTP API.

server.py normally keeps an SQLite file on disk. Where there is no lasting disk, such as Vercel, the
same SQL runs on a Turso database instead, so every copy of the app sees the same players, finds and
photos. Only the parts of the sqlite3 interface that server.py uses are here.

A unit of work that writes is one BEGIN IMMEDIATE transaction: the database lets one writer in at a
time, so the duplicate check and the insert that follows it cannot be split by another player.
"""
import base64
import http.client
import json
import os
import sqlite3
import time
from urllib.parse import urlparse


class StoreError(Exception):
    pass


class Row(tuple):
    """Like sqlite3.Row: by position or by column name."""
    def __new__(cls, values, cols):
        row = super().__new__(cls, values)
        row.cols = cols
        return row

    def __getitem__(self, key):
        return tuple.__getitem__(self, self.cols.index(key) if isinstance(key, str) else key)


class Cursor:
    def __init__(self, result):
        self.columns = [c["name"] for c in result["cols"]]
        self.rows = [Row(map(_decode, r), self.columns) for r in result["rows"]]
        self.lastrowid = int(result["last_insert_rowid"]) if result.get("last_insert_rowid") else None
        self._next = iter(self.rows)

    def __iter__(self):
        return self._next

    def fetchone(self):
        return next(self._next, None)

    def fetchall(self):
        return list(self._next)


def _encode(v):
    if v is None:
        return {"type": "null"}
    if isinstance(v, int):  # bool too
        return {"type": "integer", "value": str(int(v))}
    if isinstance(v, float):
        return {"type": "float", "value": v}
    if isinstance(v, (bytes, bytearray)):
        return {"type": "blob", "base64": base64.b64encode(v).decode()}
    return {"type": "text", "value": str(v)}


def _decode(v):
    kind = v["type"]
    if kind == "null":
        return None
    if kind == "integer":
        return int(v["value"])
    if kind == "float":
        return float(v["value"])
    if kind == "blob":
        return base64.b64decode(v["base64"] + "=" * (-len(v["base64"]) % 4))
    return v["value"]


class Connection:
    """One unit of work. Statements outside a transaction each stand alone."""
    def __init__(self, url, token):
        self.token = token
        self.baton = None
        self.in_transaction = False
        self._open(url)

    def _open(self, url):
        u = urlparse(url)
        kind = http.client.HTTPConnection if u.scheme == "http" else http.client.HTTPSConnection
        self.http = kind(u.netloc, timeout=20)
        self.path = u.path.rstrip("/") + "/v2/pipeline"

    def _send(self, requests):
        body = json.dumps({"baton": self.baton, "requests": requests})
        try:
            self.http.request("POST", self.path, body, {
                "Authorization": f"Bearer {self.token}", "Content-Type": "application/json"})
            r = self.http.getresponse()
            data = r.read()
        except (OSError, http.client.HTTPException) as e:
            raise StoreError(f"database unreachable: {type(e).__name__}") from None
        if r.status != 200:
            raise StoreError(f"database HTTP {r.status}: {data[:200].decode('utf-8', 'replace')}")
        reply = json.loads(data)
        self.baton = reply.get("baton")
        if reply.get("base_url"):
            self.http.close()
            self._open(reply["base_url"])
        for res in reply["results"]:
            if res["type"] == "error":
                message, code = res["error"].get("message", ""), res["error"].get("code") or ""
                if "CONSTRAINT" in code or "constraint failed" in message:
                    raise sqlite3.IntegrityError(message)
                raise StoreError(f"{code} {message}".strip())
        return reply["results"]

    def execute(self, sql, args=()):
        requests = [{"type": "execute", "stmt": {"sql": sql, "args": [_encode(a) for a in args]}}]
        if not self.in_transaction:
            requests.append({"type": "close"})
        return Cursor(self._send(requests)[0]["response"]["result"])

    def executemany(self, sql, rows):
        requests = [{"type": "execute", "stmt": {"sql": sql, "args": [_encode(a) for a in r]}} for r in rows]
        if requests:
            self._send(requests if self.in_transaction else requests + [{"type": "close"}])

    def executescript(self, sql):
        self._send([{"type": "sequence", "sql": sql}, {"type": "close"}])

    def begin(self):
        self.in_transaction = True
        for wait in (0.1, 0.3, 0.8, 2, None):
            try:
                return self.execute("BEGIN IMMEDIATE")
            except StoreError as e:  # another player is writing
                if wait is None or not ("BUSY" in str(e) or "locked" in str(e)):
                    raise
                time.sleep(wait)

    def _end(self, sql):
        if self.in_transaction:
            self.in_transaction = False
            self._send([{"type": "execute", "stmt": {"sql": sql}}, {"type": "close"}])

    def commit(self):
        self._end("COMMIT")

    def rollback(self):
        if self.baton is None:  # the server has already dropped the transaction
            self.in_transaction = False
        try:
            self._end("ROLLBACK")
        except StoreError:
            pass  # an unfinished transaction is undone when the server closes it

    def close(self):
        self.http.close()


class Turso:
    def __init__(self, url, token):
        self.url = url.replace("libsql://", "https://", 1).replace("turso://", "https://", 1)
        self.token = token

    def connect(self):
        return Connection(self.url, self.token)


def from_env(env=os.environ):
    """The database Vercel's Turso integration connected (it may add a prefix to the names), or None."""
    for name in sorted(env, key=len):
        if name.endswith("TURSO_DATABASE_URL") and env[name].strip():
            token = env.get(name[:-len("DATABASE_URL")] + "AUTH_TOKEN", "").strip()
            if not token:
                raise StoreError(f"{name} is set but its AUTH_TOKEN is not")
            return Turso(env[name].strip(), token)
    return None
