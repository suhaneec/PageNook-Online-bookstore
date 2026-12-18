import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getOwnOrder } from "@/lib/orders";
import { formatDate, formatINR, formatLabel } from "@/lib/format";
import { BookCover } from "@/components/BookCover";
import { OrderItemStatus } from "@/components/OrderItemStatus";
import { Reveal } from "@/components/Reveal";

export const metadata = { title: "Order" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const { id } = await params;
  const { placed } = await searchParams;
  const user = await requireUser(`/orders/${id}`);
  // Ownership enforced in the query: someone else's order id behaves exactly like a missing one (404).
  const order = await getOwnOrder(user.id, id);
  if (!order) notFound();
  const now = new Date();

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 md:px-8">
      {placed && (
        <Reveal className="panel relative mb-10 overflow-hidden p-8 text-center">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent" />
          <p className="eyebrow">Thank you</p>
          <p className="mt-3 font-display text-4xl">Your order is confirmed.</p>
          <p className="mt-2 text-muted">A confirmation has been noted against order {order.number}. (Payment simulated.)</p>
        </Reveal>
      )}
      <Link href="/orders" className="text-xs tracking-[0.2em] text-muted uppercase hover:text-gold-light">← All orders</Link>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-5xl">Order {order.number}</h1>
        <p className="text-sm text-muted">Placed {formatDate(order.createdAt)}</p>
      </div>

      <ul className="mt-10 divide-y divide-white/[0.06] border-y border-white/[0.06]">
        {order.items.map((i) => (
          <li key={i.id} className="flex gap-5 py-5">
            <Link href={`/books/${i.book.slug}`} className="w-16 shrink-0 text-[6px]">
              <BookCover title={i.title} author={i.book.author.name} coverUrl={i.book.coverUrl} seed={i.book.slug} sizes="64px" />
            </Link>
            <div className="flex flex-1 flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-xl">{i.title}</p>
                <p className="text-sm text-muted">{formatLabel(i.formatType)} · {formatINR(i.unitPrice)} × {i.quantity}</p>
                <div className="mt-2"><OrderItemStatus releaseDate={i.releaseDate} orderedAt={order.createdAt} now={now} /></div>
              </div>
              <p className="font-display text-xl text-gold-light">{formatINR(i.unitPrice * i.quantity)}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="panel p-6 text-sm">
          <p className="label">Ship to</p>
          <p className="text-ivory">{order.shipName}</p>
          <p className="text-parchment/70">{order.line1}{order.line2 && `, ${order.line2}`}</p>
          <p className="text-parchment/70">{order.city}, {order.state} {order.pincode}</p>
          <p className="text-parchment/70">+91 {order.phone}</p>
          <p className="label mt-5">Payment</p>
          <p className="text-parchment/70">Card ending {order.paymentLast4} (simulated)</p>
        </div>
        <div className="panel p-6 text-sm">
          <dl className="space-y-2">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{order.shipping ? formatINR(order.shipping) : "Complimentary"}</dd></div>
            {order.giftWrap && <div className="flex justify-between"><dt className="text-muted">Gift wrap</dt><dd>{formatINR(order.giftWrapFee)}</dd></div>}
            <div className="hairline my-2" />
            <div className="flex justify-between font-display text-2xl"><dt>Total</dt><dd className="text-gold-light">{formatINR(order.total)}</dd></div>
          </dl>
          {order.giftWrap && (
            <div className="mt-5 rounded-sm border border-gold/25 bg-gold/[0.05] p-4">
              <p className="label text-gold">Gift wrapped · card message</p>
              <p className="font-display text-xl text-parchment italic [overflow-wrap:anywhere]">{order.giftMessage ? `“${order.giftMessage}”` : "No message"}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
