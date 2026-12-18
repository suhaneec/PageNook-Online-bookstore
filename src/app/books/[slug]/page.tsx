import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, isPreorder } from "@/lib/format";
import { BookCover } from "@/components/BookCover";
import { FormatSwitcher } from "@/components/FormatSwitcher";
import { Stars } from "@/components/Stars";
import { ReviewForm } from "@/components/ReviewForm";
import { TiltCover } from "@/components/TiltCover";
import { Reveal } from "@/components/Reveal";
import { Recommendations, RecommendationsSkeleton } from "./Recommendations";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { slug } = await params;
  const book = await prisma.book.findUnique({ where: { slug }, select: { title: true, blurb: true } });
  return book ? { title: book.title, description: book.blurb } : {};
}

export default async function BookPage({ params }: { params: Params }) {
  const { slug } = await params;
  const book = await prisma.book.findUnique({
    where: { slug },
    include: {
      author: true,
      genre: true,
      formats: { orderBy: { type: "desc" } }, // PAPERBACK first
      reviews: { include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      summary: true,
    },
  });
  if (!book) notFound();
  const user = await getCurrentUser();
  const preorder = isPreorder(book.releaseDate);
  const releaseLabel = book.releaseDate ? `releases ${formatDate(book.releaseDate)}` : undefined;
  const count = book.reviews.length;
  const avg = count ? book.reviews.reduce((s, r) => s + r.rating, 0) / count : 0;
  const mine = user ? book.reviews.find((r) => r.userId === user.id) : undefined;
  const tags: string[] = book.summary ? JSON.parse(book.summary.tags) : [];

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
      <nav className="text-[0.68rem] tracking-[0.2em] text-muted uppercase">
        <Link href="/books" className="hover:text-gold-light">Books</Link> <span className="mx-2">/</span>
        <Link href={`/books?genre=${book.genre.slug}`} className="hover:text-gold-light">{book.genre.name}</Link>
      </nav>

      <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-20">
        <div className="mx-auto w-full max-w-[380px] lg:sticky lg:top-28 lg:self-start">
          <TiltCover>
            <BookCover title={book.title} author={book.author.name} coverUrl={book.coverUrl} seed={book.slug} priority sizes="380px" className="text-[22px] shadow-[0_40px_80px_-30px_rgba(0,0,0,1),0_0_0_1px_rgba(255,255,255,0.04)]" />
          </TiltCover>
          <div className="mx-auto mt-6 h-5 w-3/4 rounded-[50%] bg-black/70 blur-xl" />
        </div>

        <div>
          <p className="eyebrow">{book.genre.name} · {book.language}</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.05] md:text-6xl">{book.title}</h1>
          <p className="mt-3 text-lg text-parchment/80 italic">
            by <Link href={`/authors/${book.author.slug}`} className="link-underline text-gold-light not-italic">{book.author.name}</Link>
          </p>
          <div className="mt-4 flex items-center gap-3 text-sm text-muted">
            {count ? (
              <>
                <Stars value={avg} />
                <span><span className="text-ivory">{avg.toFixed(1)}</span> · <a href="#reviews" className="hover:text-gold-light">{count} {count === 1 ? "review" : "reviews"}</a></span>
              </>
            ) : (
              <span>No reviews yet</span>
            )}
            {preorder && <span className="chip ml-2">Pre-order</span>}
          </div>
          <p className="mt-8 max-w-xl font-display text-[1.35rem] leading-relaxed text-parchment/90">{book.blurb}</p>

          <div className="max-w-xl">
            <FormatSwitcher
              formats={book.formats.map((f) => ({ id: f.id, type: f.type, price: f.price, stock: f.stock }))}
              preorder={preorder}
              releaseLabel={releaseLabel}
              returnTo={`/books/${book.slug}`}
            />
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-6 border-t border-white/[0.06] pt-6 text-sm">
            <div><dt className="label">Language</dt><dd>{book.language}</dd></div>
            <div><dt className="label">Pages</dt><dd>{book.pages ?? "—"}</dd></div>
            <div><dt className="label">{preorder ? "Release" : "First published"}</dt><dd>{preorder && book.releaseDate ? formatDate(book.releaseDate) : book.year ?? "—"}</dd></div>
          </dl>
        </div>
      </div>

      {/* ---------------------------------------------------------- Books like this */}
      <section className="mt-24">
        <Reveal>
          <p className="eyebrow">Books like this</p>
          <h2 className="mt-3 font-display text-4xl">If this one is on your nightstand…</h2>
        </Reveal>
        <Suspense fallback={<RecommendationsSkeleton />}>
          <Recommendations bookId={book.id} />
        </Suspense>
      </section>

      {/* ---------------------------------------------------------- Reviews */}
      <section id="reviews" className="mt-24 grid gap-12 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="eyebrow">Reader reviews</p>
          <div className="mt-4 flex items-end gap-4">
            <span className="font-display text-7xl text-gold-light">{count ? avg.toFixed(1) : "—"}</span>
            <div className="pb-3">
              <Stars value={avg} size={18} />
              <p className="mt-1 text-sm text-muted">{count} {count === 1 ? "review" : "reviews"}</p>
            </div>
          </div>

          {book.summary && count >= 3 ? (
            <div className="panel relative mt-8 overflow-hidden p-6">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
              <p className="font-display text-2xl">Customers say</p>
              <p className="mt-3 leading-relaxed text-parchment/85">{book.summary.summary}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {tags.map((t) => {
                  const [k, v] = t.split(/:\s*/);
                  return (
                    <span key={t} className="chip">
                      <span className="text-muted">{k}:</span>&nbsp;{v}
                    </span>
                  );
                })}
              </div>
              <p className="mt-5 flex items-center gap-2 text-[0.68rem] tracking-[0.14em] text-muted uppercase">
                <span className="text-gold">✦</span>
                {book.summary.source === "ai" ? "AI-generated from customer reviews" : "Summarised automatically from customer reviews (AI unavailable)"}
                <span className="normal-case tracking-normal">· based on {book.summary.reviewCount} reviews</span>
              </p>
            </div>
          ) : (
            <p className="mt-8 text-sm text-muted">A “Customers say” summary appears once a book has three reviews.</p>
          )}

          <div className="mt-8">
            {user ? (
              <ReviewForm key={mine?.id ?? "new"} bookId={book.id} existing={mine ? { rating: mine.rating, body: mine.body } : undefined} />
            ) : (
              <p className="panel p-6 text-sm text-muted">
                <Link href={`/login?next=/books/${book.slug}%23reviews`} className="text-gold-light underline-offset-4 hover:underline">Sign in</Link> to rate and review this book.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {book.reviews.length === 0 && <p className="text-muted">Be the first to review this book.</p>}
          {book.reviews.map((r) => (
            <Reveal key={r.id}>
              <article className="border-b border-white/[0.06] pb-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/30 font-display text-gold-light">{r.user.name[0]}</span>
                    <div>
                      <p className="text-sm text-ivory">{r.user.name}</p>
                      <p className="text-xs text-muted">{formatDate(r.createdAt)}</p>
                    </div>
                  </div>
                  <Stars value={r.rating} />
                </div>
                <p className="mt-3 leading-relaxed text-parchment/80 [overflow-wrap:anywhere]">{r.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}
