import Image from "next/image";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string }> }) {
  const { next, reason } = await searchParams;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (await getCurrentUser()) redirect(safe);
  return (
    <div className="mx-auto grid min-h-[calc(100vh-72px)] max-w-7xl lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <Image src="/images/book-tunnel.webp" alt="" fill priority sizes="50vw" className="object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-obsidian" />
        <p className="absolute bottom-12 left-10 max-w-sm font-display text-3xl leading-snug italic text-ivory/90">“A room without books is like a body without a soul.”</p>
      </div>
      <div className="flex items-center px-5 py-16 md:px-16">
        <div className="w-full max-w-md">
          <p className="eyebrow">Sign in</p>
          <h1 className="mt-3 mb-10 font-display text-5xl">Welcome back</h1>
          {reason === "bag" && (
            <p className="mb-6 rounded-sm border border-gold/30 bg-gold/[0.06] px-4 py-3 text-sm text-gold-light">Sign in to add this book to your bag — we’ll put it there as soon as you’re in.</p>
          )}
          <AuthForm mode="login" next={safe} demo />
          <p className="mt-8 rounded-sm border border-white/5 p-4 text-xs leading-relaxed text-muted">Demo accounts — reader: <span className="text-parchment">reader@pagenook.in / Reader@123</span><br />admin: <span className="text-parchment">admin@pagenook.in / Admin@123</span></p>
        </div>
      </div>
    </div>
  );
}
