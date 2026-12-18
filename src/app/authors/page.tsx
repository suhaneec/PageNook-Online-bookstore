import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Reveal } from "@/components/Reveal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Authors" };

export default async function AuthorsPage() {
  const authors = await prisma.author.findMany({
    orderBy: { name: "asc" },
    include: { books: { select: { language: true } }, _count: { select: { books: true } } },
  });
  return (
    <>
      <section className="relative overflow-hidden">
        <Image src="/images/library-aisle.webp" alt="" fill priority sizes="100vw" className="object-cover opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-b from-obsidian/40 via-obsidian/80 to-obsidian" />
        <div className="relative mx-auto max-w-7xl px-5 pt-20 pb-14 md:px-8">
          <p className="eyebrow">The authors</p>
          <h1 className="mt-3 font-display text-5xl md:text-7xl">Voices on our shelves</h1>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-px overflow-hidden px-5 md:grid-cols-2 md:px-8">
        {authors.map((a, i) => (
          <Reveal key={a.id} delay={(i % 2) * 0.08}>
            <Link href={`/authors/${a.slug}`} className="group block border-b border-white/[0.06] py-8 md:pr-10">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-3xl transition-colors group-hover:text-gold-light">{a.name}</h2>
                <span className="text-xs whitespace-nowrap text-gold/80">{a._count.books} {a._count.books === 1 ? "book" : "books"} →</span>
              </div>
              <p className="mt-1 text-xs tracking-[0.18em] text-muted uppercase">
                b. {a.born} · {a.origin} · {[...new Set(a.books.map((b) => b.language))].join(", ")}
              </p>
              <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-parchment/70">{a.bio}</p>
            </Link>
          </Reveal>
        ))}
      </div>
    </>
  );
}
