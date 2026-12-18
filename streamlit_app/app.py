"""PageNook — Streamlit edition.

Run locally:   streamlit run streamlit_app/app.py
Deploy:        Streamlit Community Cloud, main file `streamlit_app/app.py`.
"""
from __future__ import annotations

import html
import json
import sys
from datetime import date
from pathlib import Path

import streamlit as st

sys.path.insert(0, str(Path(__file__).resolve().parent))

from pn import services as S  # noqa: E402
from pn import ui  # noqa: E402
from pn.ai import SUMMARY_MIN_REVIEWS, get_recommendations  # noqa: E402
from pn.db import init_db, one, q  # noqa: E402

st.set_page_config(page_title="PageNook — Books worth keeping", page_icon="📖", layout="wide", initial_sidebar_state="collapsed")


init_db()  # no-op unless the database file is missing
ui.inject_css()

E = html.escape
LANGUAGES = ["English", "Hindi", "Bengali", "Tamil", "Malayalam"]
BOOK_SQL = (
    "SELECT b.*, a.name author, a.slug author_slug, g.name genre, g.slug genre_slug,"
    " (SELECT MIN(price) FROM formats f WHERE f.book_id=b.id) min_price,"
    " (SELECT ROUND(AVG(rating),1) FROM reviews r WHERE r.book_id=b.id) avg_rating,"
    " (SELECT COUNT(*) FROM reviews r WHERE r.book_id=b.id) n_reviews"
    " FROM books b JOIN authors a ON a.id=b.author_id JOIN genres g ON g.id=b.genre_id"
)

# ------------------------------------------------------------------ session
params = st.query_params
page = params.get("page", "home")

if "uid" not in st.session_state:
    st.session_state.uid = S.read_token(st.context.cookies.get("pn_session"))
user = S.get_user(st.session_state.uid)  # role re-read from the DB on every run
if st.session_state.uid and not user:
    st.session_state.uid = None
if st.session_state.pop("cookie_set", None) is not None:
    ui.set_session_cookie(S.make_token(user["id"]) if user else None)


def sign_in(uid: int) -> None:
    st.session_state.uid = uid
    st.session_state.cookie_set = True
    pending = st.session_state.pop("pending_add", None)  # "Add to bag" pressed while logged out
    if pending:
        ok, msg = S.add_to_cart(uid, pending["format_id"], pending["qty"])
        st.session_state.flash = ("success" if ok else "error", msg)
        ui.go("cart")
    nxt = st.session_state.pop("next", None) or {"page": "home"}
    ui.go(**nxt)


def require_login(next_page: dict, reason: str | None = None) -> None:
    if not user:
        st.session_state.next = next_page
        if reason:
            st.session_state.login_reason = reason
        ui.go("login")


def not_found() -> None:
    st.markdown('<div style="text-align:center;padding:6rem 0"><div class="pn-eyebrow">404</div>'
                '<h1>This page is not on our shelves</h1><p class="pn-muted">The page you were looking for does not exist.</p></div>',
                unsafe_allow_html=True)
    c = st.columns([2, 1, 2])[1]
    if c.button("Back to the shop", width="stretch"):
        ui.go("home")
    st.stop()


def flash() -> None:
    f = st.session_state.pop("flash", None)
    if f:
        (st.success if f[0] == "success" else st.error)(f[1])


# ------------------------------------------------------------------ header
def header() -> None:
    cols = st.columns([2.6, 1, 1.15, 1.1, 1.1, 1, 1.25])
    cols[0].markdown('<div class="pn-logo"><span class="pn-gold">PageNook</span></div>'
                     '<div class="pn-eyebrow" style="font-size:.55rem;margin-top:.25rem">Books worth keeping</div>', unsafe_allow_html=True)
    if cols[1].button("Books", width="stretch", key="nav_books"):
        ui.go("books")
    if cols[2].button("Authors", width="stretch", key="nav_authors"):
        ui.go("authors")
    n = S.cart_count(user["id"]) if user else 0
    if cols[3].button(f"Bag ({n})", width="stretch", key="nav_bag"):
        ui.go("cart")
    if user:
        if cols[4].button("Orders", width="stretch", key="nav_orders"):
            ui.go("orders")
        if user["role"] == "ADMIN":
            if cols[5].button("Admin", width="stretch", key="nav_admin"):
                ui.go("admin")
        if cols[6].button("Sign out", width="stretch", key="nav_out"):
            st.session_state.uid = None
            st.session_state.cookie_set = True
            st.session_state.flash = ("success", "You have been signed out.")
            ui.go("home")
    else:
        if cols[6].button("Sign in", width="stretch", key="nav_in", type="primary"):
            ui.go("login")
    if user:
        st.markdown(f'<div class="pn-muted" style="text-align:right;font-size:.75rem;margin-top:-.4rem">Signed in as {E(user["name"])}'
                    f'{" · Admin" if user["role"] == "ADMIN" else ""}</div>', unsafe_allow_html=True)
    st.markdown('<div class="pn-hair"></div>', unsafe_allow_html=True)


def book_card(b, key: str) -> None:
    ui.cover(b)
    badge = '<span class="pn-badge">Pre-order</span> ' if S.is_preorder(b["release_date"]) else ""
    rating = f' · <span style="color:var(--gold)">★ {b["avg_rating"]}</span>' if b["n_reviews"] else ""
    st.markdown(f'<div class="pn-title pn-wrap">{badge}{E(b["title"])}</div><div class="pn-author">{E(b["author"])}</div>'
                f'<div class="pn-meta">{E(b["language"])} · {E(b["genre"])}</div>'
                f'<div class="pn-from">from {S.inr(b["min_price"] or 0)}{rating}</div>', unsafe_allow_html=True)
    if st.button("View book", key=key, width="stretch"):
        ui.go("book", slug=b["slug"])


def grid(books, prefix: str, cols: int = 4) -> None:
    for i in range(0, len(books), cols):
        row = st.columns(cols, gap="large")
        for j, b in enumerate(books[i:i + cols]):
            with row[j]:
                book_card(b, f"{prefix}_{b['id']}")
        st.write("")


