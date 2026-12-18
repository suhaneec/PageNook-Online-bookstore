"""Logic-level checks for the Streamlit edition (runs on a throwaway DB).

    python streamlit_app/verify.py
"""
import os
import sys
import tempfile
from pathlib import Path

os.environ["PAGENOOK_DB"] = str(Path(tempfile.mkdtemp()) / "verify.db")
sys.path.insert(0, str(Path(__file__).resolve().parent))

from pn import services as S  # noqa: E402
from pn.db import init_db, one, run  # noqa: E402

init_db()
results = []


def check(name, cond):
    results.append(cond)
    print(f"{'PASS' if cond else 'FAIL'}  {name}")


reader = S.login("reader@pagenook.in", "Reader@123")
meera = one("SELECT id FROM users WHERE email='meera@pagenook.in'")["id"]
admin_id = S.login("admin@pagenook.in", "Admin@123")
addr = dict(ship_name="Test", phone="9876543210", line1="1 MG Road", line2="", city="Pune", state="MH", pincode="411001",
            gift_wrap=False, gift_message="", card="4242424242424242", expiry="12/29", cvc="123")

check("demo logins work, wrong password rejected", bool(reader and admin_id) and S.login("reader@pagenook.in", "reader@123") is None)
check("signup always creates USER", S.get_user(S.signup("New Person", "new@x.in", "password1")[0])["role"] == "USER")
check("session token tamper rejected", S.read_token(S.make_token(reader)) == reader and S.read_token(S.make_token(reader)[:-1] + "0") is None
      and S.read_token(f"{admin_id}.9999999999.deadbeef") is None)
check("someone else's order is not visible", S.own_order(reader, 1)[0] is None and S.own_order(meera, 1)[0] is not None)
try:
    S.place_order(reader, addr)
    check("empty cart checkout rejected", False)
except S.CheckoutError:
    check("empty cart checkout rejected", True)

fmt = one("SELECT f.id, f.stock FROM formats f JOIN books b ON b.id=f.book_id WHERE b.slug='the-hungry-tide' AND f.type='HARDCOVER'")
check("cannot add more than stock", not S.add_to_cart(reader, fmt["id"], fmt["stock"] + 1)[0])
S.add_to_cart(reader, fmt["id"], 2)
run("UPDATE formats SET stock=1 WHERE id=?", (fmt["id"],))  # someone else bought copies meanwhile
try:
    S.place_order(reader, addr)
    check("oversell blocked, stock unchanged", False)
except S.CheckoutError:
    check("oversell blocked, stock unchanged", one("SELECT stock FROM formats WHERE id=?", (fmt["id"],))["stock"] == 1)
run("UPDATE formats SET stock=10, price=799 WHERE id=?", (fmt["id"],))
oid = S.place_order(reader, addr | {"gift_wrap": True, "gift_message": "Hi"})
o = one("SELECT * FROM orders WHERE id=?", (oid,))
check("order total from DB prices + gift wrap + free shipping", o["total"] == 2 * 799 + 49 and o["shipping"] == 0)
check("stock decremented, cart cleared, card not stored", one("SELECT stock FROM formats WHERE id=?", (fmt["id"],))["stock"] == 8
      and S.cart_count(reader) == 0 and o["payment_last4"] == "4242")
check("gift message over 150 chars rejected", "gift_message" in S.validate_checkout(addr | {"gift_wrap": True, "gift_message": "x" * 151}))

for name, fn in [("update_format", lambda u: S.update_format(u, fmt["id"], 1, 999)),
                 ("save_author", lambda u: S.save_author(u, {"name": "Hacker", "bio": "x" * 20, "born": "", "origin": ""}))]:
    try:
        fn(S.get_user(reader))
        check(f"non-admin {name} blocked", False)
    except PermissionError:
        check(f"non-admin {name} blocked", True)
# a forged 'role' on the user object doesn't help: the role is re-read from the DB
try:
    S.update_format({"id": reader, "role": "ADMIN"}, fmt["id"], 1, 999)
    check("forged role ignored", False)
except PermissionError:
    check("forged role ignored", one("SELECT price FROM formats WHERE id=?", (fmt["id"],))["price"] == 799)
S.update_format(S.get_user(admin_id), fmt["id"], 899, 12)
check("admin can update price/stock", dict(one("SELECT price, stock FROM formats WHERE id=?", (fmt["id"],))) == {"price": 899, "stock": 12})

print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
