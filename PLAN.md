# PLAN.md — PageNook build plan

Status legend: [x] done · [ ] todo. Keep this aligned with the final build.

## 1. Product & UX direction
- Luxury boutique, not a marketplace: obsidian background (#0B0B0C), burnished gold accents (#C9A45C → #E8D5A8),
  ivory text, serif display type, thin gold hairlines, lots of negative space.
- Motion: page fade/slide transitions, staggered grid reveals, 3D tilt + "page-flip" peel on book-card hover,
  hero with a draggable / auto-rotating 360° 3D book (front cover, spine, deckle page block, back cover).
- Imagery: real cover photos (Open Library) + Unsplash studio photography of physical books for ambient sections.
  Missing covers → typographic linen-cloth cover with gold-foil title (no fake CGI renders).

## 2. Data model (Prisma, SQLite/libSQL)
User(role USER|ADMIN) · Author · Genre · Book(language, releaseDate?) · BookFormat(type, price, stock; unique book+type)
· CartItem(user, format, qty) · Order(gift wrap, address, totals) · OrderItem(snapshot of title/format/price, preorder flag)
· Review(unique user+book, rating 1–5) · ReviewSummary(book, text, tags, source ai|fallback)
· RecommendationCache(book, json, source).

## 3. Routes
| Route | Access | Purpose |
|---|---|---|
| `/` | public | Hero 360° showcase, featured, pre-orders, genres, authors |
| `/books` | public | Catalogue: search title/author, filter genre/language/price range, sort |
| `/books/[slug]` | public | Product page: format switcher (live price/stock), pre-order badge, reviews, AI "Customers say", AI "Books like this" (streamed via `<Suspense>`, cached 24h in `RecommendationCache`) |
| `/authors`, `/authors/[slug]` | public | Author index; author page lists all their books |
| `/login`, `/signup` | public | Auth |
| `/cart` | user | DB cart |
| `/checkout` | user | Address (+ "Use my location"), gift wrap, fake payment |
| `/orders`, `/orders/[id]` | user (owner only) | Order history / detail |
| `/admin` | admin | Dashboard |
| `/admin/books`, `/admin/books/new`, `/admin/books/[id]` | admin | Create/edit books + per-format price & stock |
| `/admin/authors`, `/admin/authors/new`, `/admin/authors/[id]` | admin | Create/edit authors |
| `/admin/orders` | admin | All orders |

Search: typing an author's name surfaces an "Author" result at the top of `/books` linking to their page; an exact
author match redirects straight to the author page (`/books?q=r.k. narayan` → `/authors/r-k-narayan`).

## 4. Milestones
- [x] M0 CLAUDE.md + PLAN.md
- [x] M1 Scaffold Next.js, Tailwind, Prisma schema, seed (37 books, 10 authors, 7 genres, 4 pre-orders), covers
- [x] M2 Auth (signup/login/logout, roles), proxy gate + server-side guards
- [x] M3 Catalogue, search, filters, author pages, product page with format switcher
- [x] M4 Cart (DB), checkout transaction (stock decrement, gift wrap), order history/detail with ownership check
- [x] M5 Admin: books/authors CRUD, per-format stock, orders list
- [x] M6 Extras: Use my location, AI recommendations, reviews + AI summary, pre-orders, gift wrap
- [x] M7 Premium UI pass: hero 360° book, tilt/page-flip cards, transitions
- [x] M8 Verification script + build health; README with Pass/Fail tests

## 5. "Done when" acceptance
1. Searching an author opens their page with all their books.
2. Switching paperback/hardcover changes the price (and stock) on the product page.
3. Placing an order decrements that format's stock by 1.
4. Admin adds a book and it appears in the catalogue immediately (`revalidatePath`, dynamic pages).

## 6. AI design
- Model `claude-opus-5-5`, `output_config.format` JSON schema, `effort: "low"` (short tasks), server-side
  refusal fallback (`fallbacks: "default"`). Output validated with zod; book ids must exist in our catalogue.
- Recommendations: catalogue (id, title, author, genre, language, blurb) + current book → exactly 3 other books with
  one-line reasons. Cached per book for 24h. Fallback: score by same author/genre/language.
- Review summary: when a book has ≥3 reviews, regenerate on each new review → 2–3 sentences + 3–4 "Aspect: value"
  tags. Fallback: rating-based template + keyword tags, labelled as non-AI.
- No API key → fallbacks only (app fully functional).

## 7. Deployment
- Vercel + Turso: set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `ANTHROPIC_API_KEY`.
  Schema is pushed with `npm run db:turso` (applies the generated SQL), then `npm run db:seed`.

## 8. Verification log (2026-12-18)
- `npm run build`, `tsc --noEmit` and `eslint`: clean, no warnings.
- `npm run verify`: 26/26 on SQLite **and** on the libSQL adapter (the production path).
- Browser E2E (headless Chrome): login → format switch (₹449→₹849) → add to bag → "Use my location" (Bengaluru, 560001)
  → gift wrap (150-char cap) → order → stock −1 → empty-cart block → pre-order "Pre-ordered" → 3rd review creates
  summary → admin adds book → book is live. 14/14.
- Not verified: live Claude responses (no API key on the build machine); fallbacks verified instead.
- Found & fixed during verification: long gift messages overflowed the order card; checkout fields were cleared after
  validation errors; the Tailwind loader config had been dropped from next.config.ts.
