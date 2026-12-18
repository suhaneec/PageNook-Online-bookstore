"""Business logic: auth, cart, checkout, orders, reviews, admin writes.

Security rules (same as the Next.js edition):
- the role is always re-read from the DB for the current request;
- orders are fetched with WHERE id=? AND user_id=? (never by id alone);
- checkout re-reads the cart from the DB, rejects an empty cart and decrements stock
  with a conditional UPDATE inside one transaction (no overselling);
- prices always come from the DB.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import time
from datetime import datetime, timezone

from .db import auth_secret, check_pw, hash_pw, now, one, q, run, transaction

GIFT_WRAP_FEE = 49
GIFT_MESSAGE_MAX = 150
FREE_SHIPPING_THRESHOLD = 999
SHIPPING_FEE = 49
MAX_PER_LINE = 10
SESSION_DAYS = 7
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class CheckoutError(Exception):
    pass


def inr(n: int) -> str:
    s = str(n)
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        head = ",".join([head[max(0, i - 2):i] for i in range(len(head), 0, -2)][::-1])
        s = f"{head},{tail}"
    return f"₹{s}"


def fmt_label(t: str) -> str:
    return "Hardcover" if t == "HARDCOVER" else "Paperback"


def is_preorder(release: str | None) -> bool:
    return bool(release) and datetime.fromisoformat(release) > datetime.now(timezone.utc)


def nice_date(iso: str) -> str:
    return datetime.fromisoformat(iso).strftime("%-d %B %Y")


def shipping_for(subtotal: int) -> int:
    return 0 if subtotal == 0 or subtotal >= FREE_SHIPPING_THRESHOLD else SHIPPING_FEE


def slugify(s: str) -> str:
    s = re.sub(r"[^\x00-\x7f]", "", s.lower())
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:80] or "item"


def normalize_name(s: str) -> str:
    s = re.sub(r"^(munshi|sri|shri)\s+", "", s.lower())
    return re.sub(r"[^a-z0-9]", "", s)


# ------------------------------------------------------------------ auth
def get_user(uid: int | None):
    """Fresh from the DB every time, so a role change takes effect immediately."""
    if not uid:
        return None
    return one("SELECT id, name, email, role FROM users WHERE id=?", (uid,))


def login(email: str, password: str):
    email = email.strip().lower()
    u = one("SELECT * FROM users WHERE email=?", (email,)) if email else None
    if not u or not check_pw(password.strip(), u["password_hash"]):
        return None
    return u["id"]


def signup(name: str, email: str, password: str) -> tuple[int | None, str | None]:
    name, email, password = name.strip(), email.strip().lower(), password.strip()
    if len(name) < 2:
        return None, "Please enter your name."
    if not EMAIL_RE.match(email):
        return None, "Please enter a valid email."
    if len(password) < 8:
        return None, "Password must be at least 8 characters."
    if one("SELECT 1 FROM users WHERE email=?", (email,)):
        return None, "An account with this email already exists."
    uid = run("INSERT INTO users(name,email,password_hash,role,created_at) VALUES (?,?,?,'USER',?)", (name, email, hash_pw(password), now()))
    return uid, None


def make_token(uid: int) -> str:
    exp = int(time.time()) + SESSION_DAYS * 86400
    body = f"{uid}.{exp}"
    sig = hmac.new(auth_secret(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def read_token(token: str | None) -> int | None:
    if not token or token.count(".") != 2:
        return None
    uid, exp, sig = token.split(".")
    good = hmac.new(auth_secret(), f"{uid}.{exp}".encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, good) or not exp.isdigit() or int(exp) < time.time() or not uid.isdigit():
        return None
    return int(uid)


# ------------------------------------------------------------------ cart
def cart_count(uid: int) -> int:
    r = one("SELECT COALESCE(SUM(quantity),0) n FROM cart_items WHERE user_id=?", (uid,))
    return r["n"] if r else 0


def cart_lines(uid: int):
    return q(
        "SELECT c.id, c.quantity, f.id format_id, f.type, f.price, f.stock, b.id book_id, b.slug, b.title, b.cover, b.release_date,"
        " a.name author FROM cart_items c JOIN formats f ON f.id=c.format_id JOIN books b ON b.id=f.book_id"
        " JOIN authors a ON a.id=b.author_id WHERE c.user_id=? ORDER BY c.id",
        (uid,),
    )


def add_to_cart(uid: int, format_id: int, qty: int) -> tuple[bool, str]:
    if not 1 <= qty <= MAX_PER_LINE:
        return False, f"Choose between 1 and {MAX_PER_LINE} copies."
    f = one("SELECT f.*, b.title FROM formats f JOIN books b ON b.id=f.book_id WHERE f.id=?", (format_id,))
    if not f:
        return False, "That edition is no longer available."
    if f["stock"] <= 0:
        return False, "Sorry — this format is sold out."
    existing = one("SELECT quantity FROM cart_items WHERE user_id=? AND format_id=?", (uid, format_id))
    wanted = (existing["quantity"] if existing else 0) + qty
    if wanted > f["stock"]:
        return False, f"Only {f['stock']} {'copy' if f['stock'] == 1 else 'copies'} available."
    if wanted > MAX_PER_LINE:
        return False, f"You can order up to {MAX_PER_LINE} copies of one edition."
    run(
        "INSERT INTO cart_items(user_id,format_id,quantity) VALUES (?,?,?)"
        " ON CONFLICT(user_id,format_id) DO UPDATE SET quantity=excluded.quantity",
        (uid, format_id, wanted),
    )
    return True, f"{f['title']} added to your bag."


def update_cart(uid: int, item_id: int, qty: int) -> None:
    item = one("SELECT c.id, f.stock FROM cart_items c JOIN formats f ON f.id=c.format_id WHERE c.id=? AND c.user_id=?", (item_id, uid))
    if not item:
        return
    if qty <= 0:
        run("DELETE FROM cart_items WHERE id=? AND user_id=?", (item_id, uid))
    else:
        run("UPDATE cart_items SET quantity=? WHERE id=? AND user_id=?", (min(qty, item["stock"], MAX_PER_LINE), item_id, uid))


# ------------------------------------------------------------------ checkout
def validate_checkout(d: dict) -> dict[str, str]:
    errs = {}
    if len(d["ship_name"].strip()) < 2:
        errs["ship_name"] = "Enter the recipient's name"
    if not re.fullmatch(r"[6-9]\d{9}", d["phone"].strip()):
        errs["phone"] = "Enter a valid 10-digit Indian mobile number"
    if len(d["line1"].strip()) < 4:
        errs["line1"] = "Enter the street address"
    if len(d["city"].strip()) < 2:
        errs["city"] = "Enter the city"
    if len(d["state"].strip()) < 2:
        errs["state"] = "Enter the state"
    if not re.fullmatch(r"[1-9]\d{5}", d["pincode"].strip()):
        errs["pincode"] = "Enter a valid 6-digit pincode"
    if d["gift_wrap"] and len(d["gift_message"]) > GIFT_MESSAGE_MAX:
        errs["gift_message"] = f"Gift message must be {GIFT_MESSAGE_MAX} characters or fewer"
    if not re.fullmatch(r"\d{16}", d["card"].replace(" ", "")):
        errs["card"] = "Enter a 16-digit card number (any digits — payment is simulated)"
    if not re.fullmatch(r"(0[1-9]|1[0-2])/\d{2}", d["expiry"].strip()):
        errs["expiry"] = "Expiry as MM/YY"
    if not re.fullmatch(r"\d{3}", d["cvc"].strip()):
        errs["cvc"] = "3-digit CVC"
    return errs


def place_order(uid: int, d: dict) -> int:
    """Atomic: empty cart rejected, stock decremented only if enough remains, cart cleared."""
    with transaction() as c:
        cart = c.execute(
            "SELECT c.quantity, f.id format_id, f.type, f.price, b.id book_id, b.title, b.release_date FROM cart_items c"
            " JOIN formats f ON f.id=c.format_id JOIN books b ON b.id=f.book_id WHERE c.user_id=?",
            (uid,),
        ).fetchall()
        if not cart:
            raise CheckoutError("Your bag is empty.")
        for item in cart:
            cur = c.execute("UPDATE formats SET stock = stock - ? WHERE id=? AND stock >= ?", (item["quantity"], item["format_id"], item["quantity"]))
            if cur.rowcount != 1:
                raise CheckoutError(f"Sorry — “{item['title']}” ({item['type'].lower()}) no longer has {item['quantity']} in stock.")
        subtotal = sum(i["price"] * i["quantity"] for i in cart)
        gift_fee = GIFT_WRAP_FEE if d["gift_wrap"] else 0
        shipping = shipping_for(subtotal)
        number = f"PN-{str(int(time.time() * 1000))[-6:]}{secrets.randbelow(90) + 10}"
        oid = c.execute(
            "INSERT INTO orders(number,user_id,subtotal,gift_wrap,gift_wrap_fee,gift_message,shipping,total,ship_name,phone,line1,line2,"
            "city,state,pincode,payment_last4,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (number, uid, subtotal, int(d["gift_wrap"]), gift_fee, (d["gift_message"].strip() or None) if d["gift_wrap"] else None,
             shipping, subtotal + gift_fee + shipping, d["ship_name"].strip(), d["phone"].strip(), d["line1"].strip(),
             d["line2"].strip() or None, d["city"].strip(), d["state"].strip(), d["pincode"].strip(),
             d["card"].replace(" ", "")[-4:], now()),  # never store the full (fake) card number
        ).lastrowid
        for i in cart:
            c.execute(
                "INSERT INTO order_items(order_id,book_id,format_id,title,format_type,unit_price,quantity,release_date) VALUES (?,?,?,?,?,?,?,?)",
                (oid, i["book_id"], i["format_id"], i["title"], i["type"], i["price"], i["quantity"], i["release_date"]),
            )
        c.execute("DELETE FROM cart_items WHERE user_id=?", (uid,))
        return oid


def own_order(uid: int, order_id) -> tuple:
    """Ownership enforced in the query: another user's order is indistinguishable from a missing one."""
    try:
        oid = int(order_id)
    except (TypeError, ValueError):
        return None, []
    o = one("SELECT * FROM orders WHERE id=? AND user_id=?", (oid, uid))
    if not o:
        return None, []
    items = q("SELECT oi.*, b.slug, b.cover, a.name author FROM order_items oi JOIN books b ON b.id=oi.book_id"
              " JOIN authors a ON a.id=b.author_id WHERE oi.order_id=?", (oid,))
    return o, items


