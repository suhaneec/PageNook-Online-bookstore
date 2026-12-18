import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-white/[0.05]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <p className="font-display text-2xl"><span className="gold-text">Page</span>Nook</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            A small, obsessive bookshop for English and Indian-language literature. Paperbacks for reading on trains, hardcovers for keeping.
          </p>
        </div>
        <div className="text-sm">
          <p className="eyebrow mb-4">Browse</p>
          <ul className="space-y-2 text-parchment/70">
            <li><Link className="link-underline" href="/books">All books</Link></li>
            <li><Link className="link-underline" href="/authors">Authors</Link></li>
            <li><Link className="link-underline" href="/books?availability=preorder">Pre-orders</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="eyebrow mb-4">Languages</p>
          <ul className="space-y-2 text-parchment/70">
            {["English", "Hindi", "Bengali", "Tamil", "Malayalam"].map((l) => (
              <li key={l}><Link className="link-underline" href={`/books?language=${l}`}>{l}</Link></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="hairline" />
      <p className="mx-auto max-w-7xl px-5 py-6 text-[0.7rem] tracking-wider text-muted md:px-8">
        © 2026 PageNook · A LEAP AI Residency project · Payments are simulated · Photography via Unsplash, covers via Open Library
      </p>
    </footer>
  );
}
