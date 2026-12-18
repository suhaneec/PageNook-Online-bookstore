import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatINR, formatLabel, isPreorder, formatDate, shippingFor, FREE_SHIPPING_THRESHOLD } from "@/lib/format";
import { removeCartItem, updateCartItem } from "@/app/actions/cart";
import { BookCover } from "@/components/BookCover";

export const metadata = { title: "Your bag" };

export default async function CartPage() {
  const user = await requireUser("/cart");
  const items = await prisma.cartItem.findMany({
    where: { userId: user.id },
    include: { format: { include: { book: { include: { author: { select: { name: true } } } } } } },
    orderBy: { createdAt: "asc" },
  });
  const subtotal = items.reduce((s, i) => s + i.format.price * i.quantity, 0);
  const shipping = shippingFor(subtotal);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:px-8">
      <p className="eyebrow">Your bag</p>
      <h1 className="mt-3 font-display text-5xl">{items.length ? "Ready when you are" : "Your bag is empty"}</h1>

      {items.length === 0 ? (
        <div className="panel mt-10 p-14 text-center">
          <p className="text-muted">Nothing here yet. The shelves are waiting.</p>
          <Link href="/books" className="btn btn-gold mt-6">Browse books</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
          <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {items.map((i) => {
              const b = i.format.book;
              const pre = isPreorder(b.releaseDate);
              return (
                <li key={i.id} className="flex gap-5 py-6">
                  <Link href={`/books/${b.slug}`} className="w-20 shrink-0 text-[7px]">
                    <BookCover title={b.title} author={b.author.name} coverUrl={b.coverUrl} seed={b.slug} sizes="80px" />
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between gap-4">
                      <div>
                        <Link href={`/books/${b.slug}`} className="font-display text-xl hover:text-gold-light">{b.title}</Link>
                        <p className="text-sm text-parchment/60 italic">{b.author.name}</p>
                        <p className="mt-1 text-xs tracking-[0.18em] text-muted uppercase">
                          {formatLabel(i.format.type)} · {formatINR(i.format.price)}
                          {pre && b.releaseDate && <span className="ml-2 text-gold">Pre-order · {formatDate(b.releaseDate)}</span>}
                        </p>
                      </div>
                      <p className="font-display text-xl text-gold-light">{formatINR(i.format.price * i.quantity)}</p>
                    </div>
                    <div className="mt-auto flex items-center gap-4 pt-3">
                      <form action={updateCartItem} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={i.id} />
                        <select name="quantity" defaultValue={i.quantity} className="field w-20 py-1.5" aria-label="Quantity">
                          {Array.from({ length: Math.max(1, Math.min(10, i.format.stock)) }, (_, n) => n + 1).map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                        <button className="text-xs tracking-[0.18em] text-muted uppercase hover:text-gold-light">Update</button>
                      </form>
                      <form action={removeCartItem}>
                        <input type="hidden" name="id" value={i.id} />
                        <button className="text-xs tracking-[0.18em] text-muted uppercase hover:text-danger">Remove</button>
                      </form>
                      {i.quantity > i.format.stock && <span className="text-xs text-danger">Only {i.format.stock} left</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <aside className="panel h-fit p-6 lg:sticky lg:top-28">
            <p className="font-display text-2xl">Summary</p>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{shipping ? formatINR(shipping) : "Complimentary"}</dd></div>
              {shipping > 0 && <p className="text-xs text-muted">Free shipping on orders over {formatINR(FREE_SHIPPING_THRESHOLD)}.</p>}
              <div className="hairline" />
              <div className="flex justify-between font-display text-2xl"><dt>Total</dt><dd className="text-gold-light">{formatINR(subtotal + shipping)}</dd></div>
            </dl>
            <Link href="/checkout" className="btn btn-gold mt-6 w-full">Proceed to checkout</Link>
            <p className="mt-3 text-center text-xs text-muted">Gift wrapping available at checkout · ₹49</p>
          </aside>
        </div>
      )}
    </div>
  );
}