def item_status(release: str | None, ordered_at: str) -> str:
    if is_preorder(release):
        return f"Pre-ordered · ships {nice_date(release)}"
    days = (datetime.now(timezone.utc) - datetime.fromisoformat(ordered_at)).total_seconds() / 86400
    return "Delivered" if days > 5 else "Dispatched" if days > 1 else "Confirmed"


# ------------------------------------------------------------------ reviews
def save_review(uid: int, book_id: int, rating: int, body: str) -> str | None:
    body = body.strip()
    if not 1 <= rating <= 5:
        return "Please choose a rating."
    if len(body) < 10:
        return "Please write at least 10 characters."
    if len(body) > 1500:
        return "Please keep it under 1500 characters."
    run(
        "INSERT INTO reviews(user_id,book_id,rating,body,created_at) VALUES (?,?,?,?,?)"
        " ON CONFLICT(user_id,book_id) DO UPDATE SET rating=excluded.rating, body=excluded.body, created_at=excluded.created_at",
        (uid, book_id, rating, body, now()),
    )
    from .ai import refresh_review_summary

    refresh_review_summary(book_id)
    return None


# ------------------------------------------------------------------ admin (callers must pass an admin user)
def _assert_admin(user) -> None:
    fresh = get_user(user["id"]) if user else None
    if not fresh or fresh["role"] != "ADMIN":
        raise PermissionError("Admins only")


