import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { formatDate, isPreorder } from "./format";
import type { BookCardData } from "@/components/BookCard";

export const cardInclude = {
  author: { select: { name: true, slug: true } },
  genre: { select: { name: true, slug: true } },
  formats: { select: { type: true, price: true, stock: true } },
} satisfies Prisma.BookInclude;

export type CardBook = Prisma.BookGetPayload<{ include: typeof cardInclude }>;

export async function ratingsFor(bookIds: string[]) {
  const rows = await prisma.review.groupBy({ by: ["bookId"], where: { bookId: { in: bookIds } }, _avg: { rating: true }, _count: true });
  return new Map(rows.map((r) => [r.bookId, { avg: r._avg.rating ?? 0, count: r._count }]));
}

export function minPrice(b: { formats: { price: number }[] }) {
  return b.formats.length ? Math.min(...b.formats.map((f) => f.price)) : null;
}

export function toCard(b: CardBook, ratings?: Map<string, { avg: number; count: number }>): BookCardData {
  const r = ratings?.get(b.id);
  const pre = isPreorder(b.releaseDate);
  return {
    slug: b.slug,
    title: b.title,
    author: b.author.name,
    coverUrl: b.coverUrl,
    language: b.language,
    minPrice: minPrice(b),
    preorder: pre,
    releaseLabel: pre && b.releaseDate ? `Releases ${formatDate(b.releaseDate)}` : undefined,
    rating: r?.avg ?? null,
    reviewCount: r?.count ?? 0,
  };
}

/** Normalised comparison for author search: "rk narayan" matches "R. K. Narayan". */
export function normalizeName(s: string) {
  return s.toLowerCase().replace(/^(munshi|sri|shri)\s+/, "").replace(/[^a-z0-9]/g, "");
}
