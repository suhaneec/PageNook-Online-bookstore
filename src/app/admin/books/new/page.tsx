import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BookForm } from "@/components/admin/BookForm";

export const metadata = { title: "Admin · New book" };

export default async function NewBook() {
  await requireAdmin();
  const [authors, genres] = await Promise.all([prisma.author.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }), prisma.genre.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  return (
    <>
      <h1 className="mb-8 font-display text-5xl">Add a book</h1>
      <BookForm authors={authors} genres={genres} />
    </>
  );
}