def save_book(user, d: dict, book_id: int | None = None) -> tuple[str | None, str | None]:
    _assert_admin(user)
    if not d["title"].strip():
        return None, "Title is required"
    if len(d["blurb"].strip()) < 10:
        return None, "Blurb must be at least 10 characters"
    if not (d["pb_on"] or d["hc_on"]):
        return None, "Enable at least one format (paperback or hardcover)."
    for k in ("pb", "hc"):
        if d[f"{k}_on"] and (d[f"{k}_price"] < 1 or d[f"{k}_stock"] < 0):
            return None, "Prices must be at least ₹1 and stock can't be negative."
    cover = d["cover"].strip() or None
    if cover and not (cover.startswith("https://") or cover.endswith(".jpg")):
        return None, "Cover must be an https:// image URL"
    release = f"{d['release'].isoformat()}T00:00:00+05:30" if d.get("release") else None
    vals = (d["title"].strip(), d["author_id"], d["genre_id"], d["language"], cover, d["blurb"].strip(), d["pages"] or None,
            d["year"] or None, release, int(d["featured"]))
    with transaction() as c:
        if book_id:
            c.execute("UPDATE books SET title=?,author_id=?,genre_id=?,language=?,cover=?,blurb=?,pages=?,year=?,release_date=?,featured=? WHERE id=?",
                      vals + (book_id,))
            slug = c.execute("SELECT slug FROM books WHERE id=?", (book_id,)).fetchone()["slug"]
        else:
            base = slugify(d["title"])
            slug, n = base, 2
            while c.execute("SELECT 1 FROM books WHERE slug=?", (slug,)).fetchone():
                slug, n = f"{base}-{n}", n + 1
            book_id = c.execute(
                "INSERT INTO books(title,author_id,genre_id,language,cover,blurb,pages,year,release_date,featured,slug,created_at)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", vals + (slug, now())).lastrowid
        for t, k in (("PAPERBACK", "pb"), ("HARDCOVER", "hc")):
            existing = c.execute("SELECT id, (SELECT COUNT(*) FROM order_items WHERE format_id=formats.id) used FROM formats WHERE book_id=? AND type=?",
                                 (book_id, t)).fetchone()
            if d[f"{k}_on"]:
                c.execute("INSERT INTO formats(book_id,type,price,stock) VALUES (?,?,?,?) ON CONFLICT(book_id,type)"
                          " DO UPDATE SET price=excluded.price, stock=excluded.stock", (book_id, t, d[f"{k}_price"], d[f"{k}_stock"]))
            elif existing:
                if existing["used"]:
                    c.execute("UPDATE formats SET stock=0 WHERE id=?", (existing["id"],))  # keep for order history
                else:
                    c.execute("DELETE FROM formats WHERE id=?", (existing["id"],))
        c.execute("DELETE FROM recommendations")  # catalogue changed
    return slug, None


