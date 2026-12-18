import Image from "next/image";
import clsx from "clsx";

const CLOTHS = [
  { bg: "#3a1717", ink: "#e8d5a8" }, // oxblood
  { bg: "#14261f", ink: "#e8d5a8" }, // forest
  { bg: "#141c2e", ink: "#e8d5a8" }, // midnight navy
  { bg: "#2a1a2e", ink: "#e8d5a8" }, // aubergine
  { bg: "#1d1b18", ink: "#d9b877" }, // ink black
  { bg: "#3b2a17", ink: "#f0dfb6" }, // tobacco
];

export function clothFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CLOTHS[h % CLOTHS.length];
}

type Props = {
  title: string;
  author: string;
  coverUrl: string | null;
  seed: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
};

/** A real cover photo when we have one; otherwise a linen cloth cover with gold-foil type. */
export function BookCover({ title, author, coverUrl, seed, className, sizes = "(max-width: 768px) 45vw, 240px", priority }: Props) {
  return (
    <div className={clsx("relative aspect-[2/3] w-full overflow-hidden rounded-[2px] bg-graphite", className)}>
      {coverUrl ? (
        <Image src={coverUrl} alt={`Cover of ${title}`} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <TypographicCover title={title} author={author} seed={seed} />
      )}
      {/* spine hinge + sheen, like a real hardback under studio light */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[7%] bg-gradient-to-r from-black/45 via-white/10 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/25 via-transparent to-white/10" />
    </div>
  );
}

export function TypographicCover({ title, author, seed }: { title: string; author: string; seed: string }) {
  const cloth = clothFor(seed);
  const [main, native] = splitTitle(title);
  return (
    <div className="linen absolute inset-0 flex flex-col items-center justify-between px-[10%] py-[12%] text-center" style={{ backgroundColor: cloth.bg, color: cloth.ink }}>
      <div className="absolute inset-[5%] border" style={{ borderColor: `${cloth.ink}55` }} />
      <div className="absolute inset-[6.5%] border" style={{ borderColor: `${cloth.ink}22` }} />
      <span className="relative text-[0.55em] tracking-[0.3em] uppercase opacity-80">PageNook</span>
      <div className="relative">
        <div className="mx-auto mb-[0.6em] h-px w-8" style={{ background: cloth.ink }} />
        <h3 className="font-display text-[1.25em] leading-tight font-semibold" style={{ textShadow: "0 1px 0 rgba(0,0,0,.4)" }}>
          {main}
        </h3>
        {native && <p className="mt-[0.4em] text-[0.85em] opacity-90">{native}</p>}
        <div className="mx-auto mt-[0.6em] h-px w-8" style={{ background: cloth.ink }} />
      </div>
      <span className="relative font-display text-[0.75em] tracking-[0.12em] italic opacity-90">{author}</span>
    </div>
  );
}

/** "Godaan (गोदान)" -> ["Godaan", "गोदान"] */
export function splitTitle(title: string): [string, string | null] {
  const m = title.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  return m ? [m[1], m[2]] : [title, null];
}