# ------------------------------------------------------------------ pages
def page_home() -> None:
    left, right = st.columns([1.1, 1], gap="large")
    with left:
        st.markdown('<div style="height:3rem"></div><div class="pn-eyebrow">An Indian bookshop · Est. 2026</div>', unsafe_allow_html=True)
        st.markdown('<h1>Books worth keeping,<br><span class="pn-gold"><i>in every language you read.</i></span></h1>', unsafe_allow_html=True)
        st.markdown('<p class="pn-muted" style="font-size:1.05rem;max-width:34rem;line-height:1.7">Literary fiction, poetry and history in English, '
                    'Hindi, Bengali, Tamil and Malayalam — each in paperback and hardcover, chosen by readers, shipped across India.</p>',
                    unsafe_allow_html=True)
        a, b, _ = st.columns([1.25, 1.25, 0.5])
        if a.button("Browse the shelves", type="primary", width="stretch"):
            ui.go("books")
        if b.button("Meet the authors", width="stretch"):
            ui.go("authors")
        stats = one("SELECT (SELECT COUNT(*) FROM books) b, (SELECT COUNT(*) FROM authors) a, (SELECT COUNT(DISTINCT language) FROM books) l")
        st.write("")
        m = st.columns(3)
        m[0].metric("Titles", stats["b"])
        m[1].metric("Authors", stats["a"])
        m[2].metric("Languages", stats["l"])
    with right:
        order = ["the-god-of-small-things", "malgudi-days", "the-hungry-tide", "sea-of-poppies", "godaan-hindi"]
        rows = {r["slug"]: r for r in q(BOOK_SQL + f" WHERE b.slug IN ({','.join('?' * len(order))})", tuple(order))}
        ui.hero_book([rows[s] for s in order if s in rows])

    st.markdown('<div class="pn-hair"></div><div class="pn-eyebrow">From the front table</div><h2>Featured this season</h2>', unsafe_allow_html=True)
    grid(q(BOOK_SQL + " WHERE b.featured=1 AND b.cover IS NOT NULL ORDER BY b.title LIMIT 8"), "feat")

    pre = q(BOOK_SQL + " WHERE b.release_date > ? ORDER BY b.release_date", (S.datetime.now(S.timezone.utc).isoformat(),))
    if pre:
        st.markdown('<div class="pn-hair"></div><div class="pn-eyebrow">Coming soon</div><h2>Reserve a first copy</h2>'
                    '<p class="pn-muted">PageNook-exclusive editions. Order now; we ship on release day.</p>', unsafe_allow_html=True)
        grid(pre, "pre")

    st.markdown('<div class="pn-hair"></div><div class="pn-eyebrow">Browse by shelf</div><h2>Genres</h2>', unsafe_allow_html=True)
    gs = q("SELECT g.*, COUNT(b.id) n FROM genres g LEFT JOIN books b ON b.genre_id=g.id GROUP BY g.id ORDER BY g.name")
    row = st.columns(4)
    for i, g in enumerate(gs):
        with row[i % 4]:
            st.markdown(f'<div class="pn-panel" style="margin-bottom:.6rem"><div class="pn-display" style="font-size:1.4rem">{E(g["name"])}</div>'
                        f'<div class="pn-muted" style="font-size:.8rem;min-height:2.4rem">{E(g["tagline"])}</div>'
                        f'<div class="pn-meta">{g["n"]} titles</div></div>', unsafe_allow_html=True)
            if st.button(f"Shop {g['name']}", key=f"g_{g['id']}", width="stretch"):
                ui.go("books", genre=g["slug"])


def page_books() -> None:
    st.markdown('<div class="pn-eyebrow">The catalogue</div><h1>All books</h1>', unsafe_allow_html=True)
    genres = q("SELECT slug, name FROM genres ORDER BY name")
    gmap = {"All genres": ""} | {g["name"]: g["slug"] for g in genres}
    bounds = one("SELECT MIN(price) lo, MAX(price) hi FROM formats")
    lo_b, hi_b = int(bounds["lo"]), int(bounds["hi"])

    c = st.columns([2.2, 1.2, 1.2, 1.6, 1.2])
    query = c[0].text_input("Search title or author", value=params.get("q", ""), placeholder="e.g. Ghosh, Godaan, Malgudi")
    g_default = next((n for n, s in gmap.items() if s == params.get("genre", "")), "All genres")
    genre_name = c[1].selectbox("Genre", list(gmap), index=list(gmap).index(g_default))
    lang = c[2].selectbox("Language", ["All languages"] + LANGUAGES,
                          index=(["All languages"] + LANGUAGES).index(params.get("lang")) if params.get("lang") in LANGUAGES else 0)
    price = c[3].slider("Price (₹)", lo_b, hi_b, (lo_b, hi_b), step=10)
    sort = c[4].selectbox("Sort", ["Featured", "Title A–Z", "Price: low to high", "Price: high to low", "Newest"])

    where, args = [], []
    if query.strip():
        where.append("(LOWER(b.title) LIKE ? OR LOWER(a.name) LIKE ?)")
        args += [f"%{query.strip().lower()}%"] * 2
    if gmap[genre_name]:
        where.append("g.slug=?")
        args.append(gmap[genre_name])
    if lang != "All languages":
        where.append("b.language=?")
        args.append(lang)
    where.append("EXISTS (SELECT 1 FROM formats f WHERE f.book_id=b.id AND f.price BETWEEN ? AND ?)")
    args += [price[0], price[1]]
    order = {"Featured": "b.featured DESC, b.title", "Title A–Z": "b.title", "Price: low to high": "min_price, b.title",
             "Price: high to low": "min_price DESC, b.title", "Newest": "COALESCE(b.release_date, b.year) DESC"}[sort]
    books = q(BOOK_SQL + " WHERE " + " AND ".join(where) + f" ORDER BY {order}", tuple(args))

    if query.strip():
        nq = S.normalize_name(query)
        authors = [a for a in q("SELECT slug, name FROM authors") if nq and (nq in S.normalize_name(a["name"]))]
        if len(authors) == 1:
            if st.button(f"View the author page for {authors[0]['name']} →"):
                ui.go("author", slug=authors[0]["slug"])

    st.markdown(f'<p class="pn-muted">{len(books)} {"book" if len(books) == 1 else "books"}</p>', unsafe_allow_html=True)
    if not books:
        st.markdown('<div class="pn-panel" style="text-align:center;padding:3rem"><h3>Nothing on this shelf</h3>'
                    '<p class="pn-muted">Try a different search, or clear the filters.</p></div>', unsafe_allow_html=True)
        return
    grid(books, "cat")


