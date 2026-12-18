"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationFrame, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { TypographicCover, clothFor, splitTitle } from "./BookCover";
import { formatINR } from "@/lib/format";

export type ShowcaseBook = {
  slug: string;
  title: string;
  author: string;
  coverUrl: string | null;
  blurb: string;
  genre: string;
  language: string;
  minPrice: number | null;
};

const W = 250; // cover width
const H = 375; // cover height
const T = 46; // thickness

/** Interactive 360° book: drag to turn (with inertia), auto-rotates when idle. */
export function Book3DShowcase({ books }: { books: ShowcaseBook[] }) {
  const [active, setActive] = useState(0);
  const book = books[active];
  const reduce = useReducedMotion();

  const rotY = useMotionValue(-28);
  const rotX = useMotionValue(-6);
  const smoothY = useSpring(rotY, { stiffness: 120, damping: 22 });
  const smoothX = useSpring(rotX, { stiffness: 120, damping: 22 });
  const shadowScale = useTransform(smoothY, (v) => 0.75 + 0.25 * Math.abs(Math.cos((v * Math.PI) / 180)));

  const drag = useRef<{ x: number; y: number; vx: number; t: number } | null>(null);
  const velocity = useRef(0);
  const idleSince = useRef(0);

  useAnimationFrame((time, delta) => {
    if (drag.current) return;
    if (Math.abs(velocity.current) > 0.01) {
      rotY.set(rotY.get() + velocity.current * delta);
      velocity.current *= 0.94;
      idleSince.current = time;
      return;
    }
    if (!reduce && time - idleSince.current > 1600) rotY.set(rotY.get() + delta * 0.018);
  });

  const cloth = clothFor(book.slug);
  const [main] = splitTitle(book.title);

  return (
    <div className="relative flex flex-col items-center">
      {/* spotlight */}
      <div className="pointer-events-none absolute -top-16 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(232,213,168,0.18),transparent_65%)]" />

      <div
        className="relative cursor-grab touch-none select-none active:cursor-grabbing"
        style={{ perspective: 1400, width: W + 120, height: H + 90 }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, vx: 0, t: performance.now() };
          velocity.current = 0;
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const now = performance.now();
          const dx = e.clientX - d.x;
          rotY.set(rotY.get() + dx * 0.5);
          rotX.set(Math.max(-22, Math.min(22, rotX.get() - (e.clientY - d.y) * 0.25)));
          d.vx = (dx * 0.5) / Math.max(1, now - d.t);
          d.x = e.clientX;
          d.y = e.clientY;
          d.t = now;
        }}
        onPointerUp={() => {
          velocity.current = drag.current?.vx ?? 0;
          drag.current = null;
          idleSince.current = performance.now();
          rotX.set(-6);
        }}
        onPointerCancel={() => (drag.current = null)}
        role="img"
        aria-label={`3D view of ${book.title}. Drag to rotate.`}
      >
        <motion.div
          className="absolute"
          style={{
            width: W,
            height: H,
            left: 60,
            top: 20,
            transformStyle: "preserve-3d",
            rotateY: smoothY,
            rotateX: smoothX,
          }}
        >
          {/* Front cover */}
          <Face style={{ width: W, height: H, transform: `translateZ(${T / 2}px)` }}>
            <div className="absolute inset-0 overflow-hidden rounded-r-[3px]">
              <AnimatePresence mode="wait">
                <motion.div key={book.slug} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                  {book.coverUrl ? (
                    <Image src={book.coverUrl} alt="" fill sizes="260px" className="object-cover" priority />
                  ) : (
                    <div className="absolute inset-0 text-[22px]">
                      <TypographicCover title={book.title} author={book.author} seed={book.slug} />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
              <div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/50 via-white/10 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-black/30" />
            </div>
          </Face>

          {/* Back cover: linen cloth with blurb */}
          <Face
            className="linen flex flex-col justify-center rounded-l-[3px] px-8 text-center"
            style={{ width: W, height: H, transform: `rotateY(180deg) translateZ(${T / 2}px)`, backgroundColor: cloth.bg, color: cloth.ink }}
          >
            <p className="font-display text-sm leading-relaxed italic opacity-90">“{book.blurb}”</p>
            <div className="mx-auto my-5 h-px w-10" style={{ background: cloth.ink }} />
            <p className="text-[0.55rem] tracking-[0.3em] uppercase opacity-70">PageNook · {book.language}</p>
          </Face>

          {/* Spine */}
          <Face
            className="linen flex items-center justify-center"
            style={{ width: T, height: H, left: (W - T) / 2, transform: `rotateY(-90deg) translateZ(${W / 2}px)`, backgroundColor: cloth.bg, color: cloth.ink }}
          >
            <div className="absolute inset-x-0 top-6 h-px" style={{ background: cloth.ink, opacity: 0.6 }} />
            <div className="absolute inset-x-0 top-8 h-px" style={{ background: cloth.ink, opacity: 0.4 }} />
            <span className="font-display text-[13px] font-semibold tracking-[0.18em] whitespace-nowrap uppercase" style={{ writingMode: "vertical-rl" }}>
              {main.length > 30 ? main.slice(0, 28) + "…" : main}
            </span>
            <div className="absolute inset-x-0 bottom-8 h-px" style={{ background: cloth.ink, opacity: 0.4 }} />
            <div className="absolute inset-x-0 bottom-6 h-px" style={{ background: cloth.ink, opacity: 0.6 }} />
          </Face>

          {/* Fore-edge (deckle pages) */}
          <Face className="deckle" style={{ width: T - 4, height: H - 8, top: 4, left: (W - T) / 2 + 2, transform: `rotateY(90deg) translateZ(${W / 2 - 3}px)` }} />
          {/* Top & bottom page edges */}
          <Face className="deckle-v" style={{ width: W - 6, height: T - 4, left: 0, top: (H - T) / 2 + 2, transform: `rotateX(90deg) translateZ(${H / 2 - 4}px)` }} />
          <Face className="deckle-v" style={{ width: W - 6, height: T - 4, left: 0, top: (H - T) / 2 + 2, transform: `rotateX(-90deg) translateZ(${H / 2 - 4}px)` }} />
        </motion.div>

        {/* floor shadow */}
        <motion.div className="absolute bottom-2 left-1/2 h-6 w-[280px] -translate-x-1/2 rounded-[50%] bg-black/80 blur-xl" style={{ scaleX: shadowScale }} />
      </div>

      <p className="mt-1 text-[0.62rem] tracking-[0.3em] text-muted uppercase">Drag to turn · 360°</p>

      <div className="mt-6 flex items-center gap-3">
        {books.map((b, i) => (
          <button
            key={b.slug}
            onClick={() => setActive(i)}
            aria-label={`Show ${b.title}`}
            className={`relative h-14 w-10 overflow-hidden rounded-[2px] border transition-all duration-500 ${i === active ? "scale-110 border-gold" : "border-white/10 opacity-50 hover:opacity-90"}`}
          >
            {b.coverUrl ? (
              <Image src={b.coverUrl} alt="" fill sizes="40px" className="object-cover" />
            ) : (
              <div className="linen absolute inset-0" style={{ backgroundColor: clothFor(b.slug).bg }} />
            )}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={book.slug}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45 }}
          className="mt-5 text-center"
        >
          <Link href={`/books/${book.slug}`} className="font-display text-2xl text-ivory hover:text-gold-light">
            {book.title}
          </Link>
          <p className="mt-1 text-sm text-parchment/70 italic">
            {book.author} · {book.genre}
            {book.minPrice != null && <span className="text-gold-light not-italic"> · from {formatINR(book.minPrice)}</span>}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Face({ className = "", style, children }: { className?: string; style: React.CSSProperties; children?: React.ReactNode }) {
  return (
    <div className={`absolute top-0 left-0 ${className}`} style={{ backfaceVisibility: "hidden", ...style }}>
      {children}
    </div>
  );
}
