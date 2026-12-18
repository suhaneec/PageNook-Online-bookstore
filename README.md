# PageNook

A boutique online bookstore for English and Indian-language books (Hindi, Bengali, Tamil, Malayalam), built for
**LEAP AI Residency — Evaluation 1**. Obsidian-and-gold editorial design, real cover photography, paperback and
hardcover formats with separate price and stock, AI recommendations and AI review summaries.

| | |
|---|---|
| **Live URL (Streamlit)** | _TODO: add after deploying (see [Streamlit edition](#streamlit-edition))_ |
| **GitHub** | https://github.com/suhaneec/PageNook-Online-bookstore |

## Tech stack

- **Next.js 16** (App Router, React Server Components, Server Actions, `proxy.ts`) · **React 19** · **TypeScript**
- **Tailwind CSS v4** · **motion** (Framer Motion) for page transitions, 3D tilt and page-flip cards and the 360° hero book
- **Prisma 6** ORM
- **Auth:** email and password (bcrypt) with an httpOnly signed JWT cookie (`jose`). The role is re-read from the DB on every request.
- **AI:** Anthropic SDK, model `claude-opus-5-5`, JSON-schema structured output, server-side refusal fallback
- **Validation:** zod on every server action

## Database

- **Local:** SQLite file (`prisma/dev.db`).
- **Production:** Turso (libSQL), the same schema through `@prisma/adapter-libsql`, enabled when `TURSO_DATABASE_URL` is set.
- **Tables:** `User` (role `USER`/`ADMIN`), `Author`, `Genre`, `Book` (language, `releaseDate` for pre-orders), `BookFormat`
  (PAPERBACK/HARDCOVER, price and stock, unique per book), `CartItem` (cart per user, in the DB), `Order` / `OrderItem` (snapshots,
  gift wrap), `Review` (one per user per book), `ReviewSummary`, `RecommendationCache`.
- **Seed:** **37 books, 10 authors, 7 genres, 4 pre-orders** (releases Jan–Jun 2027), 17 reviews, 6 users and 1 historical order.

## Run locally

```bash
npm install
cp .env.example .env        # set AUTH_SECRET (32+ chars); ANTHROPIC_API_KEY is optional
npm run db:reset            # create schema + seed
npm run dev                 # http://localhost:3000
```

Demo accounts: **admin** `admin@pagenook.in` / `Admin@123` · **user** `reader@pagenook.in` / `Reader@123` ·
**user with an order** `meera@pagenook.in` / `Reader@123`.

Without `ANTHROPIC_API_KEY` both AI features use deterministic fallbacks and are labelled as non-AI.

## Features

**Core**
- Sign up, log in and log out. New accounts are always `USER`; the role is never read from the form.
- Catalogue from the DB with search by title or author, filters for genre, language, price range and in-stock/pre-order, and sorting.
- **Author search:** searching an author (`narayan`, `R K Narayan`, `tagore`) opens that author's page, which lists all their books.
- Product page with a live **paperback/hardcover switch**: price, stock and the add-to-bag button update instantly.
- Cart stored per user in the DB. Simulated checkout. Order history and order detail.
- Admin: add and edit books (author, genre, language, cover, blurb, release date, per-format price and stock), add and edit
  authors, inline per-format price/stock editor, and a view of all orders.

**Extras**
- **Roles and private pages.** The `user`/`admin` role is stored in the DB. Admin pages and actions check it on the server and return 404 to
  non-admins, so admin URLs can't be confirmed. Cart, checkout and orders require login. Orders are queried with
  `where: { id, userId }`, so changing the order id in the URL gives a 404.
- **Use my location** at checkout: browser geolocation, then reverse geocoding (BigDataCloud, with OpenStreetMap Nominatim
  as fallback) fills city, state and pincode.
- **Books like this:** Claude picks 3 books from PageNook's own catalogue, each with a one-line reason. IDs are validated
  against the DB and results cached for 24h.
- **Ratings and reviews:** 1–5 stars, average and count. At 3+ reviews a **"Customers say"** block shows 2–3 sentences and 3–4
  tags (`Story: gripping`), labelled **"AI-generated from customer reviews"** and regenerated on every new review.
- **Pre-orders:** a future `releaseDate` shows a "Pre-order" badge and button. Order items show **"Pre-ordered · ships …"**
  until the release date.
- **Gift wrap:** ₹49 plus a message of up to 150 characters, validated on the server, saved and shown in orders.

**Design:** obsidian and burnished gold, Cormorant Garamond and Inter, film grain, gold hairlines. There's a draggable,
auto-rotating 360° hero book (cover, cloth spine, deckle page edges, back cover with blurb), 3D tilt and page-flip book cards,
page transitions, and scroll reveals that respect `prefers-reduced-motion`. Covers are real photos from Open Library.
Where none exists (several Indian-language editions and the PageNook-exclusive pre-order editions), a linen-cloth cover with
gold-foil type is drawn instead. Ambient photography is from Unsplash.

## Tests (Pass/Fail)

Automated: `npm run build && npm start`, then `BASE_URL=http://localhost:3000 npm run verify` (26 checks; restores the DB
afterwards). These were also run in a real browser (Chrome) end-to-end.

| # | Test | Steps | Expected | Result |
|---|------|-------|----------|--------|
| 1 | Author search | Search "narayan" on /books | Redirects to /authors/r-k-narayan listing all 5 of his books | **Pass** |
| 2 | Format switch | Product page, click Hardcover | Price ₹449 → ₹849, stock line updates | **Pass** |
| 3 | Stock decrement | Order 1 hardcover of *The Lowland* | That format's stock goes down by exactly 1; paperback unchanged | **Pass** |
| 4 | Admin adds book | Admin → Add book → save | Appears immediately in /books search and has a product page | **Pass** |
| 5 | **Wrong use:** empty-cart checkout | Open /checkout with an empty bag; call `placeOrder` directly | "Your bag is empty", no payment form; transaction throws, no order created | **Pass** |
| 6 | **Wrong use:** anonymous private URL | Visit /cart, /checkout, /orders, /admin logged out | Redirect to /login?next=… | **Pass** |
| 7 | **Wrong use:** user opens admin URL | Log in as reader, open /admin/books/new | 404 | **Pass** |
| 8 | **Wrong use:** forged admin action | As reader, POST the real `updateStock` server-action id | Rejected, stock unchanged (the same request as admin succeeds: control) | **Pass** |
| 9 | **Wrong use:** another user's order | As reader, open /orders/<meera's order id> | 404; Meera herself gets 200 | **Pass** |
| 10 | **Wrong use:** oversell | Stock 0, item in cart, place order | Order rejected, stock stays 0 (never negative) | **Pass** |
| 11 | Gift wrap | Tick gift wrap, type 170 chars | Input capped at 150; ₹49 added; message shown on order page | **Pass** |
| 12 | Use my location | Allow location (Bengaluru coords) | City "Bengaluru", state "Karnataka", pincode "560001" filled | **Pass** |
| 13 | Pre-order | Order *Jaya: Hardbound Collector's Edition* | Order history shows "Pre-ordered · ships 20 January 2027" | **Pass** |
| 14 | Customers say | Third review on *The Namesake* | Summary block appears with 3–4 tags | **Pass** (fallback path; see note) |

**AI note:** the live Claude calls were **not** exercised during development because no API key was available on the
build machine. Both features fall back cleanly and label themselves honestly. Set `ANTHROPIC_API_KEY` and post a review
on a book with 2+ reviews to see the "AI-generated from customer reviews" label.

## Deploy

Vercel + Turso:

```bash
turso db create pagenook && turso db show pagenook --url && turso db tokens create pagenook
TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… npm run db:turso   # create schema
TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… npm run db:seed    # seed
```

In Vercel, set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET` (32+ random chars), `ANTHROPIC_API_KEY` and
`DATABASE_URL="file:./dev.db"` (Prisma requires the variable even when the adapter is used). Then deploy and add the URL above.

## Streamlit edition

`streamlit_app/` is a Python/Streamlit version of the same store, for hosting on **Streamlit Community Cloud**. It
shares the catalogue (`streamlit_app/data/seed.json`, exported from `prisma/catalog.ts` with
`npx tsx scripts/export-catalog.ts`) and the covers in `public/covers`, and keeps the same rules: role re-read from
the DB on every run, admin writes check the role, orders looked up by `id` **and** `user_id`, one-transaction checkout
with a conditional stock decrement, DB prices only, gift wrap ₹49 / 150-char message, pre-orders, reviews with a
"Customers say" summary from 3 reviews, "Books like this", and "Use my location" (browser geolocation).

Differences from the Next.js site: it uses SQLite inside the app container, so on Streamlit Cloud the data **resets to
the seed when the app restarts or sleeps**. Animations are simpler, though the 360° hero book and cover tilt are kept.
AI uses **Gemini** when `GEMINI_API_KEY` is set (otherwise Claude if `ANTHROPIC_API_KEY` is set, otherwise the
deterministic fallback); the labels say which one produced the text.

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r streamlit_app/requirements.txt
streamlit run streamlit_app/app.py          # http://localhost:8501
python streamlit_app/verify.py              # 14 logic checks (ownership, RBAC, oversell, totals)
```

**Deploy:** https://share.streamlit.io → *Create app* → repository `suhaneec/PageNook-Online-bookstore`, branch `main`,
main file `streamlit_app/app.py`, Python 3.12. Under *Advanced settings → Secrets* paste the contents of
`.streamlit/secrets.toml.example` with real values (`AUTH_SECRET`, optional `GEMINI_API_KEY`). Never commit secrets.

## Session logs

1. In Claude Code, run `/export` and save the conversation to a file **outside** the repo (e.g. `~/pagenook-session-1.txt`).
2. Sanitize it into `logs/`:
   `node scripts/sanitize-log.mjs ~/pagenook-session-1.txt logs/session-1.txt`
   This redacts Anthropic keys, `AUTH_SECRET`/Turso tokens and URLs, JWTs, GitHub tokens, 64-char hex secrets, the demo
   passwords, and local `/Users/<name>` paths.
3. **Read the result before committing:** `grep -nE "sk-ant|AUTH_SECRET=|TOKEN=|eyJ|@123" logs/*` should print nothing.
   Never commit `.env` or the raw export.

## Project docs

- [CLAUDE.md](CLAUDE.md): conventions and security rules for working in this repo
- [PLAN.md](PLAN.md): build plan, routes, data model and milestones
