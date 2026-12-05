"""Tiny SQLite document store: one table per collection, each row is (id, JSON)."""
import json
import os
import sqlite3
import threading
from pathlib import Path

DB_PATH = Path(os.getenv("SARIMAADI_DB") or Path(__file__).resolve().parents[1] / "sarimaadi.db")
COLLECTIONS = ("incidents", "reports", "jobs", "photos", "record", "meta")
_lock = threading.RLock()
_conn: sqlite3.Connection | None = None


def conn() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        _conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        for c in COLLECTIONS:
            _conn.execute(f"CREATE TABLE IF NOT EXISTS {c} (id TEXT PRIMARY KEY, n INTEGER, data TEXT)")
        _conn.commit()
    return _conn


def put(coll: str, doc: dict) -> dict:
    with _lock:
        c = conn()
        row = c.execute(f"SELECT n FROM {coll} WHERE id=?", (doc["id"],)).fetchone()
        n = row[0] if row else (c.execute(f"SELECT COALESCE(MAX(n),0)+1 FROM {coll}").fetchone()[0])
        c.execute(f"INSERT OR REPLACE INTO {coll} (id, n, data) VALUES (?,?,?)", (doc["id"], n, json.dumps(doc)))
        c.commit()
    return doc


def get(coll: str, id_: str) -> dict | None:
    with _lock:
        row = conn().execute(f"SELECT data FROM {coll} WHERE id=?", (id_,)).fetchone()
    return json.loads(row[0]) if row else None


def all_(coll: str) -> list[dict]:
    with _lock:
        rows = conn().execute(f"SELECT data FROM {coll} ORDER BY n").fetchall()
    return [json.loads(r[0]) for r in rows]


def next_id(coll: str, prefix: str) -> str:
    with _lock:
        n = conn().execute(f"SELECT COALESCE(MAX(n),0)+1 FROM {coll}").fetchone()[0]
    return f"{prefix}_{n}"


def wipe() -> None:
    with _lock:
        c = conn()
        for coll in COLLECTIONS:
            c.execute(f"DELETE FROM {coll}")
        c.commit()
