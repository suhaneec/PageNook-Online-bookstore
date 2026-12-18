"""AI features (Gemini or Claude) with deterministic fallbacks: the app works with no API key."""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone

MODEL = "claude-opus-5-5"
GEMINI_MODEL = "gemini-2.5-flash"  # override with the GEMINI_MODEL secret
RECS_TTL_SECONDS = 24 * 3600
SUMMARY_MIN_REVIEWS = 3

_clients: dict = {}


def provider() -> str | None:
    """Which AI is configured: Gemini if GEMINI_API_KEY is set, else Claude if ANTHROPIC_API_KEY is set, else none."""
    from .db import get_secret

    if get_secret("GEMINI_API_KEY"):
        return "gemini"
    if get_secret("ANTHROPIC_API_KEY"):
        return "claude"
    return None


def _ask_json(system: str, prompt: str, schema: dict) -> dict | None:
    """One structured-output call. Returns parsed JSON, or None (no key / refusal / error) so callers use the fallback."""
    from .db import get_secret

    which = provider()
    try:
        if which == "gemini":
            from google import genai
            from google.genai import types

            client = _clients.get("gemini") or _clients.setdefault("gemini", genai.Client(api_key=get_secret("GEMINI_API_KEY")))
            res = client.models.generate_content(
                model=get_secret("GEMINI_MODEL") or GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system, response_mime_type="application/json", response_json_schema=schema
                ),
            )
            return json.loads(res.text) if res.text else None
        if which == "claude":
            import anthropic

            client = _clients.get("claude") or _clients.setdefault(
                "claude", anthropic.Anthropic(api_key=get_secret("ANTHROPIC_API_KEY"), timeout=25.0, max_retries=1)
            )
            res = client.beta.messages.create(
                model=MODEL,
                max_tokens=2000,
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                system=system,
                output_config={"effort": "low", "format": {"type": "json_schema", "schema": schema}},
                messages=[{"role": "user", "content": prompt}],
            )
            if res.stop_reason in ("refusal", "max_tokens"):
                return None
            return json.loads("".join(b.text for b in res.content if b.type == "text"))
    except (json.JSONDecodeError, ValueError) as e:
        print(f"[ai] bad JSON from {which}: {e}")
    except Exception as e:  # network / auth / quota errors: fall back, never break the page
        print(f"[ai] {which} call failed: {type(e).__name__}: {e}")
    return None


# ------------------------------------------------------------------ Books like this
def get_recommendations(book_id: int) -> tuple[list[dict], str]:
    from .db import now, one, q, run

    cached = one("SELECT payload, source, created_at FROM recommendations WHERE book_id=?", (book_id,))
    if cached:
        age = datetime.now(timezone.utc) - datetime.fromisoformat(cached["created_at"])
        items = json.loads(cached["payload"])
        alive = one(f"SELECT COUNT(*) n FROM books WHERE id IN ({','.join('?' * len(items))})", tuple(i["bookId"] for i in items)) if items else None
        if age.total_seconds() < RECS_TTL_SECONDS and alive and alive["n"] == len(items):
            return items, cached["source"]

    catalogue = [dict(r) for r in q(
        "SELECT b.id, b.title, b.blurb, b.language, a.name author, g.name genre FROM books b"
        " JOIN authors a ON a.id=b.author_id JOIN genres g ON g.id=b.genre_id ORDER BY b.title"
    )]
    current = next((b for b in catalogue if b["id"] == book_id), None)
    if not current:
        return [], "fallback"
    others = [b for b in catalogue if b["id"] != book_id]
    valid = {b["id"] for b in others}

    lines = "\n".join(f"{b['id']} | {b['title']} | {b['author']} | {b['genre']} | {b['language']} | {b['blurb']}" for b in others)
    ai = _ask_json(
        "You are the in-house book specialist at PageNook, an Indian bookstore. Recommend only books from the catalogue provided. "
        "Each reason is one short sentence (max 20 words) addressed to the reader, naming the concrete link (theme, setting, style, author). "
        "Prefer variety: at most one other book by the same author.",
        f"The reader is looking at:\n{current['title']} | {current['author']} | {current['genre']} | {current['language']} | {current['blurb']}\n\n"
        f"Catalogue (id | title | author | genre | language | blurb):\n{lines}\n\n"
        "Pick exactly 3 different books from the catalogue that this reader would enjoy next. Use the numeric ids exactly as given.",
        {
            "type": "object", "additionalProperties": False, "required": ["recommendations"],
            "properties": {"recommendations": {"type": "array", "items": {
                "type": "object", "additionalProperties": False, "required": ["bookId", "reason"],
                "properties": {"bookId": {"type": "integer"}, "reason": {"type": "string"}}}}},
        },
    )
    items: list[dict] = []
    source = "fallback"
    if ai:
        seen = set()
        for r in ai.get("recommendations", []):
            bid = r.get("bookId")
            if isinstance(bid, int) and bid in valid and bid not in seen and isinstance(r.get("reason"), str) and r["reason"].strip():
                seen.add(bid)
                items.append({"bookId": bid, "reason": r["reason"].strip()[:200]})
        items = items[:3]
        if len(items) == 3:
            source = "ai"
    if len(items) < 3:
        used = {i["bookId"] for i in items}
        scored = sorted(
            (b for b in others if b["id"] not in used),
            key=lambda b: (-(3 * (b["genre"] == current["genre"]) + 2 * (b["author"] == current["author"]) + (b["language"] == current["language"])), b["title"]),
        )
        by_id = {b["id"]: b for b in others}
        for pass_ in (1, 2):  # first pass: one book per author, for variety
            for b in scored:
                if len(items) >= 3:
                    break
                if any(i["bookId"] == b["id"] for i in items):
                    continue
                if pass_ == 1 and any(by_id[i["bookId"]]["author"] == b["author"] for i in items):
                    continue
                if b["author"] == current["author"]:
                    reason = f"More {b['author']} — the same voice and world as {current['title']}."
                elif b["genre"] == current["genre"]:
                    reason = f"Another {b['genre'].lower()} pick with the same pull as {current['title']}."
                elif b["language"] == current["language"]:
                    reason = f"A {b['language']} favourite for readers who enjoyed {current['title']}."
                else:
                    reason = f"A well-loved {b['genre'].lower()} title from our shelves."
                items.append({"bookId": b["id"], "reason": reason})
    run(
        "INSERT INTO recommendations(book_id,payload,source,created_at) VALUES (?,?,?,?)"
        " ON CONFLICT(book_id) DO UPDATE SET payload=excluded.payload, source=excluded.source, created_at=excluded.created_at",
        (book_id, json.dumps(items), source, now()),
    )
    return items, source