def page_book() -> None:
    b = one(BOOK_SQL + " WHERE b.slug=?", (params.get("slug", ""),))
    if not b:
        not_found()
    formats = q("SELECT * FROM formats WHERE book_id=? ORDER BY CASE type WHEN 'PAPERBACK' THEN 0 ELSE 1 END", (b["id"],))
    pre = S.is_preorder(b["release_date"])

    left, right = st.columns([1, 1.5], gap="large")
    with left:
        ui.cover(b)
    with right:
        st.markdown(f'<div class="pn-eyebrow">{E(b["genre"])} · {E(b["language"])}</div><h1 class="pn-wrap">{E(b["title"])}</h1>',
                    unsafe_allow_html=True)
        if st.button(f"by {b['author']}", key="to_author"):
            ui.go("author", slug=b["author_slug"])
        if b["n_reviews"]:
            st.markdown(f'<span style="color:var(--gold)">{ui.stars(b["avg_rating"])}</span> <span class="pn-muted">{b["avg_rating"]} · '
                        f'{b["n_reviews"]} review{"s" if b["n_reviews"] != 1 else ""}</span>', unsafe_allow_html=True)
        if pre:
            st.markdown(f'<span class="pn-badge">Pre-order · releases {S.nice_date(b["release_date"])}</span>', unsafe_allow_html=True)
        st.markdown(f'<p style="font-family:Cormorant Garamond,serif;font-size:1.3rem;line-height:1.6;color:var(--parchment)" class="pn-wrap">'
                    f'{E(b["blurb"])}</p>', unsafe_allow_html=True)
        meta = " · ".join(x for x in [f"{b['pages']} pages" if b["pages"] else "", f"First published {b['year']}" if b["year"] else ""] if x)
        if meta:
            st.markdown(f'<div class="pn-meta">{meta}</div>', unsafe_allow_html=True)
        st.markdown('<div class="pn-hair"></div>', unsafe_allow_html=True)

        if not formats:
            st.info("Currently unavailable.")
        else:
            labels = [S.fmt_label(f["type"]) for f in formats]
            choice = st.radio("Format", labels, horizontal=True, key=f"fmt_{b['id']}")
            f = formats[labels.index(choice)]
            stock_txt = ("Sold out" if f["stock"] == 0 else f"Only {f['stock']} left" if f["stock"] <= 5 else "In stock")
            st.markdown(f'<div class="pn-price" data-testid="price">{S.inr(f["price"])}</div>'
                        f'<div class="pn-muted" style="margin-top:.4rem">{choice} · {stock_txt}'
                        f'{" · ships on release" if pre else ""}</div>', unsafe_allow_html=True)
            c1, c2 = st.columns([1, 2])
            qty = c1.number_input("Quantity", 1, max(1, min(S.MAX_PER_LINE, f["stock"])), 1, disabled=f["stock"] == 0, key=f"qty_{f['id']}")
            c2.write("")
            c2.write("")
            label = "Pre-order" if pre else "Add to bag"
            if c2.button(label, type="primary", disabled=f["stock"] == 0, width="stretch", key=f"add_{f['id']}"):
                if not user:
                    st.session_state.pending_add = {"format_id": f["id"], "qty": int(qty)}
                    require_login({"page": "cart"}, reason="bag")
                ok, msg = S.add_to_cart(user["id"], f["id"], int(qty))
                st.session_state.flash = ("success" if ok else "error", msg)
                st.rerun()
            flash()

    # ---- Books like this
    st.markdown('<div class="pn-hair"></div><div class="pn-eyebrow">If you like this</div><h2>Books like this</h2>', unsafe_allow_html=True)
    with st.spinner("Finding books you might like…"):
        recs, source = get_recommendations(b["id"])
    st.markdown(f'<span class="pn-chip">{"✦ AI-picked recommendations" if source == "ai" else "Picked by genre, author and language"}</span>',
                unsafe_allow_html=True)
    rec_books = {r["id"]: r for r in q(BOOK_SQL + f" WHERE b.id IN ({','.join('?' * len(recs))})", tuple(r["bookId"] for r in recs))} if recs else {}
    cols = st.columns(3, gap="large")
    for i, r in enumerate(recs):
        rb = rec_books.get(r["bookId"])
        if not rb:
            continue
        with cols[i]:
            c_img, c_txt = st.columns([1, 1.6])
            with c_img:
                ui.cover(rb)
            with c_txt:
                st.markdown(f'<div class="pn-title" style="min-height:0">{E(rb["title"])}</div><div class="pn-author">{E(rb["author"])}</div>'
                            f'<p class="pn-muted" style="font-size:.85rem;margin-top:.5rem">{E(r["reason"])}</p>', unsafe_allow_html=True)
                if st.button("View", key=f"rec_{rb['id']}"):
                    ui.go("book", slug=rb["slug"])

    # ---- Reviews
    st.markdown('<div class="pn-hair"></div><div class="pn-eyebrow">Readers\' notes</div><h2>Reviews</h2>', unsafe_allow_html=True)
    summary = one("SELECT * FROM review_summaries WHERE book_id=?", (b["id"],))
    if summary and b["n_reviews"] >= SUMMARY_MIN_REVIEWS:
        label = "AI-generated from customer reviews" if summary["source"] == "ai" else "Automatic summary of customer reviews (not AI)"
        chips = "".join(f'<span class="pn-chip">{E(t)}</span>' for t in S.tags_of(summary))
        st.markdown(f'<div class="pn-panel" style="border-color:rgba(201,164,92,.3)"><div class="pn-eyebrow">Customers say</div>'
                    f'<p style="font-family:Cormorant Garamond,serif;font-size:1.25rem;line-height:1.55;margin:.6rem 0">{E(summary["summary"])}</p>'
                    f'<div>{chips}</div><div class="pn-muted" style="font-size:.72rem;margin-top:.7rem">{label} · based on {summary["review_count"]} reviews</div></div>',
                    unsafe_allow_html=True)
    elif b["n_reviews"]:
        st.caption(f"A “Customers say” summary appears once a book has {SUMMARY_MIN_REVIEWS} reviews.")

    left, right = st.columns([1.4, 1], gap="large")
    with left:
        reviews = q("SELECT r.*, u.name FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.book_id=? ORDER BY r.created_at DESC", (b["id"],))
        if not reviews:
            st.markdown('<p class="pn-muted">No reviews yet — be the first to write one.</p>', unsafe_allow_html=True)
        for r in reviews:
            st.markdown(f'<div style="padding:.9rem 0;border-bottom:1px solid rgba(255,255,255,.06)"><span style="color:var(--gold)">{ui.stars(r["rating"])}</span>'
                        f' <b>{E(r["name"])}</b> <span class="pn-muted" style="font-size:.75rem">· {S.nice_date(r["created_at"])}</span>'
                        f'<p class="pn-wrap" style="margin:.4rem 0 0;color:var(--parchment)">{E(r["body"])}</p></div>', unsafe_allow_html=True)
    with right:
        if not user:
            st.markdown('<div class="pn-panel"><h3>Write a review</h3><p class="pn-muted">Sign in to rate this book.</p></div>', unsafe_allow_html=True)
            if st.button("Sign in to review"):
                require_login({"page": "book", "slug": b["slug"]})
        else:
            mine = one("SELECT rating, body FROM reviews WHERE user_id=? AND book_id=?", (user["id"], b["id"]))
            with st.form("review"):
                st.markdown(f'<h3>{"Update your review" if mine else "Write a review"}</h3>', unsafe_allow_html=True)
                rating = st.feedback("stars", key=f"stars_{b['id']}")
                body = st.text_area("Your review", value=mine["body"] if mine else "", max_chars=1500, height=130)
                if st.form_submit_button("Publish review", type="primary"):
                    stars = (rating + 1) if rating is not None else (mine["rating"] if mine else 0)
                    err = S.save_review(user["id"], b["id"], stars, body)
                    if err:
                        st.error(err)
                    else:
                        st.session_state.flash = ("success", "Thank you — your review is live.")
                        st.rerun()


