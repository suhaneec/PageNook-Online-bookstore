import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logout } from "@/app/actions/auth";
import { HeaderNav } from "./HeaderNav";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const cartCount = user ? ((await prisma.cartItem.aggregate({ where: { userId: user.id }, _sum: { quantity: true } }))._sum.quantity ?? 0) : 0;

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.05] bg-obsidian/75 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-5 md:px-8">
        <Link href="/" className="group flex items-baseline gap-2" aria-label="PageNook home">
          <span className="font-display text-[1.7rem] leading-none font-semibold tracking-wide">
            <span className="gold-text">Page</span>
            <span className="text-ivory">Nook</span>
          </span>
          <span className="hidden text-[0.55rem] tracking-[0.35em] text-muted uppercase lg:inline">Est. 2026 · Booksellers</span>
        </Link>

        <HeaderNav isAdmin={user?.role === "ADMIN"} />

        <div className="flex items-center gap-1 md:gap-3">
          <Link href="/books" className="btn-quiet btn hidden md:inline-flex" aria-label="Search books">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </Link>
          <Link href="/cart" className="btn btn-quiet relative" aria-label={`Cart, ${cartCount} items`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 7h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" /><path d="M9 7V6a3 3 0 0 1 6 0v1" /></svg>
            {cartCount > 0 && (
              <span className="absolute top-1 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[0.6rem] font-bold text-obsidian">{cartCount}</span>
            )}
          </Link>
          {user ? (
            <div className="group relative">
              <button className="btn btn-quiet normal-case tracking-normal">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gold/40 font-display text-base text-gold-light">{user.name[0]?.toUpperCase()}</span>
              </button>
              <div className="invisible absolute right-0 mt-1 w-56 translate-y-2 opacity-0 transition-all duration-300 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <div className="panel p-2 shadow-2xl">
                  <p className="px-3 pt-2 pb-3 text-xs text-muted">
                    Signed in as <span className="block truncate text-ivory">{user.email}</span>
                  </p>
                  <div className="hairline mb-1" />
                  <Link href="/orders" className="block px-3 py-2 text-sm hover:text-gold-light">Order history</Link>
                  {user.role === "ADMIN" && <Link href="/admin" className="block px-3 py-2 text-sm text-gold hover:text-gold-light">Admin atelier</Link>}
                  <form action={logout}>
                    <button className="w-full px-3 py-2 text-left text-sm text-muted hover:text-ivory">Sign out</button>
                  </form>
                </div>
              </div>
            </div>
          ) : (
            <Link href="/login" className="btn btn-ghost px-4 py-2">Sign in</Link>
          )}
        </div>
      </div>
      <nav className="flex justify-center gap-6 border-t border-white/[0.04] py-2.5 text-[0.62rem] tracking-[0.24em] text-parchment/70 uppercase md:hidden">
        <Link href="/books">Books</Link>
        <Link href="/authors">Authors</Link>
        <Link href="/books?availability=preorder">Pre-orders</Link>
        {user && <Link href="/orders">Orders</Link>}
        {user?.role === "ADMIN" && <Link href="/admin" className="text-gold">Admin</Link>}
      </nav>
    </header>
  );
}
