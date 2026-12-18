import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatLabel, isPreorder } from "@/lib/format";
import { updateStock } from "@/app/actions/admin";

export const metadata = { title: "Admin · Books" };

export default async function AdminBooks({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { saved } = await searchParams;
  const books = await prisma.book.findMany({
    include: { author: { select: { name: true } }, formats: { orderBy: { type: "desc" } } },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <>
      <div className="flex items-end justify-between">
        <h1 className="font-display text-5xl">Books & stock</h1>
        <Link href="/admin/books/new" className="btn btn-gold">Add book</Link>
      </div>
      {saved && (
        <p className="mt-6 rounded-sm border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
          Saved. It’s live in the catalogue — <Link className="underline" href={`/books/${saved}`}>view product page</Link>.
        </p>
      )}
      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-[0.65rem] tracking-[0.2em] text-muted uppercase">
              <th className="py-3 pr-4">Book</th>
              <th className="py-3 pr-4">Language</th>
              <th className="py-3 pr-4">Formats · price (₹) · stock</th>
              <th className="py-3" />
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.id} className="border-b border-white/[0.05] align-top">
                <td className="py-4 pr-4">
                  <Link href={`/books/${b.slug}`} className="font-display text-lg hover:text-gold-light">{b.title}</Link>
                  <p className="text-xs text-muted">{b.author.name}{isPreorder(b.releaseDate) && <span className="ml-2 text-gold">Pre-order</span>}</p>
                </td>
                <td className="py-4 pr-4 text-parchment/70">{b.language}</td>
                <td className="py-4 pr-4">
                  <div className="space-y-2">
                    {b.formats.map((f) => (
                      <form key={f.id} action={updateStock} className="flex items-center gap-2">
                        <input type="hidden" name="formatId" value={f.id} />
                        <span className="w-20 text-xs text-muted">{formatLabel(f.type)}</span>
                        <input name="price" type="number" min={1} defaultValue={f.price} aria-label={`${formatLabel(f.type)} price`} className="field w-24 py-1.5" />
                        <input name="stock" type="number" min={0} defaultValue={f.stock} aria-label={`${formatLabel(f.type)} stock`} className={`field w-20 py-1.5 ${f.stock === 0 ? "border-danger/60" : ""}`} />
                        <button className="text-xs tracking-[0.16em] text-gold uppercase hover:text-gold-light">Save</button>
                      </form>
                    ))}
                  </div>
                </td>
                <td className="py-4 text-right">
                  <Link href={`/admin/books/${b.id}`} className="text-xs tracking-[0.16em] text-muted uppercase hover:text-gold-light">Edit →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
