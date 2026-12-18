import Link from "next/link";
import { prisma } from "@/lib/db";
import { getRecommendations } from "@/lib/ai";
import { BookCover } from "@/components/BookCover";
import { Reveal } from "@/components/Reveal";

export async function Recommendations({ bookId }: { bookId: string }) {
  const { items, source } = await getRecommendations(bookId);
  const books = await prisma.book.findMany({ where: { id: { in: items.map((i) => i.bookId) } }, include: { author: { select: { name: true } } } });
  const byId = new Map(books.map((b) => [b.id, b]));

  return (
    <>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {items.map((rec, i) => {
          const b = byId.get(rec.bookId);
          if (!b) return null;
          return (
            <Reveal key={rec.bookId} delay={i * 0.1}>
              <Link href={`/books/${b.slug}`} className="panel group flex h-full gap-5 p-5 transition-colors duration-500 hover:border-gold/40">
                <div className="w-20 shrink-0 text-[8px] transition-transform duration-700 group-hover:-translate-y-1 group-hover:-rotate-2">
                  <BookCover title={b.title} author={b.author.name} coverUrl={b.coverUrl} seed={b.slug} sizes="80px" className="shadow-xl" />
                </div>
                <div>
                  <h3 className="font-display text-xl leading-tight group-hover:text-gold-light">{b.title}</h3>
                  <p className="text-sm text-parchment/60 italic">{b.author.name}</p>
                  <p className="mt-3 text-sm leading-relaxed text-parchment/80">{rec.reason}</p>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
      <p className="mt-4 text-[0.68rem] tracking-[0.14em] text-muted uppercase">
        <span className="text-gold">✦</span> {source === "ai" ? "AI-picked from the PageNook catalogue" : "Picked from the PageNook catalogue by genre, author & language"}
      </p>
    </>
  );
}

export function RecommendationsSkeleton() {
  return (
    <div className="mt-10 grid gap-6 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="panel flex gap-5 p-5">
          <div className="skeleton aspect-[2/3] w-20 rounded-[2px]" />
          <div className="flex-1 space-y-3 pt-1">
            <div className="skeleton h-5 w-3/4 rounded" />
            <div className="skeleton h-3 w-1/2 rounded" />
            <div className="skeleton h-3 w-full rounded" />
            <div className="skeleton h-3 w-5/6 rounded" />
          </div>
        </div>
      ))}
      <p className="text-xs text-muted md:col-span-3">Our AI bookseller is choosing three titles for you…</p>
    </div>
  );
}
