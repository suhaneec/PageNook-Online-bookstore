import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { prisma } from "./db";
import { fallbackSummary } from "./summary-fallback";

const MODEL = "claude-opus-5-5";
const RECS_TTL_MS = 24 * 60 * 60 * 1000;

let client: Anthropic | null = null;
function getClient() {
  // Server deployments use ANTHROPIC_API_KEY. Without it every AI feature uses its deterministic fallback.
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 });
  return client;
}

/** One structured-output call. Returns parsed JSON or null (no key, refusal, error, invalid JSON). */
async function askJSON<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  validator: z.ZodType<T>;
  maxTokens?: number;
}): Promise<T | null> {
  const c = getClient();
  if (!c) return null;
  try {
    const res = await c.beta.messages.create({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      output_config: { effort: "low", format: { type: "json_schema", schema: opts.schema } },
      messages: [{ role: "user", content: opts.prompt }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const parsed = opts.validator.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch (err) {
    if (err instanceof Anthropic.APIError) console.warn(`[ai] API error ${err.status}: ${err.message}`);
    else console.warn("[ai] call failed:", (err as Error).message);
    return null;
  }
}

// ---------------------------------------------------------------- Books like this

export type Recommendation = { bookId: string; reason: string };

const RecsSchema = z.object({
  recommendations: z.array(z.object({ bookId: z.string(), reason: z.string().min(3).max(200) })).min(1).max(5),
});

export async function getRecommendations(bookId: string): Promise<{ items: Recommendation[]; source: "ai" | "fallback" }> {
  const cached = await prisma.recommendationCache.findUnique({ where: { bookId } });
  if (cached && Date.now() - cached.createdAt.getTime() < RECS_TTL_MS) {
    const items = JSON.parse(cached.payload) as Recommendation[];
    // Drop recommendations whose books were deleted since caching.
    const alive = await prisma.book.count({ where: { id: { in: items.map((i) => i.bookId) } } });
    if (alive === items.length) return { items, source: cached.source as "ai" | "fallback" };
  }

  const catalogue = await prisma.book.findMany({
    select: { id: true, title: true, blurb: true, language: true, author: { select: { name: true } }, genre: { select: { name: true } } },
    orderBy: { title: "asc" },
  });
  const current = catalogue.find((b) => b.id === bookId);
  if (!current) return { items: [], source: "fallback" };
  const others = catalogue.filter((b) => b.id !== bookId);
  const validIds = new Set(others.map((b) => b.id));

  const lines = others
    .map((b) => `${b.id} | ${b.title} | ${b.author.name} | ${b.genre.name} | ${b.language} | ${b.blurb}`)
    .join("\n");

  const ai = await askJSON({
    system:
      "You are the in-house book specialist at PageNook, an Indian bookstore. Recommend only books from the catalogue provided. " +
      "Each reason is one short sentence (max 20 words) addressed to the reader, naming the concrete link (theme, setting, style, author). " +
      "Prefer variety: at most one other book by the same author.",
    prompt:
      `The reader is looking at:\n${current.title} | ${current.author.name} | ${current.genre.name} | ${current.language} | ${current.blurb}\n\n` +
      `Catalogue (id | title | author | genre | language | blurb):\n${lines}\n\n` +
      "Pick exactly 3 different books from the catalogue that this reader would enjoy next. Use the ids exactly as given.",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["recommendations"],
      properties: {
        recommendations: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["bookId", "reason"],
            properties: { bookId: { type: "string" }, reason: { type: "string" } },
          },
        },
      },
    },
    validator: RecsSchema,
  });

  let items: Recommendation[] = [];
  let source: "ai" | "fallback" = "fallback";
  if (ai) {
    const seen = new Set<string>();
    items = ai.recommendations.filter((r) => validIds.has(r.bookId) && !seen.has(r.bookId) && seen.add(r.bookId)).slice(0, 3);
    if (items.length === 3) source = "ai";
  }
  if (items.length < 3) {
    // Fill (or fully build) with the deterministic similarity fallback.
    const used = new Set(items.map((i) => i.bookId));
    const scored = others
      .filter((b) => !used.has(b.id))
      .map((b) => {
        let score = 0;
        if (b.genre.name === current.genre.name) score += 3;
        if (b.author.name === current.author.name) score += 2;
        if (b.language === current.language) score += 1;
        return { b, score };
      })
      .sort((x, y) => y.score - x.score || x.b.title.localeCompare(y.b.title));
    const authorCount = (name: string) => items.filter((i) => others.find((o) => o.id === i.bookId)?.author.name === name).length;
    // Two passes: first at most one book per author (variety), then anything that fits.
    for (const pass of [1, 2]) for (const { b } of scored) {
      if (items.length >= 3) break;
      if (items.some((i) => i.bookId === b.id)) continue;
      if (pass === 1 && authorCount(b.author.name) >= 1) continue;
      const reason =
        b.author.name === current.author.name
          ? `More ${b.author.name} — the same voice and world as ${current.title}.`
          : b.genre.name === current.genre.name
            ? `Another ${b.genre.name.toLowerCase()} pick with the same pull as ${current.title}.`
            : b.language === current.language
              ? `A ${b.language} favourite for readers who enjoyed ${current.title}.`
              : `A well-loved ${b.genre.name.toLowerCase()} title from our shelves.`;
      items.push({ bookId: b.id, reason });
    }
  }

  await prisma.recommendationCache.upsert({
    where: { bookId },
    create: { bookId, payload: JSON.stringify(items), source },
    update: { payload: JSON.stringify(items), source, createdAt: new Date() },
  });
  return { items, source };
}

// ---------------------------------------------------------------- Customers say

const SummarySchema = z.object({
  summary: z.string().min(10).max(600),
  tags: z.array(z.string().regex(/^[^:]{1,30}:\s*.{1,40}$/)).min(3).max(4),
});

export const SUMMARY_MIN_REVIEWS = 3;

/** Regenerates the "Customers say" summary for a book. Called after every new/edited review. */
export async function refreshReviewSummary(bookId: string) {
  const reviews = await prisma.review.findMany({
    where: { bookId },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { rating: true, body: true },
  });
  if (reviews.length < SUMMARY_MIN_REVIEWS) {
    await prisma.reviewSummary.deleteMany({ where: { bookId } });
    return null;
  }
  const book = await prisma.book.findUnique({ where: { id: bookId }, select: { title: true } });

  const ai = await askJSON({
    system:
      "You summarise customer reviews for a bookstore product page. Be faithful to the reviews: no invented claims, no spoilers, " +
      "mention disagreement when reviewers disagree. Write in neutral third person ('Readers find...').",
    prompt:
      `Book: ${book?.title}\nReviews (rating/5 — text):\n` +
      reviews.map((r) => `- ${r.rating}/5 — ${r.body.replace(/\s+/g, " ").slice(0, 600)}`).join("\n") +
      '\n\nReturn a 2–3 sentence summary and 3–4 tags formatted exactly "Aspect: value" (e.g. "Story: gripping", "Pace: slow in places"). ' +
      "Aspect is 1–2 words, capitalised; value is 1–3 lowercase words.",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["summary", "tags"],
      properties: { summary: { type: "string" }, tags: { type: "array", items: { type: "string" } } },
    },
    validator: SummarySchema,
  });

  const result = ai ?? fallbackSummary(reviews);
  const source = ai ? "ai" : "fallback";
  return prisma.reviewSummary.upsert({
    where: { bookId },
    create: { bookId, summary: result.summary, tags: JSON.stringify(result.tags), reviewCount: reviews.length, source },
    update: { summary: result.summary, tags: JSON.stringify(result.tags), reviewCount: reviews.length, source },
  });
}

