"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

type Props = { genres: { slug: string; name: string }[]; languages: string[] };

export function CatalogueFilters({ genres, languages }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  function update(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    startTransition(() => router.replace(`${pathname}?${sp.toString()}`, { scroll: false }));
  }

  // Debounced search-as-you-type.
  useEffect(() => {
    if ((params.get("q") ?? "") === q) return;
    const t = setTimeout(() => update({ q }), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sel = "field appearance-none pr-8 bg-[url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6'><path d='M0 0l5 6 5-6z' fill='%23c9a45c'/></svg>\")] bg-[length:10px_6px] bg-[right_12px_center] bg-no-repeat";

  return (
    <form
      role="search"
      className="mt-10 grid gap-3 md:grid-cols-[2fr_1fr_1fr_0.7fr_0.7fr_1fr]"
      onSubmit={(e) => {
        e.preventDefault();
        update({ q });
      }}
    >
      <div className="relative">
        <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search title or author — try “Narayan”"
          className="field pl-10"
          aria-label="Search by title or author"
        />
        <svg className="absolute top-1/2 left-3.5 -translate-y-1/2 text-gold" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        {pending && <span className="absolute top-1/2 right-3 h-1.5 w-1.5 -translate-y-1/2 animate-pulse rounded-full bg-gold" />}
      </div>
      <select aria-label="Genre" className={sel} value={params.get("genre") ?? ""} onChange={(e) => update({ genre: e.target.value })}>
        <option value="">All genres</option>
        {genres.map((g) => (
          <option key={g.slug} value={g.slug}>{g.name}</option>
        ))}
      </select>
      <select aria-label="Language" className={sel} value={params.get("language") ?? ""} onChange={(e) => update({ language: e.target.value })}>
        <option value="">All languages</option>
        {languages.map((l) => (
          <option key={l} value={l}>{l}</option>
        ))}
      </select>
      <input aria-label="Minimum price" className="field" type="number" min={0} step={50} placeholder="Min ₹" defaultValue={params.get("min") ?? ""} onBlur={(e) => update({ min: e.target.value })} onKeyDown={(e) => e.key === "Enter" && update({ min: e.currentTarget.value })} />
      <input aria-label="Maximum price" className="field" type="number" min={0} step={50} placeholder="Max ₹" defaultValue={params.get("max") ?? ""} onBlur={(e) => update({ max: e.target.value })} onKeyDown={(e) => e.key === "Enter" && update({ max: e.currentTarget.value })} />
      <select aria-label="Sort" className={sel} value={params.get("sort") ?? ""} onChange={(e) => update({ sort: e.target.value })}>
        <option value="">Curated order</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
        <option value="title">Title A–Z</option>
        <option value="newest">Newest first</option>
      </select>
      <div className="flex flex-wrap gap-2 md:col-span-6">
        {[
          ["", "All"],
          ["instock", "In stock"],
          ["preorder", "Pre-orders"],
        ].map(([v, l]) => {
          const active = (params.get("availability") ?? "") === v;
          return (
            <button type="button" key={v} onClick={() => update({ availability: v })} className={`chip transition ${active ? "border-gold bg-gold/15" : "opacity-70 hover:opacity-100"}`}>
              {l}
            </button>
          );
        })}
      </div>
    </form>
  );
}
