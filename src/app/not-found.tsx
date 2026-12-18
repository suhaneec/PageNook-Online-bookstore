import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-32 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 font-display text-6xl">This page is not on our shelves.</h1>
      <p className="mt-4 text-muted">It may have been moved, or it may never have existed.</p>
      <Link href="/books" className="btn btn-gold mt-10">Back to the books</Link>
    </div>
  );
}
