"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";

// Every action re-checks the role from the DB. The proxy/UI hiding is never trusted.

export type AdminState = { error?: string; ok?: string } | undefined;

const money = z.coerce.number().int("Whole rupees only").min(1, "Price must be at least ₹1").max(100000);
const stock = z.coerce.number().int("Whole numbers only").min(0, "Stock can't be negative").max(100000);

const BookSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Title is required").max(160),
  authorId: z.string().min(1, "Choose an author"),
  genreId: z.string().min(1, "Choose a genre"),
  language: z.string().trim().min(2, "Language is required").max(30),
  blurb: z.string().trim().min(10, "Blurb must be at least 10 characters").max(600),
  coverUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Cover must be an https:// URL or a /covers/ path")
    .optional(),
  pages: z.union([z.literal(""), z.coerce.number().int().min(1).max(10000)]).optional(),
  year: z.union([z.literal(""), z.coerce.number().int().min(1000).max(2100)]).optional(),
  releaseDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  featured: z.preprocess((v) => v === "on", z.boolean()),
  pbEnabled: z.preprocess((v) => v === "on", z.boolean()),
  hcEnabled: z.preprocess((v) => v === "on", z.boolean()),
});

export async function saveBook(_: AdminState, formData: FormData): Promise<AdminState> {
  await requireAdmin();
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = BookSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (!d.pbEnabled && !d.hcEnabled) return { error: "Enable at least one format (paperback or hardcover)." };

  const formats: { type: "PAPERBACK" | "HARDCOVER"; enabled: boolean; price?: number; stock?: number }[] = [];
  for (const [type, prefix, enabled] of [["PAPERBACK", "pb", d.pbEnabled], ["HARDCOVER", "hc", d.hcEnabled]] as const) {
    if (!enabled) {
      formats.push({ type, enabled });
      continue;
    }
    const p = money.safeParse(raw[`${prefix}Price`]);
    const s = stock.safeParse(raw[`${prefix}Stock`]);
    if (!p.success) return { error: `${type === "PAPERBACK" ? "Paperback" : "Hardcover"} price: ${p.error.issues[0].message}` };
    if (!s.success) return { error: `${type === "PAPERBACK" ? "Paperback" : "Hardcover"} stock: ${s.error.issues[0].message}` };
    formats.push({ type, enabled, price: p.data, stock: s.data });
  }

  const [author, genre] = await Promise.all([prisma.author.findUnique({ where: { id: d.authorId } }), prisma.genre.findUnique({ where: { id: d.genreId } })]);
  if (!author || !genre) return { error: "Unknown author or genre." };

  const data = {
    title: d.title,
    authorId: d.authorId,
    genreId: d.genreId,
    language: d.language,
    blurb: d.blurb,
    coverUrl: d.coverUrl || null,
    pages: d.pages === "" || d.pages === undefined ? null : d.pages,
    year: d.year === "" || d.year === undefined ? null : d.year,
    releaseDate: d.releaseDate ? new Date(`${d.releaseDate}T00:00:00+05:30`) : null,
    featured: d.featured,
  };

  let bookId = d.id;
  let slug: string;
  if (bookId) {
    const existing = await prisma.book.findUnique({ where: { id: bookId } });
    if (!existing) return { error: "Book not found." };
    slug = existing.slug;
    await prisma.book.update({ where: { id: bookId }, data });
  } else {
    const base = slugify(`${d.title}`) || "book";
    slug = base;
    for (let n = 2; await prisma.book.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
    bookId = (await prisma.book.create({ data: { ...data, slug } })).id;
  }

  for (const f of formats) {
    const current = await prisma.bookFormat.findUnique({ where: { bookId_type: { bookId, type: f.type } }, include: { _count: { select: { orderItems: true } } } });
    if (f.enabled) {
      await prisma.bookFormat.upsert({
        where: { bookId_type: { bookId, type: f.type } },
        create: { bookId, type: f.type, price: f.price!, stock: f.stock! },
        update: { price: f.price!, stock: f.stock! },
      });
    } else if (current) {
      // Formats that appear in past orders are kept (history) but taken out of sale.
      if (current._count.orderItems > 0) await prisma.bookFormat.update({ where: { id: current.id }, data: { stock: 0 } });
      else await prisma.bookFormat.delete({ where: { id: current.id } });
    }
  }
  await prisma.recommendationCache.deleteMany({}); // catalogue changed: let "Books like this" consider it
  revalidatePath("/", "layout");
  redirect(`/admin/books?saved=${encodeURIComponent(slug)}`);
}

export async function updateStock(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("formatId") ?? "");
  const s = stock.safeParse(formData.get("stock"));
  const p = money.safeParse(formData.get("price"));
  if (!s.success || !p.success) return;
  await prisma.bookFormat.update({ where: { id }, data: { stock: s.data, price: p.data } });
  revalidatePath("/", "layout");
}

const AuthorSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Name is required").max(80),
  bio: z.string().trim().min(10, "Bio must be at least 10 characters").max(1000),
  born: z.string().trim().max(20).optional(),
  origin: z.string().trim().max(80).optional(),
});

export async function saveAuthor(_: AdminState, formData: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = AuthorSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, ...d } = parsed.data;
  const data = { name: d.name, bio: d.bio, born: d.born || null, origin: d.origin || null };
  if (id) {
    await prisma.author.update({ where: { id }, data });
  } else {
    const base = slugify(d.name) || "author";
    let slug = base;
    for (let n = 2; await prisma.author.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
    await prisma.author.create({ data: { ...data, slug } });
  }
  revalidatePath("/", "layout");
  redirect("/admin/authors?saved=1");
}
