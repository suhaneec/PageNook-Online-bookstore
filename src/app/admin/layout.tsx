import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // pages and actions also check individually
  const links = [
    ["/admin", "Overview"],
    ["/admin/books", "Books & stock"],
    ["/admin/authors", "Authors"],
    ["/admin/orders", "Orders"],
  ];
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <p className="eyebrow">Admin atelier</p>
      <nav className="mt-4 flex flex-wrap gap-2 border-b border-white/[0.06] pb-4">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="chip hover:bg-gold/10">{label}</Link>
        ))}
        <Link href="/admin/books/new" className="chip ml-auto border-gold bg-gold/15">+ Add book</Link>
      </nav>
      <div className="mt-10">{children}</div>
    </div>
  );
}
