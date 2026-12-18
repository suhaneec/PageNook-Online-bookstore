"""SQLite storage for the Streamlit edition of PageNook.

The database file is created and seeded from data/seed.json on first run.
On Streamlit Community Cloud the filesystem is reset when the app restarts,
so the demo data comes back fresh after every restart.
"""
from __future__ import annotations

import json
import os
import secrets
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

import bcrypt

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DB_PATH = Path(os.environ.get("PAGENOOK_DB", DATA / "pagenook.db"))
COVERS = ROOT.parent / "public" / "covers"
IST = "+05:30"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'USER', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS genres (id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, tagline TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS authors (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, bio TEXT NOT NULL, born TEXT, origin TEXT);
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
  author_id INTEGER NOT NULL REFERENCES authors(id), genre_id INTEGER NOT NULL REFERENCES genres(id),
  language TEXT NOT NULL, cover TEXT, blurb TEXT NOT NULL, pages INTEGER, year INTEGER,
  release_date TEXT, featured INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS formats (
  id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('PAPERBACK','HARDCOVER')), price INTEGER NOT NULL, stock INTEGER NOT NULL CHECK (stock >= 0),
  UNIQUE(book_id, type));
CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  format_id INTEGER NOT NULL REFERENCES formats(id) ON DELETE CASCADE, quantity INTEGER NOT NULL,
  UNIQUE(user_id, format_id));
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, number TEXT UNIQUE NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id),
  subtotal INTEGER NOT NULL, gift_wrap INTEGER NOT NULL DEFAULT 0, gift_wrap_fee INTEGER NOT NULL DEFAULT 0,
  gift_message TEXT, shipping INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL,
  ship_name TEXT NOT NULL, phone TEXT NOT NULL, line1 TEXT NOT NULL, line2 TEXT, city TEXT NOT NULL,
  state TEXT NOT NULL, pincode TEXT NOT NULL, payment_last4 TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id), format_id INTEGER NOT NULL REFERENCES formats(id),
  title TEXT NOT NULL, format_type TEXT NOT NULL, unit_price INTEGER NOT NULL, quantity INTEGER NOT NULL, release_date TEXT);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE, rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id, book_id));