def update_format(user, format_id: int, price: int, stock: int) -> None:
    _assert_admin(user)
    if price >= 1 and stock >= 0:
        run("UPDATE formats SET price=?, stock=? WHERE id=?", (price, stock, format_id))


def save_author(user, d: dict, author_id: int | None = None) -> str | None:
    _assert_admin(user)
    if len(d["name"].strip()) < 2:
        return "Name is required"
    if len(d["bio"].strip()) < 10:
        return "Bio must be at least 10 characters"
    if author_id:
        run("UPDATE authors SET name=?, bio=?, born=?, origin=? WHERE id=?",
            (d["name"].strip(), d["bio"].strip(), d["born"].strip() or None, d["origin"].strip() or None, author_id))
    else:
        base = slugify(d["name"])
        slug, n = base, 2
        while one("SELECT 1 FROM authors WHERE slug=?", (slug,)):
            slug, n = f"{base}-{n}", n + 1
        run("INSERT INTO authors(slug,name,bio,born,origin) VALUES (?,?,?,?,?)",
            (slug, d["name"].strip(), d["bio"].strip(), d["born"].strip() or None, d["origin"].strip() or None))
    return None


def tags_of(row) -> list[str]:
    try:
        return json.loads(row["tags"])
    except (TypeError, ValueError):
        return []
