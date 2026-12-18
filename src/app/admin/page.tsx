import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatINR, formatLabel } from "@/lib/format";

export const metadata = { title: "Admin" };

export default async function AdminHome() {
  await requireAdmin();
  const [books, authors, orders, revenue, lowStock] = await Promise.all([
    prisma.book.count(),
    prisma.author.count(),
    prisma.order.count(),
    prisma.order.aggregate({ _sum: { total: true } }),
    prisma.bookFormat.findMany({ where: { stock: { lte: 5 } }, include: { book: { select: { title: true, id: true } } }, orderBy: { stock: "asc" }, take: 10 }),
  ]);
  return (
    <>
      <h1 className="font-display text-5xl">Overview</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        {[
          ["Books", books],
          ["Authors", authors],
          ["Orders", orders],
          ["Revenue", formatINR(revenue._sum.total ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="panel p-6">
            <p className="label">{k}</p>
            <p className="font-display text-4xl text-gold-light">{v}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-12 font-display text-3xl">Low stock</h2>
      <ul className="mt-4 divide-y divide-white/[0.06] border-y border-white/[0.06] text-sm">
        {lowStock.map((f) => (
          <li key={f.id} className="flex justify-between py-3">
            <Link href={`/admin/books/${f.book.id}`} className="hover:text-gold-light">{f.book.title} · <span className="text-muted">{formatLabel(f.type)}</span></Link>
            <span className={f.stock === 0 ? "text-danger" : "text-gold"}>{f.stock} left</span>
          </li>
        ))}
      </ul>
    </>
  );
}