def page_authors() -> None:
    st.markdown('<div class="pn-eyebrow">The writers</div><h1>Authors</h1>', unsafe_allow_html=True)
    authors = q("SELECT a.*, COUNT(b.id) n FROM authors a LEFT JOIN books b ON b.author_id=a.id GROUP BY a.id ORDER BY a.name")
    cols = st.columns(2, gap="large")
    for i, a in enumerate(authors):
        with cols[i % 2]:
            st.markdown(f'<div class="pn-panel" style="margin-bottom:.6rem"><div class="pn-display" style="font-size:1.7rem">{E(a["name"])}</div>'
                        f'<div class="pn-meta">{E(a["origin"] or "")}{" · " + E(a["born"]) if a["born"] else ""} · {a["n"]} titles</div>'
                        f'<p class="pn-muted" style="margin-top:.6rem">{E(a["bio"][:220])}{"…" if len(a["bio"]) > 220 else ""}</p></div>',
                        unsafe_allow_html=True)
            if st.button(f"Read about {a['name']}", key=f"a_{a['id']}"):
                ui.go("author", slug=a["slug"])


def page_author() -> None:
    a = one("SELECT * FROM authors WHERE slug=?", (params.get("slug", ""),))
    if not a:
        not_found()
    st.markdown(f'<div class="pn-eyebrow">Author</div><h1>{E(a["name"])}</h1>'
                f'<div class="pn-meta">{E(a["origin"] or "")}{" · " + E(a["born"]) if a["born"] else ""}</div>'
                f'<p style="font-family:Cormorant Garamond,serif;font-size:1.3rem;line-height:1.65;max-width:52rem;color:var(--parchment)">{E(a["bio"])}</p>',
                unsafe_allow_html=True)
    books = q(BOOK_SQL + " WHERE a.id=? ORDER BY b.year", (a["id"],))
    st.markdown(f'<div class="pn-hair"></div><h2>Books by {E(a["name"])}</h2>', unsafe_allow_html=True)
    grid(books, "auth")


