"use client";

import { useActionState, useState } from "react";
import { saveBook, type AdminState } from "@/app/actions/admin";
import { LANGUAGES } from "@/lib/format";

type Opt = { id: string; name: string };
export type BookFormValues = {
  id?: string;
  title?: string;
  authorId?: string;
  genreId?: string;
  language?: string;
  blurb?: string;
  coverUrl?: string | null;
  pages?: number | null;
  year?: number | null;
  releaseDate?: string;
  featured?: boolean;
  pb?: { price: number; stock: number } | null;
  hc?: { price: number; stock: number } | null;
};

export function BookForm({ authors, genres, initial = {} }: { authors: Opt[]; genres: Opt[]; initial?: BookFormValues }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveBook, undefined);
  const [pb, setPb] = useState(initial.id ? !!initial.pb : true);
  const [hc, setHc] = useState(initial.id ? !!initial.hc : true);

  return (
    <form action={action} className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="panel space-y-5 p-6 md:p-8">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" name="title" required defaultValue={initial.title} className="field" />
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="authorId">Author</label>
            <select id="authorId" name="authorId" required defaultValue={initial.authorId ?? ""} className="field">
              <option value="" disabled>Choose…</option>
              {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="genreId">Genre</label>
            <select id="genreId" name="genreId" required defaultValue={initial.genreId ?? ""} className="field">
              <option value="" disabled>Choose…</option>
              {genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="language">Language</label>
            <select id="language" name="language" defaultValue={initial.language ?? "English"} className="field">
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="coverUrl">Cover image URL</label>
            <input id="coverUrl" name="coverUrl" defaultValue={initial.coverUrl ?? ""} placeholder="https://… (blank = typographic cover)" className="field" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="blurb">Short blurb</label>
          <textarea id="blurb" name="blurb" required rows={4} maxLength={600} defaultValue={initial.blurb} className="field resize-none" />
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <label className="label" htmlFor="pages">Pages</label>
            <input id="pages" name="pages" type="number" min={1} defaultValue={initial.pages ?? ""} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="year">Year</label>
            <input id="year" name="year" type="number" min={1000} max={2100} defaultValue={initial.year ?? ""} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="releaseDate">Release date</label>
            <input id="releaseDate" name="releaseDate" type="date" defaultValue={initial.releaseDate ?? ""} className="field [color-scheme:dark]" />
          </div>
        </div>
        <p className="text-xs text-muted">Set a future release date to sell the book as a pre-order.</p>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="featured" defaultChecked={initial.featured} className="h-4 w-4 accent-[#c9a45c]" /> Feature on the home page
        </label>
      </div>

      <div className="space-y-6">
        {([
          ["pb", "Paperback", pb, setPb, initial.pb],
          ["hc", "Hardcover", hc, setHc, initial.hc],
        ] as const).map(([key, label, on, set, init]) => (
          <div key={key} className={`panel p-6 transition-opacity ${on ? "" : "opacity-50"}`}>
            <label className="flex items-center gap-3">
              <input type="checkbox" name={`${key}Enabled`} checked={on} onChange={(e) => set(e.target.checked)} className="h-4 w-4 accent-[#c9a45c]" />
              <span className="font-display text-2xl">{label}</span>
            </label>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor={`${key}Price`}>Price (₹)</label>
                <input id={`${key}Price`} name={`${key}Price`} type="number" min={1} disabled={!on} required={on} defaultValue={init?.price ?? ""} className="field" />
              </div>
              <div>
                <label className="label" htmlFor={`${key}Stock`}>Stock</label>
                <input id={`${key}Stock`} name={`${key}Stock`} type="number" min={0} disabled={!on} required={on} defaultValue={init?.stock ?? ""} className="field" />
              </div>
            </div>
          </div>
        ))}
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        <button className="btn btn-gold w-full" disabled={pending}>{pending ? "Saving…" : initial.id ? "Save changes" : "Add book"}</button>
      </div>
    </form>
  );
}
