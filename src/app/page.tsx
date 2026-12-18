import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { cardInclude, minPrice, ratingsFor, toCard } from "@/lib/catalog";
import { BookCard } from "@/components/BookCard";
import { BookCover } from "@/components/BookCover";
import { Book3DShowcase } from "@/components/Book3DShowcase";
import { Reveal } from "@/components/Reveal";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const [featured, preorders, genres, authors, newest, titleCount, languageRows] = await Promise.all([
    prisma.book.findMany({ where: { featured: true }, include: cardInclude, orderBy: { title: "asc" } }),
    prisma.book.findMany({ where: { releaseDate: { gt: now } }, include: cardInclude, orderBy: { releaseDate: "asc" } }),
    prisma.genre.findMany({ include: { _count: { select: { books: true } } }, orderBy: { name: "asc" } }),
    prisma.author.findMany({ include: { _count: { select: { books: true } } }, orderBy: { name: "asc" } }),
    prisma.book.findMany({ include: cardInclude, orderBy: { createdAt: "desc" }, take: 4 }),
    prisma.book.count(),
    prisma.book.findMany({ distinct: ["language"], select: { language: true } }),
  ]);
  const ratings = await ratingsFor([...featured, ...newest].map((b) => b.id));

  const order = ["the-god-of-small-things", "sea-of-poppies", "malgudi-days", "godaan-hindi", "jaya", "ponniyin-selvan-tamil"];
  const showcase = featured
    .filter((b) => b.coverUrl && !(b.releaseDate && b.releaseDate > now))
    .sort((a, b) => (order.indexOf(a.slug) + 99) % 99 - (order.indexOf(b.slug) + 99) % 99)
    .slice(0, 6)
    .map((b) => ({ slug: b.slug, title: b.title, author: b.author.name, coverUrl: b.coverUrl, blurb: b.blurb, genre: b.genre.name, language: b.language, minPrice: minPrice(b) }));
  const curated = featured.filter((b) => !(b.releaseDate && b.releaseDate > now)).slice(0, 8);

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden">
        <Image src="/images/spines-gold.webp" alt="" fill priority sizes="100vw" className="object-cover object-center opacity-[0.16]" />
        <div className="absolute inset-0 bg-gradient-to-r from-obsidian via-obsidian/90 to-obsidian/60" />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-transparent to-obsidian/40" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pt-16 pb-20 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <Reveal>
            <p className="eyebrow">English · हिन्दी · বাংলা · தமிழ் · മലയാളം</p>
            <h1 className="mt-6 font-display text-[3.2rem] leading-[1.02] font-medium text-ivory md:text-[4.6rem]">
              A boutique for
              <br />
              <span className="gold-text gold-text-animated italic">books worth keeping.</span>
            </h1>
            <p className="mt-6 max-w-md text-[0.98rem] leading-relaxed text-parchment/75">
              Linen hardcovers, deckle-edged paperbacks and the great Indian classics in the languages they were written in — chosen by hand, wrapped with care.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/books" className="btn btn-gold">Explore the shelves</Link>
              <Link href="/books?availability=preorder" className="btn btn-ghost">Pre-order editions</Link>
            </div>
            <dl className="mt-14 grid max-w-md grid-cols-3 gap-6 border-t border-white/[0.06] pt-6">
              {[
                ["Titles", String(titleCount)],
                ["Languages", String(languageRows.length)],
                ["Gift wrap", "₹49"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.6rem] tracking-[0.28em] text-muted uppercase">{k}</dt>
                  <dd className="mt-1 font-display text-3xl text-gold-light">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          {showcase.length > 0 && <Book3DShowcase books={showcase} />}
        </div>
      </section>

      {/* ---------------------------------------------------------------- Curated */}
      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
        <SectionHead eyebrow="The curator's table" title="Books we press into friends' hands" href="/books" cta="View all books" />
        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4">
          {curated.map((b, i) => (
            <BookCard key={b.id} book={toCard(b, ratings)} index={i} />
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- Editorial band */}
      <section className="relative my-10 overflow-hidden">
        <div className="relative mx-auto grid max-w-7xl items-stretch md:grid-cols-2">
          <Reveal className="relative min-h-[360px] md:min-h-[480px]">
            <Image src="/images/library-warm.webp" alt="Warmly lit library shelves of hardcover books" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-obsidian/70" />
          </Reveal>
          <Reveal delay={0.15} className="flex flex-col justify-center bg-onyx px-8 py-14 md:px-14">
            <p className="eyebrow">The PageNook standard</p>
            <h2 className="mt-5 font-display text-4xl leading-tight md:text-5xl">Every edition, held in the hand before it reaches yours.</h2>
            <p className="mt-6 text-parchment/70 leading-relaxed">
              We stock the original-language editions of Premchand, Tagore, Kalki and Basheer beside the English novels they inspired. Paperbacks are chosen for their paper, hardcovers for their binding — and every order can be gift-wrapped in hand-folded paper with a note in your words.
            </p>
            <div className="mt-8 flex gap-8 text-sm text-gold-light">
              <span>Cloth bindings</span>
              <span>Deckle edges</span>
              <span>Hand-wrapped</span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Pre-orders */}
      {preorders.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-20 md:px-8">
          <SectionHead eyebrow="Forthcoming" title="Reserve the first printing" href="/books?availability=preorder" cta="All pre-orders" />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {preorders.map((b, i) => (
              <Reveal key={b.id} delay={i * 0.08}>
                <Link href={`/books/${b.slug}`} className="panel group flex gap-6 p-5 transition-colors hover:border-gold/30">
                  <div className="w-24 shrink-0 text-[9px]">
                    <BookCardMini book={b} />
                  </div>
                  <div className="flex flex-col justify-center">
                    <p className="text-[0.62rem] tracking-[0.24em] text-gold uppercase">Releases {formatDate(b.releaseDate!)}</p>
                    <h3 className="mt-2 font-display text-2xl leading-tight group-hover:text-gold-light">{b.title}</h3>
                    <p className="mt-1 text-sm text-parchment/60 italic">{b.author.name}</p>
                    <p className="mt-3 line-clamp-2 text-sm text-muted">{b.blurb}</p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- Genres */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <SectionHead eyebrow="Shelves" title="Browse by genre" />
        <div className="mt-10 grid border-t border-white/[0.06] md:grid-cols-2">
          {genres.map((g, i) => (
            <Reveal key={g.id} delay={i * 0.04}>
              <Link href={`/books?genre=${g.slug}`} className="group flex items-baseline justify-between border-b border-white/[0.06] py-6 pr-6 md:odd:border-r md:odd:pr-10 md:even:pl-10">
                <div>
                  <h3 className="font-display text-3xl text-ivory transition-colors group-hover:text-gold-light">{g.name}</h3>
                  <p className="mt-1 text-sm text-muted">{g.tagline}</p>
                </div>
                <span className="text-xs tracking-[0.2em] text-gold/80">{String(g._count.books).padStart(2, "0")} →</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- Authors */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <SectionHead eyebrow="The authors" title={`${authors.length} voices, ${languageRows.length} languages`} href="/authors" cta="All authors" />
        <div className="mt-10 flex flex-wrap gap-3">
          {authors.map((a) => (
            <Link key={a.id} href={`/authors/${a.slug}`} className="group rounded-full border border-white/10 px-5 py-2.5 transition-all duration-500 hover:border-gold/60 hover:bg-gold/5">
              <span className="font-display text-lg text-parchment group-hover:text-gold-light">{a.name}</span>
              <span className="ml-2 text-xs text-muted">{a._count.books}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

function SectionHead({ eyebrow, title, href, cta }: { eyebrow: string; title: string; href?: string; cta?: string }) {
  return (
    <Reveal className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-3 font-display text-4xl md:text-5xl">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="link-underline pb-1 text-[0.7rem] tracking-[0.24em] text-gold-light uppercase">
          {cta} →
        </Link>
      )}
    </Reveal>
  );
}

function BookCardMini({ book }: { book: { title: string; slug: string; coverUrl: string | null; author: { name: string } } }) {
  return <BookCover title={book.title} author={book.author.name} coverUrl={book.coverUrl} seed={book.slug} sizes="96px" className="shadow-xl" />;
}
