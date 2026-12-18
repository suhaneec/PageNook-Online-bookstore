import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata = { title: "Admin · Authors" };

export default async function AdminAuthors({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { saved } = await searchParams;
  const authors = await prisma.author.findMany({ include: { _count: { select: { books: true } } }, orderBy: { name: "asc" } });
  return (
    <>
      <div className="flex items-end justify-between">
        <h1 className="font-display text-5xl">Authors</h1>
        <Link href="/admin/authors/new" className="btn btn-gold">Add author</Link>
      </div>
      {saved && <p className="mt-6 rounded-sm border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">Author saved.</p>}
      <ul className="mt-8 divide-y divide-white/[0.06] border-y border-white/[0.06]">
        {authors.map((a) => (
          <li key={a.id} className="flex items-center justify-between py-4">
            <div>
              <Link href={`/authors/${a.slug}`} className="font-display text-xl hover:text-gold-light">{a.name}</Link>
              <p className="text-xs text-muted">{a._count.books} books · {a.origin}</p>
            </div>
            <Link href={`/admin/authors/${a.id}`} className="text-xs tracking-[0.16em] text-muted uppercase hover:text-gold-light">Edit →</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
