import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { cardInclude, ratingsFor, toCard } from "@/lib/catalog";
import { BookCard } from "@/components/BookCard";
import { Reveal } from "@/components/Reveal";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ from?: string; q?: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const a = await prisma.author.findUnique({ where: { slug }, select: { name: true } });
  return a ? { title: a.name } : {};
}

export default async function AuthorPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { from, q } = await searchParams;
  const author = await prisma.author.findUnique({
    where: { slug },
    include: { books: { include: cardInclude, orderBy: [{ year: "asc" }, { title: "asc" }] } },
  });
  if (!author) notFound();
  const ratings = await ratingsFor(author.books.map((b) => b.id));
  const languages = [...new Set(author.books.map((b) => b.language))];

  return (
    <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
      {from === "search" && (
        <p className="mb-6 text-sm text-muted">
          Showing the author matching “<span className="text-ivory">{q}</span>”. <Link href={`/books?q=${encodeURIComponent(q ?? "")}&genre=`} className="text-gold-light hover:underline">See all results</Link>
        </p>
      )}
      <Reveal className="grid gap-10 border-b border-white/[0.06] pb-14 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="eyebrow">Author</p>
          <h1 className="mt-3 font-display text-6xl leading-none md:text-8xl">{author.name}</h1>
          <p className="mt-5 text-xs tracking-[0.22em] text-muted uppercase">
            Born {author.born} · {author.origin}
          </p>
        </div>
        <div className="flex flex-col justify-end">
          <p className="font-display text-xl leading-relaxed text-parchment/85 italic">{author.bio}</p>
          <div className="mt-6 flex gap-8 text-sm">
            <div><p className="label mb-1">Books</p><p className="font-display text-3xl text-gold-light">{author.books.length}</p></div>
            <div><p className="label mb-1">Languages</p><p className="pt-2 text-parchment">{languages.join(" · ")}</p></div>
          </div>
        </div>
      </Reveal>

      <h2 className="mt-14 font-display text-3xl">All books by {author.name}</h2>
      {author.books.length === 0 ? (
        <p className="mt-6 text-muted">No books by this author yet.</p>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4" data-testid="author-books">
          {author.books.map((b, i) => (
            <BookCard key={b.id} book={toCard(b, ratings)} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