def page_login(mode: str) -> None:
    _, mid, _ = st.columns([1, 1.3, 1])
    with mid:
        st.markdown(f'<div style="height:2rem"></div><div class="pn-eyebrow">{"Welcome back" if mode == "login" else "Join PageNook"}</div>'
                    f'<h1>{"Sign in" if mode == "login" else "Create an account"}</h1>', unsafe_allow_html=True)
        if st.session_state.get("login_reason") == "bag":
            st.markdown('<div class="pn-panel" style="border-color:rgba(201,164,92,.4);color:var(--gold-light)">Sign in to add this book to your bag — '
                        'we\'ll put it there for you as soon as you\'re in.</div>', unsafe_allow_html=True)
            st.write("")
        if mode == "login":
            d1, d2 = st.columns(2)
            if d1.button("Use reader demo", width="stretch"):
                st.session_state.li_email, st.session_state.li_pw = "reader@pagenook.in", "Reader@123"
            if d2.button("Use admin demo", width="stretch"):
                st.session_state.li_email, st.session_state.li_pw = "admin@pagenook.in", "Admin@123"
            with st.form("login"):
                email = st.text_input("Email", key="li_email", autocomplete="email")
                pw = st.text_input("Password", type="password", key="li_pw", autocomplete="current-password")
                if st.form_submit_button("Sign in", type="primary", width="stretch"):
                    uid = S.login(email, pw)
                    if uid:
                        st.session_state.pop("login_reason", None)
                        sign_in(uid)
                    st.error("Incorrect email or password. Tip: use a demo button above.")
            st.markdown('<p class="pn-muted" style="font-size:.8rem">Demo: reader@pagenook.in / Reader@123 · admin@pagenook.in / Admin@123</p>',
                        unsafe_allow_html=True)
            if st.button("New here? Create an account"):
                ui.go("signup")
        else:
            with st.form("signup"):
                name = st.text_input("Full name", autocomplete="name")
                email = st.text_input("Email", autocomplete="email")
                pw = st.text_input("Password (8+ characters)", type="password", autocomplete="new-password")
                if st.form_submit_button("Create account", type="primary", width="stretch"):
                    uid, err = S.signup(name, email, pw)
                    if err:
                        st.error(err)
                    else:
                        st.session_state.pop("login_reason", None)
                        sign_in(uid)
            if st.button("Already have an account? Sign in"):
                ui.go("login")


def page_cart() -> None:
    require_login({"page": "cart"})
    st.markdown('<div class="pn-eyebrow">Your bag</div><h1>Shopping bag</h1>', unsafe_allow_html=True)
    flash()
    lines = S.cart_lines(user["id"])
    if not lines:
        st.markdown('<div class="pn-panel" style="text-align:center;padding:3rem"><h3>Your bag is empty</h3>'
                    '<p class="pn-muted">Find something worth keeping.</p></div>', unsafe_allow_html=True)
        if st.button("Browse books", type="primary"):
            ui.go("books")
        return
    left, right = st.columns([2, 1], gap="large")
    with left:
        for ln in lines:
            c = st.columns([0.8, 2.6, 1.2, 1])
            with c[0]:
                ui.cover(ln)
            pre = S.is_preorder(ln["release_date"])
            c[1].markdown(f'<div class="pn-title" style="min-height:0">{E(ln["title"])}</div><div class="pn-author">{E(ln["author"])}</div>'
                          f'<div class="pn-meta">{S.fmt_label(ln["type"])} · {S.inr(ln["price"])} each</div>'
                          + (f'<span class="pn-badge">Pre-order · ships {S.nice_date(ln["release_date"])}</span>' if pre else ""),
                          unsafe_allow_html=True)
            new_q = c[2].number_input("Qty", 0, max(1, min(S.MAX_PER_LINE, ln["stock"])), min(ln["quantity"], max(1, ln["stock"])), key=f"cq_{ln['id']}")
            if new_q != ln["quantity"]:
                S.update_cart(user["id"], ln["id"], int(new_q))
                st.rerun()
            c[3].markdown(f'<div class="pn-from" style="margin-top:1.9rem">{S.inr(ln["price"] * ln["quantity"])}</div>', unsafe_allow_html=True)
            if c[3].button("Remove", key=f"rm_{ln['id']}"):
                S.update_cart(user["id"], ln["id"], 0)
                st.rerun()
            st.markdown('<div class="pn-hair" style="margin:.6rem 0"></div>', unsafe_allow_html=True)
    with right:
        sub = sum(ln["price"] * ln["quantity"] for ln in lines)
        ship = S.shipping_for(sub)
        st.markdown(f'<div class="pn-panel"><h3>Summary</h3><p>Subtotal <span style="float:right">{S.inr(sub)}</span></p>'
                    f'<p>Shipping <span style="float:right">{"Free" if ship == 0 else S.inr(ship)}</span></p>'
                    f'<p class="pn-muted" style="font-size:.78rem">Free shipping on orders of {S.inr(S.FREE_SHIPPING_THRESHOLD)} or more. Gift wrap is added at checkout.</p>'
                    f'<div class="pn-hair"></div><p style="font-size:1.2rem">Total <span style="float:right;color:var(--gold-light)">{S.inr(sub + ship)}</span></p></div>',
                    unsafe_allow_html=True)
        st.write("")
        if st.button("Proceed to checkout", type="primary", width="stretch"):
            ui.go("checkout")


def reverse_geocode(lat: float, lon: float) -> dict | None:
    import requests

    try:
        r = requests.get("https://api.bigdatacloud.net/data/reverse-geocode-client",
                         params={"latitude": lat, "longitude": lon, "localityLanguage": "en"}, timeout=8)
        d = r.json()
        if d.get("city") or d.get("locality"):
            return {"city": d.get("city") or d.get("locality") or "", "state": d.get("principalSubdivision") or "",
                    "pincode": d.get("postcode") or "", "line2": d.get("locality") or ""}
    except Exception:
        pass
    try:
        r = requests.get("https://nominatim.openstreetmap.org/reverse", params={"lat": lat, "lon": lon, "format": "jsonv2"},
                         headers={"User-Agent": "PageNook-demo/1.0"}, timeout=8)
        a = r.json().get("address", {})
        return {"city": a.get("city") or a.get("town") or a.get("village") or "", "state": a.get("state", ""),
                "pincode": a.get("postcode", ""), "line2": a.get("suburb") or a.get("neighbourhood") or ""}
    except Exception:
        return None


