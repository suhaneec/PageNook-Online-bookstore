import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, formatINR, formatLabel } from "@/lib/format";

export const metadata = { title: "Admin · Orders" };

export default async function AdminOrders() {
  await requireAdmin();
  const orders = await prisma.order.findMany({ include: { items: true, user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <h1 className="font-display text-5xl">All orders</h1>
      <div className="mt-8 space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="panel flex flex-wrap items-start justify-between gap-4 p-5 text-sm">
            <div>
              <p className="font-display text-xl">{o.number} <span className="text-sm text-muted">· {o.user.email}</span></p>
              <p className="text-xs text-muted">{formatDate(o.createdAt)} · {o.city} {o.pincode}{o.giftWrap && " · Gift wrapped"}</p>
              <ul className="mt-2 text-parchment/70">
                {o.items.map((i) => <li key={i.id}>{i.title} · {formatLabel(i.formatType)} × {i.quantity}</li>)}
              </ul>
              {o.giftMessage && <p className="mt-2 text-parchment/60 italic [overflow-wrap:anywhere]">Card: “{o.giftMessage}”</p>}
            </div>
            <p className="font-display text-2xl text-gold-light">{formatINR(o.total)}</p>
          </div>
        ))}
      </div>
    </>
  );
}
