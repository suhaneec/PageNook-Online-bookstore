import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BookForm } from "@/components/admin/BookForm";

export const metadata = { title: "Admin · Edit book" };

export default async function EditBook({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [book, authors, genres] = await Promise.all([
    prisma.book.findUnique({ where: { id }, include: { formats: true } }),
    prisma.author.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.genre.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!book) notFound();
  const f = (t: string) => {
    const x = book.formats.find((y) => y.type === t);
    return x ? { price: x.price, stock: x.stock } : null;
  };
  const d = book.releaseDate;
  const local = d ? new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : "";
  return (
    <>
      <h1 className="mb-8 font-display text-5xl">Edit · {book.title}</h1>
      <BookForm
        authors={authors}
        genres={genres}
        initial={{ id: book.id, title: book.title, authorId: book.authorId, genreId: book.genreId, language: book.language, blurb: book.blurb, coverUrl: book.coverUrl, pages: book.pages, year: book.year, releaseDate: local, featured: book.featured, pb: f("PAPERBACK"), hc: f("HARDCOVER") }}
      />
    </>
  );
}