def page_checkout() -> None:
    require_login({"page": "checkout"})
    st.markdown('<div class="pn-eyebrow">Almost yours</div><h1>Checkout</h1>', unsafe_allow_html=True)
    lines = S.cart_lines(user["id"])
    if not lines:
        st.markdown('<div class="pn-panel" style="text-align:center;padding:3rem"><h3>Your bag is empty</h3>'
                    '<p class="pn-muted">There is nothing to check out. Add a book first.</p></div>', unsafe_allow_html=True)
        if st.button("Browse books", type="primary"):
            ui.go("books")
        return

    # ---- Use my location (browser geolocation → reverse geocode)
    if st.button("📍 Use my location", help="Fills city, state and pincode from your device location"):
        st.session_state.locating = True
    if st.session_state.get("locating"):
        from streamlit_js_eval import get_geolocation

        loc = get_geolocation()
        if loc is not None:
            st.session_state.locating = False
            if isinstance(loc, dict) and "coords" in loc:
                addr = reverse_geocode(loc["coords"]["latitude"], loc["coords"]["longitude"])
                if addr:
                    for k in ("city", "state", "pincode", "line2"):
                        if addr.get(k):
                            st.session_state[f"co_{k}"] = addr[k]
                    st.session_state.flash = ("success", "Address filled from your location — please check it.")
                else:
                    st.session_state.flash = ("error", "We couldn't look up that location. Please type your address.")
            else:
                st.session_state.flash = ("error", "Location permission was denied. Please type your address.")
            st.rerun()
        else:
            st.caption("Waiting for your browser's location permission…")
    flash()

    sub = sum(ln["price"] * ln["quantity"] for ln in lines)
    ship = S.shipping_for(sub)
    left, right = st.columns([1.6, 1], gap="large")
    with left, st.form("checkout"):
        st.markdown("<h3>Delivery address</h3>", unsafe_allow_html=True)
        d = {}
        c = st.columns(2)
        d["ship_name"] = c[0].text_input("Full name", value=user["name"], key="co_ship_name")
        d["phone"] = c[1].text_input("Mobile (10 digits)", key="co_phone", placeholder="98XXXXXXXX")
        d["line1"] = st.text_input("Address line 1", key="co_line1")
        d["line2"] = st.text_input("Address line 2 (optional)", key="co_line2")
        c = st.columns(3)
        d["city"] = c[0].text_input("City", key="co_city")
        d["state"] = c[1].text_input("State", key="co_state")
        d["pincode"] = c[2].text_input("Pincode", key="co_pincode", max_chars=6)
        st.markdown(f"<h3>Gift wrap</h3><p class='pn-muted'>Hand-wrapped in linen paper with a gold-foil card — {S.inr(S.GIFT_WRAP_FEE)}.</p>",
                    unsafe_allow_html=True)
        d["gift_wrap"] = st.checkbox(f"Gift wrap this order (+{S.inr(S.GIFT_WRAP_FEE)})", key="co_gift")
        d["gift_message"] = st.text_area("Gift message (optional, used only with gift wrap)", max_chars=S.GIFT_MESSAGE_MAX, key="co_msg", height=80)
        st.markdown("<h3>Payment</h3><p class='pn-muted'>This is a demo — no real payment is taken. Use any 16 digits.</p>", unsafe_allow_html=True)
        d["card"] = st.text_input("Card number", placeholder="4242 4242 4242 4242", max_chars=19)
        c = st.columns(2)
        d["expiry"] = c[0].text_input("Expiry (MM/YY)", max_chars=5)
        d["cvc"] = c[1].text_input("CVC", type="password", max_chars=3)
        submitted = st.form_submit_button("Place order", type="primary", width="stretch")
    if submitted:
        errs = S.validate_checkout(d)
        if errs:
            with left:
                st.error("Please fix the following:\n\n" + "\n".join(f"- {v}" for v in errs.values()))
        else:
            try:
                oid = S.place_order(user["id"], d)
            except S.CheckoutError as e:
                with left:
                    st.error(str(e))
            else:
                for k in [k for k in st.session_state if str(k).startswith("co_")]:
                    del st.session_state[k]
                ui.go("order", id=oid, placed=1)
    with right:
        items = "".join(f'<p style="font-size:.9rem">{E(ln["title"])} <span class="pn-muted">· {S.fmt_label(ln["type"])} × {ln["quantity"]}</span>'
                        f'<span style="float:right">{S.inr(ln["price"] * ln["quantity"])}</span></p>' for ln in lines)
        st.markdown(f'<div class="pn-panel"><h3>Your order</h3>{items}<div class="pn-hair"></div>'
                    f'<p>Subtotal <span style="float:right">{S.inr(sub)}</span></p>'
                    f'<p>Shipping <span style="float:right">{"Free" if ship == 0 else S.inr(ship)}</span></p>'
                    f'<p class="pn-muted">Gift wrap (if chosen) <span style="float:right">{S.inr(S.GIFT_WRAP_FEE)}</span></p>'
                    f'<div class="pn-hair"></div><p style="font-size:1.15rem">Total <span style="float:right;color:var(--gold-light)">{S.inr(sub + ship)}'
                    f'</span></p><p class="pn-muted" style="font-size:.75rem">+ {S.inr(S.GIFT_WRAP_FEE)} with gift wrap. Prices are confirmed from our '
                    f'catalogue when you place the order.</p></div>', unsafe_allow_html=True)


def page_orders() -> None:
    require_login({"page": "orders"})
    st.markdown('<div class="pn-eyebrow">Your library</div><h1>Order history</h1>', unsafe_allow_html=True)
    orders = q("SELECT o.*, (SELECT SUM(quantity) FROM order_items WHERE order_id=o.id) n FROM orders o WHERE o.user_id=? ORDER BY o.created_at DESC",
               (user["id"],))
    if not orders:
        st.markdown('<div class="pn-panel" style="text-align:center;padding:3rem"><h3>No orders yet</h3>'
                    '<p class="pn-muted">Your orders will appear here.</p></div>', unsafe_allow_html=True)
        return
    for o in orders:
        c = st.columns([2, 2, 1, 1])
        c[0].markdown(f'<div class="pn-display" style="font-size:1.4rem">{E(o["number"])}</div><div class="pn-muted">{S.nice_date(o["created_at"])}</div>',
                      unsafe_allow_html=True)
        c[1].markdown(f'<div class="pn-muted" style="margin-top:.6rem">{o["n"]} item{"s" if o["n"] != 1 else ""}'
                      f'{" · gift wrapped" if o["gift_wrap"] else ""}</div>', unsafe_allow_html=True)
        c[2].markdown(f'<div class="pn-from" style="margin-top:.6rem">{S.inr(o["total"])}</div>', unsafe_allow_html=True)
        if c[3].button("View order", key=f"o_{o['id']}"):
            ui.go("order", id=o["id"])
        st.markdown('<div class="pn-hair" style="margin:.5rem 0"></div>', unsafe_allow_html=True)


