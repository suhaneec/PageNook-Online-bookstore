"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addToCart, type CartState } from "@/app/actions/cart";
import { formatINR, formatLabel } from "@/lib/format";

type Fmt = { id: string; type: string; price: number; stock: number };

export function FormatSwitcher({ formats, preorder, releaseLabel, returnTo }: { formats: Fmt[]; preorder: boolean; releaseLabel?: string; returnTo: string }) {
  const firstAvailable = formats.find((f) => f.stock > 0) ?? formats[0];
  const [selectedId, setSelectedId] = useState(firstAvailable?.id);
  const [qty, setQty] = useState(1);
  const [state, action, pending] = useActionState<CartState, FormData>(addToCart, undefined);
  const selected = formats.find((f) => f.id === selectedId) ?? formats[0];

  if (!selected) return <p className="text-muted">This title is currently unavailable.</p>;
  const soldOut = selected.stock <= 0;
  const maxQty = Math.max(1, Math.min(10, selected.stock));

  return (
    <div className="mt-8">
      <p className="label">Format</p>
      <div role="radiogroup" aria-label="Choose a format" className="relative grid grid-cols-2 gap-0 rounded-sm border border-white/10 p-1">
        {formats.map((f) => {
          const active = f.id === selected.id;
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-format={f.type}
              onClick={() => {
                setSelectedId(f.id);
                setQty(1);
              }}
              className="relative z-10 flex flex-col items-start rounded-[2px] px-4 py-3 text-left"
            >
              {active && <motion.span layoutId="fmt-pill" className="absolute inset-0 -z-10 rounded-[2px] border border-gold/60 bg-gold/10" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span className={`text-[0.68rem] tracking-[0.24em] uppercase ${active ? "text-gold-light" : "text-muted"}`}>{formatLabel(f.type)}</span>
              <span className={`mt-1 font-display text-xl ${active ? "text-ivory" : "text-parchment/60"}`}>{formatINR(f.price)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-7 flex items-end justify-between">
        <div>
          <p className="label mb-1">Price</p>
          <AnimatePresence mode="wait">
            <motion.p
              key={selected.id}
              data-testid="price"
              initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
              transition={{ duration: 0.35 }}
              className="font-display text-5xl text-gold-light"
            >
              {formatINR(selected.price)}
            </motion.p>
          </AnimatePresence>
        </div>
        <AnimatePresence mode="wait">
          <motion.p key={selected.id + selected.stock} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="stock" className="text-right text-sm">
            {soldOut ? (
              <span className="text-danger">Sold out in {formatLabel(selected.type).toLowerCase()}</span>
            ) : selected.stock <= 5 ? (
              <span className="text-gold">Only {selected.stock} left in {formatLabel(selected.type).toLowerCase()}</span>
            ) : (
              <span className="text-success">{selected.stock} in stock · {formatLabel(selected.type).toLowerCase()}</span>
            )}
          </motion.p>
        </AnimatePresence>
      </div>

      {preorder && (
        <p className="mt-4 rounded-sm border border-gold/25 bg-gold/[0.06] px-4 py-3 text-sm text-gold-light">
          Pre-order · {releaseLabel}. You’ll be charged now and your copy ships on release day.
        </p>
      )}

      <form action={action} className="mt-6 flex gap-3">
        <input type="hidden" name="formatId" value={selected.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <label className="sr-only" htmlFor="qty">Quantity</label>
        <select id="qty" name="quantity" value={qty} onChange={(e) => setQty(Number(e.target.value))} disabled={soldOut} className="field w-24">
          {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <button className="btn btn-gold flex-1" disabled={soldOut || pending}>
          {pending ? "Adding…" : soldOut ? "Sold out" : preorder ? "Pre-order now" : "Add to bag"}
        </button>
      </form>
      <AnimatePresence>
        {state?.ok && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-sm text-success">
            {state.message} <Link href="/cart" className="link-underline text-gold-light">View bag →</Link>
          </motion.p>
        )}
        {state?.error && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 text-sm text-danger">{state.error}</motion.p>}
      </AnimatePresence>
    </div>
  );
}
