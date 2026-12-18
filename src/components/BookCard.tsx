"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { BookCover } from "./BookCover";
import { formatINR } from "@/lib/format";

export type BookCardData = {
  slug: string;
  title: string;
  author: string;
  coverUrl: string | null;
  language: string;
  minPrice: number | null;
  preorder: boolean;
  releaseLabel?: string;
  rating?: number | null;
  reviewCount?: number;
};

const spring = { stiffness: 180, damping: 18, mass: 0.6 };

/** Book card with 3D hover tilt and a page-flip peel that opens the cover from the spine. */
export function BookCard({ book, index = 0 }: { book: BookCardData; index?: number }) {
  const [open, setOpen] = useState(false);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateY = useSpring(useTransform(px, [0, 1], [-12, 12]), spring);
  const rotateX = useSpring(useTransform(py, [0, 1], [10, -10]), spring);
  const glare = useTransform(px, (x) => `radial-gradient(circle at ${Math.round(x * 100)}% 20%, rgba(255,240,210,.45), transparent 55%)`);

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.8, delay: Math.min(index, 8) * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="group"
    >
      <Link
        href={`/books/${book.slug}`}
        className="block outline-none focus-visible:ring-1 focus-visible:ring-gold"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - r.left) / r.width);
          py.set((e.clientY - r.top) / r.height);
        }}
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => {
          setOpen(false);
          px.set(0.5);
          py.set(0.5);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <div className="relative px-3 pt-3 pb-6" style={{ perspective: 1100 }}>
          <motion.div style={{ rotateX, rotateY, transformStyle: "preserve-3d" }} className="relative">
            {/* page block revealed when the cover lifts */}
            <div className="absolute inset-y-[1.5%] right-0 left-[1%] rounded-r-[2px] deckle-v shadow-inner" style={{ transform: "translateZ(-6px)" }}>
              <div className="absolute inset-[12%] opacity-50" style={{ backgroundImage: "repeating-linear-gradient(0deg, #8f8570 0 1px, transparent 1px 9px)" }} />
            </div>
            {[0.55, 0.3].map((f, i) => (
              <motion.div
                key={i}
                className="absolute inset-y-[1%] right-[0.5%] left-0 origin-left rounded-r-[2px] bg-[#f1e8d4]"
                style={{ transformStyle: "preserve-3d", backfaceVisibility: "hidden" }}
                animate={{ rotateY: open ? -34 * f : 0 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: open ? 0.04 * (i + 1) : 0 }}
              />
            ))}
            <motion.div
              className="relative origin-left"
              style={{ transformStyle: "preserve-3d" }}
              animate={{ rotateY: open ? -26 : 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            >
              <BookCover title={book.title} author={book.author} coverUrl={book.coverUrl} seed={book.slug} className="shadow-[0_20px_40px_-18px_rgba(0,0,0,0.9)]" />
              <motion.div
                className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                style={{ background: glare }}
                animate={{ opacity: open ? 1 : 0 }}
              />
            </motion.div>
          </motion.div>
          <motion.div
            className="absolute right-[12%] bottom-2 left-[12%] h-4 rounded-[50%] bg-black/70 blur-md"
            animate={{ scaleX: open ? 1.08 : 0.92, opacity: open ? 0.9 : 0.6 }}
            transition={{ duration: 0.6 }}
          />
          {book.preorder && (
            <span className="absolute top-5 right-5 z-10 rounded-[2px] bg-obsidian/85 px-2 py-1 text-[0.58rem] tracking-[0.22em] text-gold uppercase backdrop-blur">
              Pre-order
            </span>
          )}
        </div>
        <div className="px-3">
          <p className="text-[0.62rem] tracking-[0.24em] text-muted uppercase">{book.language}</p>
          <h3 className="mt-1 line-clamp-2 font-display text-[1.2rem] leading-snug text-ivory transition-colors group-hover:text-gold-light">{book.title}</h3>
          <p className="mt-0.5 text-sm text-parchment/70 italic">{book.author}</p>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-gold-light">{book.minPrice != null ? <>from {formatINR(book.minPrice)}</> : "—"}</span>
            {book.preorder && book.releaseLabel ? (
              <span className="text-[0.7rem] text-muted">{book.releaseLabel}</span>
            ) : book.rating ? (
              <span className="text-[0.75rem] text-muted">
                ★ <span className="text-gold-light">{book.rating.toFixed(1)}</span> ({book.reviewCount})
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