CREATE TABLE IF NOT EXISTS review_summaries (
  book_id INTEGER PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE, summary TEXT NOT NULL, tags TEXT NOT NULL,
  review_count INTEGER NOT NULL, source TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recommendations (
  book_id INTEGER PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE, payload TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL);
"""


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15, isolation_level=None)  # autocommit; explicit BEGIN for transactions
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def q(sql: str, params: tuple = ()) -> list[sqlite3.Row]:
    with connect() as c:
        return c.execute(sql, params).fetchall()


def one(sql: str, params: tuple = ()) -> sqlite3.Row | None:
    rows = q(sql, params)
    return rows[0] if rows else None


def run(sql: str, params: tuple = ()) -> int:
    """Execute a write; returns lastrowid."""
    with connect() as c:
        return c.execute(sql, params).lastrowid


@contextmanager
def transaction():
    conn = connect()
    try:
        conn.execute("BEGIN IMMEDIATE")
        yield conn
        conn.execute("COMMIT")
    except Exception:
        conn.execute("ROLLBACK")
        raise
    finally:
        conn.close()


def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt(rounds=10)).decode()


def check_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except ValueError:
        return False


_init_lock = threading.Lock()


def init_db() -> None:
    """Create and seed the DB if it is missing. Cheap when it exists; the lock stops two sessions seeding at once."""
    if DB_PATH.exists() and getattr(init_db, "_done_for", None) == DB_PATH.stat().st_ino:
        return
    with _init_lock:
        _init_db()
        init_db._done_for = DB_PATH.stat().st_ino


def _init_db() -> None:
    DATA.mkdir(exist_ok=True)
    with connect() as c:
        c.executescript(SCHEMA)
        if c.execute("SELECT COUNT(*) FROM books").fetchone()[0] == 0:
            _seed(c)


def _seed(c: sqlite3.Connection) -> None:
    seed = json.loads((DATA / "seed.json").read_text(encoding="utf-8"))
    c.execute("BEGIN")
    users = [
        ("PageNook Admin", "admin@pagenook.in", "Admin@123", "ADMIN"),
        ("Reader Demo", "reader@pagenook.in", "Reader@123", "USER"),
        ("Meera Iyer", "meera@pagenook.in", "Reader@123", "USER"),
        ("Ananya Sen", "ananya@pagenook.in", "Reader@123", "USER"),
        ("Kabir Malhotra", "kabir@pagenook.in", "Reader@123", "USER"),
        ("Rohan Pillai", "rohan@pagenook.in", "Reader@123", "USER"),
    ]
    uid = {}
    for name, email, pw, role in users:
        uid[email] = c.execute(
            "INSERT INTO users(name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)", (name, email, hash_pw(pw), role, now())
        ).lastrowid
    gid = {g["slug"]: c.execute("INSERT INTO genres(slug,name,tagline) VALUES (?,?,?)", (g["slug"], g["name"], g["tagline"])).lastrowid for g in seed["genres"]}
    aid = {
        a["slug"]: c.execute(
            "INSERT INTO authors(slug,name,bio,born,origin) VALUES (?,?,?,?,?)", (a["slug"], a["name"], a["bio"], a["born"], a["origin"])
        ).lastrowid
        for a in seed["authors"]
    }
    bid = {}
    for b in seed["books"]:
        release = f"{b['releaseDate']}T00:00:00{IST}" if b.get("releaseDate") else None
        bid[b["slug"]] = c.execute(
            "INSERT INTO books(slug,title,author_id,genre_id,language,cover,blurb,pages,year,release_date,featured,created_at)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (b["slug"], b["title"], aid[b["author"]], gid[b["genre"]], b["language"], b.get("cover"), b["blurb"],
             b.get("pages"), b.get("year"), release, int(bool(b.get("featured"))), now()),
        ).lastrowid
        for t, key in (("PAPERBACK", "pb"), ("HARDCOVER", "hc")):
            if b.get(key):
                c.execute("INSERT INTO formats(book_id,type,price,stock) VALUES (?,?,?,?)", (bid[b["slug"]], t, b[key][0], b[key][1]))
    for i, r in enumerate(seed["reviews"]):
        created = datetime(2026, 10, 3, tzinfo=timezone.utc).timestamp() + i * 3.3 * 86400
        c.execute(
            "INSERT INTO reviews(user_id,book_id,rating,body,created_at) VALUES (?,?,?,?,?)",
            (uid[r["email"]], bid[r["book"]], r["rating"], r["body"], datetime.fromtimestamp(created, timezone.utc).isoformat()),
        )
    # Meera's historical order (used to prove other users cannot open it).
    fmt = c.execute("SELECT id, price FROM formats WHERE book_id=? AND type='PAPERBACK'", (bid["the-hungry-tide"],)).fetchone()
    oid = c.execute(
        "INSERT INTO orders(number,user_id,subtotal,shipping,total,ship_name,phone,line1,city,state,pincode,payment_last4,created_at)"
        " VALUES ('PN-100001',?,?,49,?,'Meera Iyer','9800000000','12 Besant Nagar 2nd Avenue','Chennai','Tamil Nadu','600090','4242',?)",
        (uid["meera@pagenook.in"], fmt["price"], fmt["price"] + 49, "2026-11-02T05:00:00+00:00"),
    ).lastrowid
    c.execute(
        "INSERT INTO order_items(order_id,book_id,format_id,title,format_type,unit_price,quantity) VALUES (?,?,?,?,?,?,1)",
        (oid, bid["the-hungry-tide"], fmt["id"], "The Hungry Tide", "PAPERBACK", fmt["price"]),
    )
    c.execute("COMMIT")
    # Summaries for books that already have 3+ reviews (deterministic; AI replaces them on the next review).
    from .ai import fallback_summary  # local import avoids a cycle

    for book_id in [r[0] for r in c.execute("SELECT book_id FROM reviews GROUP BY book_id HAVING COUNT(*) >= 3")]:
        rows = c.execute("SELECT rating, body FROM reviews WHERE book_id=?", (book_id,)).fetchall()
        s = fallback_summary([dict(r) for r in rows])
        c.execute(
            "INSERT INTO review_summaries(book_id,summary,tags,review_count,source,updated_at) VALUES (?,?,?,?,?,?)",
            (book_id, s["summary"], json.dumps(s["tags"]), len(rows), "fallback", now()),
        )


def get_secret(name: str) -> str | None:
    """Streamlit secrets first, then environment variables."""
    try:
        import streamlit as st

        if name in st.secrets:
            return str(st.secrets[name])
    except Exception:
        pass
    return os.environ.get(name) or None


def auth_secret() -> bytes:
    s = get_secret("AUTH_SECRET")
    if s and len(s) >= 32:
        return s.encode()
    # No secret configured: generate one per deployment and keep it next to the DB.
    path = DATA / ".auth_secret"
    if not path.exists():
        path.write_text(secrets.token_hex(32))
    return path.read_text().strip().encode()
