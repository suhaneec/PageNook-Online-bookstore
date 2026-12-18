"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

export function HeaderNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const links = [
    { href: "/books", label: "Books" },
    { href: "/authors", label: "Authors" },
    { href: "/books?availability=preorder", label: "Pre-orders" },
    ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  return (
    <nav className="hidden items-center gap-8 md:flex">
      {links.map((l) => {
        const base = l.href.split("?")[0];
        const active = l.href.includes("?") ? false : path === base || path.startsWith(base + "/");
        return (
          <Link key={l.href} href={l.href} className={`relative py-2 text-[0.7rem] tracking-[0.26em] uppercase transition-colors ${active ? "text-gold-light" : "text-parchment/70 hover:text-ivory"}`}>
            {l.label}
            {active && <motion.span layoutId="nav-underline" className="absolute right-0 -bottom-0.5 left-0 h-px bg-gold" />}
          </Link>
        );
      })}
    </nav>
  );
}
