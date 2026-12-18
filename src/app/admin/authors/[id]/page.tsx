import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AuthorForm } from "@/components/admin/AuthorForm";

export const metadata = { title: "Admin · Edit author" };

export default async function EditAuthor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const author = await prisma.author.findUnique({ where: { id } });
  if (!author) notFound();
  return (
    <>
      <h1 className="mb-8 font-display text-5xl">Edit · {author.name}</h1>
      <AuthorForm initial={author} />
    </>
  );
}
