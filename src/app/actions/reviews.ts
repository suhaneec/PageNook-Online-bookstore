"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { refreshReviewSummary } from "@/lib/ai";

export type ReviewState = { ok?: boolean; error?: string } | undefined;

const ReviewSchema = z.object({
  bookId: z.string().min(1),
  rating: z.coerce.number().int().min(1, "Please choose a rating.").max(5),
  body: z.string().trim().min(10, "Please write at least 10 characters.").max(1500, "Please keep it under 1500 characters."),
});

export async function submitReview(_: ReviewState, formData: FormData): Promise<ReviewState> {
  const parsed = ReviewSchema.safeParse(Object.fromEntries(formData));
  const book = await prisma.book.findUnique({ where: { id: String(formData.get("bookId") ?? "") }, select: { id: true, slug: true } });
  if (!book) return { error: "Book not found." };
  const user = await requireUser(`/books/${book.slug}#reviews`);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await prisma.review.upsert({
    where: { userId_bookId: { userId: user.id, bookId: book.id } },
    create: { userId: user.id, bookId: book.id, rating: parsed.data.rating, body: parsed.data.body },
    update: { rating: parsed.data.rating, body: parsed.data.body, createdAt: new Date() },
  });
  // Regenerate "Customers say" (AI when available) once the book has 3+ reviews.
  await refreshReviewSummary(book.id);
  revalidatePath(`/books/${book.slug}`);
  return { ok: true };
}