def page_order() -> None:
    require_login({"page": "order", "id": params.get("id", "")})
    o, items = S.own_order(user["id"], params.get("id"))
    if not o:
        not_found()  # someone else's order looks exactly like a missing one
    if params.get("placed"):
        st.success("Thank you — your order is confirmed. A receipt is on its way.")
    st.markdown(f'<div class="pn-eyebrow">Order</div><h1>{E(o["number"])}</h1><p class="pn-muted">Placed on {S.nice_date(o["created_at"])}</p>',
                unsafe_allow_html=True)
    left, right = st.columns([1.6, 1], gap="large")
    with left:
        for it in items:
            c = st.columns([0.7, 3, 1])
            with c[0]:
                ui.cover(it)
            c[1].markdown(f'<div class="pn-title" style="min-height:0">{E(it["title"])}</div><div class="pn-author">{E(it["author"])}</div>'
                          f'<div class="pn-meta">{S.fmt_label(it["format_type"])} · {S.inr(it["unit_price"])} × {it["quantity"]}</div>'
                          f'<span class="pn-chip">{E(S.item_status(it["release_date"], o["created_at"]))}</span>', unsafe_allow_html=True)
            c[2].markdown(f'<div class="pn-from" style="margin-top:1rem">{S.inr(it["unit_price"] * it["quantity"])}</div>', unsafe_allow_html=True)
        if o["gift_wrap"]:
            st.markdown(f'<div class="pn-panel" style="margin-top:1rem"><div class="pn-eyebrow">Gift wrapped</div>'
                        f'<p class="pn-wrap" style="font-family:Cormorant Garamond,serif;font-style:italic;font-size:1.25rem;margin:.5rem 0 0">'
                        f'{"“" + E(o["gift_message"]) + "”" if o["gift_message"] else "No message"}</p></div>', unsafe_allow_html=True)
    with right:
        addr = ", ".join(E(x) for x in [o["line1"], o["line2"], o["city"], o["state"], o["pincode"]] if x)
        st.markdown(f'<div class="pn-panel"><h3>Delivery</h3><p class="pn-wrap">{E(o["ship_name"])}<br>{addr}<br>{E(o["phone"])}</p>'
                    f'<div class="pn-hair"></div><p>Subtotal <span style="float:right">{S.inr(o["subtotal"])}</span></p>'
                    + (f'<p>Gift wrap <span style="float:right">{S.inr(o["gift_wrap_fee"])}</span></p>' if o["gift_wrap"] else "")
                    + f'<p>Shipping <span style="float:right">{"Free" if o["shipping"] == 0 else S.inr(o["shipping"])}</span></p>'
                    f'<p style="font-size:1.15rem">Total <span style="float:right;color:var(--gold-light)">{S.inr(o["total"])}</span></p>'
                    f'<p class="pn-muted" style="font-size:.78rem">Paid with card ending {E(o["payment_last4"])} (simulated)</p></div>',
                    unsafe_allow_html=True)


