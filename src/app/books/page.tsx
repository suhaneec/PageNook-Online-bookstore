import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cardInclude, minPrice, normalizeName, ratingsFor, toCard } from "@/lib/catalog";
import { BookCard } from "@/components/BookCard";
import { CatalogueFilters } from "@/components/CatalogueFilters";

export const dynamic = "force-dynamic";
export const metadata = { title: "Books" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function BooksPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const genre = one(sp.genre);
  const language = one(sp.language);
  const min = parseInt(one(sp.min)) || undefined;
  const max = parseInt(one(sp.max)) || undefined;
  const availability = one(sp.availability);
  const sort = one(sp.sort) || "featured";

  const [genres, languagesRaw, allAuthors] = await Promise.all([
    prisma.genre.findMany({ orderBy: { name: "asc" } }),
    prisma.book.findMany({ distinct: ["language"], select: { language: true }, orderBy: { language: "asc" } }),
    prisma.author.findMany({ select: { id: true, slug: true, name: true, _count: { select: { books: true } } } }),
  ]);

  // Author search: "narayan", "R K Narayan", "tagore" ...
  const nq = normalizeName(q);
  const matchedAuthors = nq.length >= 3 ? allAuthors.filter((a) => normalizeName(a.name).includes(nq)) : [];

  const where: Prisma.BookWhereInput = { AND: [] };
  const and = where.AND as Prisma.BookWhereInput[];
  if (q) {
    and.push({
      OR: [{ title: { contains: q } }, { author: { name: { contains: q } } }, ...(matchedAuthors.length ? [{ authorId: { in: matchedAuthors.map((a) => a.id) } }] : [])],
    });
  }
  if (genre) and.push({ genre: { slug: genre } });
  if (language) and.push({ language });
  if (min || max) and.push({ formats: { some: { price: { gte: min ?? 0, lte: max ?? 1_000_000 } } } });
  if (availability === "preorder") and.push({ releaseDate: { gt: new Date() } });
  if (availability === "instock") and.push({ formats: { some: { stock: { gt: 0 } } } });

  const books = await prisma.book.findMany({ where, include: cardInclude });

  // Exactly one author matches and no title matched on its own -> go straight to the author page.
  if (q && matchedAuthors.length === 1 && !genre && !language && !min && !max && !availability) {
    const titleHits = books.filter((b) => b.title.toLowerCase().includes(q.toLowerCase()));
    if (titleHits.length === 0) redirect(`/authors/${matchedAuthors[0].slug}?from=search&q=${encodeURIComponent(q)}`);
  }

  const sorted = [...books].sort((a, b) => {
    switch (sort) {
      case "price-asc":
        return (minPrice(a) ?? 0) - (minPrice(b) ?? 0);
      case "price-desc":
        return (minPrice(b) ?? 0) - (minPrice(a) ?? 0);
      case "title":
        return a.title.localeCompare(b.title);
      case "newest":
        return (b.year ?? 0) - (a.year ?? 0);
      default:
        return Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title);
    }
  });
  const ratings = await ratingsFor(sorted.map((b) => b.id));
  const languages = languagesRaw.map((l) => l.language);
  const heading = availability === "preorder" ? "Pre-orders" : genre ? genres.find((g) => g.slug === genre)?.name ?? "Books" : language ? `${language} books` : "The shelves";

  return (
    <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
      <p className="eyebrow">Catalogue</p>
      <h1 className="mt-3 font-display text-5xl md:text-6xl">{heading}</h1>

      <CatalogueFilters genres={genres.map((g) => ({ slug: g.slug, name: g.name }))} languages={languages} />

      {matchedAuthors.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <span className="text-[0.65rem] tracking-[0.24em] text-muted uppercase">Authors</span>
          {matchedAuthors.map((a) => (
            <Link key={a.id} href={`/authors/${a.slug}`} className="chip hover:bg-gold/10">
              {a.name} · {a._count.books} books →
            </Link>
          ))}
        </div>
      )}

      <p className="mt-8 text-sm text-muted">
        {sorted.length} {sorted.length === 1 ? "title" : "titles"}
        {q && (
          <>
            {" "}for “<span className="text-ivory">{q}</span>”
          </>
        )}
      </p>

      {sorted.length === 0 ? (
        <div className="panel mt-8 p-14 text-center">
          <p className="font-display text-3xl">Nothing on this shelf — yet.</p>
          <p className="mt-2 text-muted">Try a different title, author, or loosen the filters.</p>
          <Link href="/books" className="btn btn-ghost mt-6">Clear filters</Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4">
          {sorted.map((b, i) => (
            <BookCard key={b.id} book={toCard(b, ratings)} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
