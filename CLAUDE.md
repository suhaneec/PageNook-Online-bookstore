# CLAUDE.md — PageNook

Guidance for Claude Code (and humans) working in this repository. Keep this file in sync with the build.

## What this is
PageNook is an online bookstore for English and Indian-language books (Hindi, Bengali, Tamil, Malayalam), built for
LEAP AI Residency Evaluation 1. Ultra-premium "obsidian & burnished gold" editorial UI. Each book has paperback and
hardcover formats with separate price and stock.

## Stack
- **Next.js (App Router) + TypeScript**, React Server Components, Server Actions, Route Handlers.
- **Prisma ORM + SQLite** locally (`prisma/dev.db`). In production the same schema runs on **Turso (libSQL)** through
  `@prisma/adapter-libsql` when `TURSO_DATABASE_URL` is set (see `src/lib/db.ts`).
- **Tailwind CSS** for styling, **motion** (Framer Motion) for animation.
- **Auth**: email + password (bcryptjs), signed JWT session cookie (jose, httpOnly, sameSite=lax). The role is
  **always re-read from the DB** on each request; the cookie only carries the user id.
- **AI**: Anthropic SDK (`@anthropic-ai/sdk`), model `claude-opus-5-5`, structured JSON output, server-side refusal
  fallback. Every AI feature has a deterministic non-AI fallback, so the app works with no API key.

## Next.js 16 note
This is Next.js 16 (Middleware is now `src/proxy.ts`; `params`/`searchParams`/`cookies()` are async). Check
`node_modules/next/dist/docs/` before using unfamiliar APIs (see AGENTS.md). Tailwind v4 runs through the
`@tailwindcss/turbopack` loader configured in `next.config.ts`; don't remove it.

## Commands
```bash
npm install
cp .env.example .env          # then set AUTH_SECRET (and optionally ANTHROPIC_API_KEY)
npm run db:reset              # create schema + seed (37 books, 10 authors, 7 genres, 4 pre-orders, demo users)
npm run dev                   # http://localhost:3000
npm run build && npm start    # production build
BASE_URL=http://localhost:3000 npm run verify   # needs a running server; 26 checks (RBAC, ownership, empty cart, stock)
npm run db:turso              # create schema on Turso (TURSO_DATABASE_URL/TURSO_AUTH_TOKEN)
node scripts/sanitize-log.mjs <export> logs/<name>.txt   # redact secrets from session logs
streamlit run streamlit_app/app.py && python streamlit_app/verify.py   # Streamlit edition (Gemini AI via GEMINI_API_KEY)
```

Demo accounts (seeded): `admin@pagenook.in` / `Admin@123` (admin), `reader@pagenook.in` / `Reader@123` (user),
`meera@pagenook.in` / `Reader@123` (user, has an order — used to test order ownership).

## Layout
```
prisma/schema.prisma        data model (strings instead of enums: SQLite)
prisma/seed.ts              catalogue seed; covers in public/covers
src/lib/db.ts               Prisma client (SQLite file or Turso adapter)
src/lib/auth.ts             session cookie, getCurrentUser(), requireUser(), requireAdmin()
src/lib/ai.ts               Claude calls + fallbacks (recommendations, review summaries)
src/lib/orders.ts           checkout transaction (stock decrement) + ownership-scoped order lookup
src/lib/catalog.ts          card data, ratings, author-name normalisation
src/app/actions/*.ts        server actions: auth, cart, checkout, reviews, admin
src/proxy.ts                edge gate: redirects anonymous users away from private routes (defence in depth only)
src/app/...                 routes (see PLAN.md)
src/components/...          UI (BookCard tilt, Book3D showcase, FormatSwitcher, etc.)
scripts/verify.ts           verification script (HTTP + lib level)
scripts/turso-push.ts       applies schema SQL to Turso
scripts/sanitize-log.mjs    redacts secrets from exported session logs
scripts/export-catalog.ts   exports prisma/catalog.ts to streamlit_app/data/seed.json
streamlit_app/              Streamlit (Python) edition for Streamlit Cloud: app.py, pn/{db,services,ai,ui}.py, verify.py
```

## Rules that must hold (security)
1. **Every** admin server action calls `requireAdmin()` itself; the proxy is only an optimistic login gate. Admin pages
   call `requireAdmin()` at the top of the server component (and in `admin/layout.tsx`). Non-admins get **404**.
2. Cart, checkout and order pages call `requireUser()`; anonymous users are redirected to `/login?next=…`.
3. Orders are always fetched with `where: { id, userId: currentUser.id }` — never by id alone. A foreign order id
   returns 404 (not 403) so ids are not confirmable. Admins see all orders only through `/admin/orders`.
4. Checkout runs in one transaction: re-reads the cart, rejects an empty cart, decrements stock with a conditional
   `updateMany({ where: { id, stock: { gte: qty } } })` and aborts if any row fails (no overselling).
5. Prices are always taken from the DB at checkout, never from the client.
6. Never commit `.env`, API keys or passwords other than the documented demo seed credentials.

## Streamlit edition
Same security rules, enforced in `streamlit_app/pn/services.py` (admin writes call `_assert_admin`, which re-reads the
role). After changing `prisma/catalog.ts`, re-run `npx tsx scripts/export-catalog.ts`. Its SQLite file resets on
Streamlit Cloud restarts.

## Conventions
- Money is stored as integer rupees (`Int`). Format with `formatINR()`.
- Format types: `"PAPERBACK" | "HARDCOVER"`. Roles: `"USER" | "ADMIN"`.
- A book is a **pre-order** while `releaseDate > now`. Order items show "Pre-ordered" until the release date.
- Gift wrap costs Rs 49; message max 150 chars (validated server-side with zod).
- AI output shown to users must be labelled. Review summary label: "AI-generated from customer reviews"
  (only when it really came from the model; fallback summaries are labelled differently).
- Design tokens live in `src/app/globals.css` (`--obsidian`, `--gold`, …). Display font: Cormorant Garamond;
  UI font: Inter. No marketplace clutter: no banners, no discount badges, generous whitespace.
- Server-action `<form>`s keep user input after validation errors by echoing safe values back in action state
  (React resets uncontrolled forms after an action). Never echo card fields.
- Render user-entered text with `[overflow-wrap:anywhere]` so long words can't break layouts.
- Covers: real cover images from Open Library (downloaded to `public/covers`); where no real cover exists
  (several Indian-language editions) a typographic linen cover is rendered (`TypographicCover`). Ambient photography
  in `public/images` is from Unsplash (free licence).