# ------------------------------------------------------------------ admin
def page_admin() -> None:
    require_login({"page": "admin"})
    if user["role"] != "ADMIN":
        not_found()  # non-admins get the same 404 as a missing page
    st.markdown('<div class="pn-eyebrow">Back office</div><h1>Admin</h1>', unsafe_allow_html=True)
    flash()
    tab = st.radio("Section", ["Overview", "Books & stock", "Add / edit book", "Authors", "All orders"], horizontal=True, key="admin_tab",
                   label_visibility="collapsed")
    st.write("")
    if tab == "Overview":
        s = one("SELECT (SELECT COUNT(*) FROM books) books, (SELECT COUNT(*) FROM authors) authors, (SELECT COUNT(*) FROM orders) orders,"
                " (SELECT COALESCE(SUM(total),0) FROM orders) revenue, (SELECT COUNT(*) FROM formats WHERE stock<=5) low,"
                " (SELECT COUNT(*) FROM users) users")
        m = st.columns(6)
        for col, (label, v) in zip(m, [("Books", s["books"]), ("Authors", s["authors"]), ("Orders", s["orders"]),
                                       ("Revenue", S.inr(s["revenue"])), ("Low stock formats", s["low"]), ("Customers", s["users"])]):
            col.metric(label, v)
        st.markdown("<h3>Low stock</h3>", unsafe_allow_html=True)
        low = q("SELECT b.title, f.type, f.stock, f.price FROM formats f JOIN books b ON b.id=f.book_id WHERE f.stock<=5 ORDER BY f.stock, b.title")
        st.dataframe([{"Book": r["title"], "Format": S.fmt_label(r["type"]), "Stock": r["stock"], "Price": S.inr(r["price"])} for r in low],
                     hide_index=True, width="stretch")

    elif tab == "Books & stock":
        rows = q("SELECT f.id, b.title, a.name author, f.type, f.price, f.stock FROM formats f JOIN books b ON b.id=f.book_id"
                 " JOIN authors a ON a.id=b.author_id ORDER BY b.title, f.type DESC")
        data = [{"id": r["id"], "Book": r["title"], "Author": r["author"], "Format": S.fmt_label(r["type"]), "Price (₹)": r["price"],
                 "Stock": r["stock"]} for r in rows]
        st.caption("Edit price or stock directly in the table, then save.")
        edited = st.data_editor(data, hide_index=True, width="stretch", disabled=["id", "Book", "Author", "Format"], key="stock_editor",
                                column_config={"id": None, "Price (₹)": st.column_config.NumberColumn(min_value=1, step=1),
                                               "Stock": st.column_config.NumberColumn(min_value=0, step=1)})
        if st.button("Save price & stock changes", type="primary"):
            changed = 0
            for before, after in zip(data, edited):
                if (before["Price (₹)"], before["Stock"]) != (after["Price (₹)"], after["Stock"]):
                    S.update_format(user, before["id"], int(after["Price (₹)"]), int(after["Stock"]))
                    changed += 1
            st.session_state.flash = ("success", f"Saved {changed} change{'s' if changed != 1 else ''}.")
            st.rerun()

    elif tab == "Add / edit book":
        books = q("SELECT id, title FROM books ORDER BY title")
        options = ["➕ New book"] + [f"{b['title']} (#{b['id']})" for b in books]
        pick = st.selectbox("Book", options)
        book = None if pick == options[0] else one("SELECT * FROM books WHERE id=?", (books[options.index(pick) - 1]["id"],))
        fmts = {f["type"]: f for f in q("SELECT * FROM formats WHERE book_id=?", (book["id"],))} if book else {}
        authors = q("SELECT id, name FROM authors ORDER BY name")
        genres = q("SELECT id, name FROM genres ORDER BY name")
        with st.form(f"book_{book['id'] if book else 'new'}"):
            d = {"title": st.text_input("Title", value=book["title"] if book else "")}
            c = st.columns(3)
            a_ids, g_ids = [a["id"] for a in authors], [g["id"] for g in genres]
            d["author_id"] = c[0].selectbox("Author", a_ids, index=a_ids.index(book["author_id"]) if book else 0,
                                            format_func=lambda i: next(a["name"] for a in authors if a["id"] == i))
            d["genre_id"] = c[1].selectbox("Genre", g_ids, index=g_ids.index(book["genre_id"]) if book else 0,
                                           format_func=lambda i: next(g["name"] for g in genres if g["id"] == i))
            d["language"] = c[2].selectbox("Language", LANGUAGES, index=LANGUAGES.index(book["language"]) if book else 0)
            d["blurb"] = st.text_area("Blurb", value=book["blurb"] if book else "")
            d["cover"] = st.text_input("Cover image URL (https://…) — leave empty for a typographic cover", value=book["cover"] or "" if book else "")
            c = st.columns(4)
            d["pages"] = c[0].number_input("Pages", 0, 5000, book["pages"] or 0 if book else 0)
            d["year"] = c[1].number_input("Year first published", 0, 2100, book["year"] or 0 if book else 0)
            rel = date.fromisoformat(book["release_date"][:10]) if book and book["release_date"] else None
            d["release"] = c[2].date_input("Release date (future = pre-order)", value=rel)
            d["featured"] = c[3].checkbox("Featured", value=bool(book["featured"]) if book else False)
            st.markdown("<h4>Formats</h4>", unsafe_allow_html=True)
            for t, k in (("PAPERBACK", "pb"), ("HARDCOVER", "hc")):
                f = fmts.get(t)
                c = st.columns([1, 1, 1])
                d[f"{k}_on"] = c[0].checkbox(f"Sell {S.fmt_label(t).lower()}", value=bool(f) if book else True, key=f"{k}_on")
                d[f"{k}_price"] = c[1].number_input(f"{S.fmt_label(t)} price (₹)", 1, 100000, f["price"] if f else (299 if k == "pb" else 599), key=f"{k}_p")
                d[f"{k}_stock"] = c[2].number_input(f"{S.fmt_label(t)} stock", 0, 100000, f["stock"] if f else 10, key=f"{k}_s")
            if st.form_submit_button("Save book", type="primary"):
                slug, err = S.save_book(user, d, book["id"] if book else None)
                if err:
                    st.error(err)
                else:
                    st.session_state.flash = ("success", f"Saved “{d['title'].strip()}”.")
                    st.rerun()

    elif tab == "Authors":
        authors = q("SELECT * FROM authors ORDER BY name")
        options = ["➕ New author"] + [a["name"] for a in authors]
        pick = st.selectbox("Author", options)
        a = None if pick == options[0] else authors[options.index(pick) - 1]
        with st.form(f"author_{a['id'] if a else 'new'}"):
            d = {"name": st.text_input("Name", value=a["name"] if a else ""), "bio": st.text_area("Biography", value=a["bio"] if a else "", height=160)}
            c = st.columns(2)
            d["born"] = c[0].text_input("Born", value=a["born"] or "" if a else "")
            d["origin"] = c[1].text_input("From", value=a["origin"] or "" if a else "")
            if st.form_submit_button("Save author", type="primary"):
                err = S.save_author(user, d, a["id"] if a else None)
                if err:
                    st.error(err)
                else:
                    st.session_state.flash = ("success", f"Saved {d['name'].strip()}.")
                    st.rerun()

    else:
        orders = q("SELECT o.*, u.email, (SELECT SUM(quantity) FROM order_items WHERE order_id=o.id) n FROM orders o"
                   " JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC")
        st.dataframe([{"Order": o["number"], "Customer": o["email"], "Date": S.nice_date(o["created_at"]), "Items": o["n"],
                       "Gift wrap": "Yes" if o["gift_wrap"] else "", "Total": S.inr(o["total"]), "City": o["city"]} for o in orders],
                     hide_index=True, width="stretch")


# ------------------------------------------------------------------ router
header()
routes = {
    "home": page_home, "books": page_books, "book": page_book, "authors": page_authors, "author": page_author,
    "login": lambda: page_login("login"), "signup": lambda: page_login("signup"), "cart": page_cart, "checkout": page_checkout,
    "orders": page_orders, "order": page_order, "admin": page_admin,
}
if page in ("login", "signup") and user:
    ui.go("home")
routes.get(page, not_found)()

st.markdown('<div class="pn-hair" style="margin-top:4rem"></div><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem" '
            'class="pn-muted"><span><span class="pn-gold pn-display" style="font-size:1.3rem">PageNook</span> · Books worth keeping</span>'
            '<span style="font-size:.75rem">Streamlit edition · Covers from Open Library · Payments are simulated</span></div>',
            unsafe_allow_html=True)
