import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatINR, formatLabel, shippingFor } from "@/lib/format";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const items = await prisma.cartItem.findMany({
    where: { userId: user.id },
    include: { format: { include: { book: { select: { title: true } } } } },
  });

  if (items.length === 0) {
    // Empty-cart checkout is blocked here AND in the server action / transaction.
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-3 font-display text-5xl">Your bag is empty</h1>
        <p className="mt-4 text-muted">Add a book to your bag before checking out.</p>
        <Link href="/books" className="btn btn-gold mt-8">Browse books</Link>
      </div>
    );
  }

  const subtotal = items.reduce((s, i) => s + i.format.price * i.quantity, 0);
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:px-8">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-3 font-display text-5xl">Where shall we send them?</h1>
      <CheckoutForm
        defaultName={user.name}
        subtotal={subtotal}
        shipping={shippingFor(subtotal)}
        lines={items.map((i) => ({ id: i.id, title: i.format.book.title, format: formatLabel(i.format.type), qty: i.quantity, total: formatINR(i.format.price * i.quantity) }))}
      />
    </div>
  );
}