# ------------------------------------------------------------------ Customers say
def refresh_review_summary(book_id: int) -> None:
    from .db import now, one, q, run

    rows = [dict(r) for r in q("SELECT rating, body FROM reviews WHERE book_id=? ORDER BY created_at DESC LIMIT 60", (book_id,))]
    if len(rows) < SUMMARY_MIN_REVIEWS:
        run("DELETE FROM review_summaries WHERE book_id=?", (book_id,))
        return
    book = one("SELECT title FROM books WHERE id=?", (book_id,))
    reviews_txt = "\n".join(f"- {r['rating']}/5 — {' '.join(r['body'].split())[:600]}" for r in rows)
    ai = _ask_json(
        "You summarise customer reviews for a bookstore product page. Be faithful to the reviews: no invented claims, no spoilers, "
        "mention disagreement when reviewers disagree. Write in neutral third person ('Readers find...').",
        f"Book: {book['title'] if book else ''}\nReviews (rating/5 — text):\n{reviews_txt}\n\n"
        'Return a 2–3 sentence summary and 3–4 tags formatted exactly "Aspect: value" (e.g. "Story: gripping", "Pace: slow in places"). '
        "Aspect is 1–2 words, capitalised; value is 1–3 lowercase words.",
        {"type": "object", "additionalProperties": False, "required": ["summary", "tags"],
         "properties": {"summary": {"type": "string"}, "tags": {"type": "array", "items": {"type": "string"}}}},
    )
    valid_ai = (
        ai is not None and isinstance(ai.get("summary"), str) and 10 <= len(ai["summary"]) <= 600
        and isinstance(ai.get("tags"), list) and 3 <= len(ai["tags"]) <= 4
        and all(isinstance(t, str) and re.match(r"^[^:]{1,30}:\s*.{1,40}$", t) for t in ai["tags"])
    )
    result = ai if valid_ai else fallback_summary(rows)
    source = "ai" if valid_ai else "fallback"
    run(
        "INSERT INTO review_summaries(book_id,summary,tags,review_count,source,updated_at) VALUES (?,?,?,?,?,?)"
        " ON CONFLICT(book_id) DO UPDATE SET summary=excluded.summary, tags=excluded.tags, review_count=excluded.review_count,"
        " source=excluded.source, updated_at=excluded.updated_at",
        (book_id, result["summary"], json.dumps(result["tags"]), len(rows), source, now()),
    )


LEXICON = [
    ("Story", [(r"gripping|page.?turner|couldn'?t put|engrossing|unputdownable", "gripping"), (r"moving|heart|tear|cried|touching", "moving"),
               (r"funny|hilarious|humou?r|laugh", "funny"), (r"slow|drag", "slow in places")]),
    ("Writing", [(r"beautiful|lyrical|poetic|gorgeous prose|elegant", "lyrical"), (r"simple|easy|accessible|clear", "accessible"),
                 (r"dense|difficult|hard to follow", "demanding")]),
    ("Characters", [(r"character|people|vivid", "vivid")]),
    ("Translation", [(r"translat", "well regarded")]),
    ("Edition", [(r"binding|paper|print|cover|hardcover|edition", "well made")]),
    ("Setting", [(r"village|town|setting|atmosph|place|history|historical", "immersive")]),
]


def fallback_summary(reviews: list[dict]) -> dict:
    avg = sum(r["rating"] for r in reviews) / len(reviews)
    tone = "overwhelmingly positive" if avg >= 4.3 else "largely positive" if avg >= 3.5 else "mixed" if avg >= 2.5 else "mostly critical"
    text = " ".join(r["body"] for r in reviews)
    tags: list[str] = []
    for aspect, words in LEXICON:
        for pattern, value in words:
            if re.search(pattern, text, re.I):
                tags.append(f"{aspect}: {value}")
                break
        if len(tags) == 4:
            break
    overall = "recommended" if avg >= 3.5 else "divisive" if avg >= 2.5 else "not for everyone"
    extras = [f"Overall: {overall}", f"Rating: {avg:.1f} average", f"Reviews: {len(reviews)} readers"]
    while len(tags) < 3:
        tags.append(extras[len(tags) % 3])
    low = sum(1 for r in reviews if r["rating"] <= 2)
    summary = f"Reader response is {tone}, with an average of {avg:.1f} out of 5 across {len(reviews)} reviews."
    summary += f" {low} reader{'s' if low > 1 else ''} found it less rewarding." if low else " No reviewer rated it below three stars."
    return {"summary": summary, "tags": tags[:4]}
