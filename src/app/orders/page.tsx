import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, formatINR, formatLabel } from "@/lib/format";
import { OrderItemStatus } from "@/components/OrderItemStatus";

export const metadata = { title: "Order history" };

export default async function OrdersPage() {
  const user = await requireUser("/orders");
  const orders = await prisma.order.findMany({ where: { userId: user.id }, include: { items: true }, orderBy: { createdAt: "desc" } });
  const now = new Date();

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 md:px-8">
      <p className="eyebrow">Your account</p>
      <h1 className="mt-3 font-display text-5xl">Order history</h1>
      {orders.length === 0 ? (
        <div className="panel mt-10 p-14 text-center">
          <p className="text-muted">You haven’t placed an order yet.</p>
          <Link href="/books" className="btn btn-gold mt-6">Start browsing</Link>
        </div>
      ) : (
        <div className="mt-10 space-y-5">
          {orders.map((o) => (
            <Link key={o.id} href={`/orders/${o.id}`} className="panel block p-6 transition-colors duration-500 hover:border-gold/30">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="font-display text-2xl">Order {o.number}</p>
                  <p className="text-sm text-muted">{formatDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} items{o.giftWrap && " · 🎁 Gift wrapped"}</p>
                </div>
                <p className="font-display text-2xl text-gold-light">{formatINR(o.total)}</p>
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {o.items.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-parchment/80">{i.title} <span className="text-muted">· {formatLabel(i.formatType)} × {i.quantity}</span></span>
                    <OrderItemStatus releaseDate={i.releaseDate} orderedAt={o.createdAt} now={now} />
                  </li>
                ))}
              </ul>
              {o.giftMessage && <p className="mt-4 font-display text-lg text-parchment/70 italic [overflow-wrap:anywhere]">“{o.giftMessage}”</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
