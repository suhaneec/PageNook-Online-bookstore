import { randomInt } from "node:crypto";
import { prisma } from "./db";
import { GIFT_WRAP_FEE, shippingFor } from "./format";

export class CheckoutError extends Error {}

export type ShippingInput = {
  shipName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  giftWrap: boolean;
  giftMessage?: string;
  cardLast4: string;
};

/**
 * Places an order atomically from the user's DB cart:
 * - rejects an empty cart
 * - decrements each format's stock only if enough stock remains (no overselling)
 * - snapshots titles/prices; prices come from the DB, never the client
 * - clears the cart
 */
export async function placeOrder(userId: string, input: ShippingInput) {
  return prisma.$transaction(async (tx) => {
    const cart = await tx.cartItem.findMany({
      where: { userId },
      include: { format: { include: { book: { select: { id: true, title: true, releaseDate: true } } } } },
    });
    if (cart.length === 0) throw new CheckoutError("Your bag is empty.");

    for (const item of cart) {
      const res = await tx.bookFormat.updateMany({
        where: { id: item.formatId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (res.count !== 1) {
        throw new CheckoutError(`Sorry — “${item.format.book.title}” (${item.format.type.toLowerCase()}) no longer has ${item.quantity} in stock.`);
      }
    }

    const subtotal = cart.reduce((s, i) => s + i.format.price * i.quantity, 0);
    const giftWrapFee = input.giftWrap ? GIFT_WRAP_FEE : 0;
    const shipping = shippingFor(subtotal);
    const order = await tx.order.create({
      data: {
        number: `PN-${Date.now().toString().slice(-6)}${randomInt(10, 99)}`,
        userId,
        subtotal,
        giftWrap: input.giftWrap,
        giftWrapFee,
        giftMessage: input.giftWrap && input.giftMessage ? input.giftMessage : null,
        shipping,
        total: subtotal + giftWrapFee + shipping,
        shipName: input.shipName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 || null,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        paymentLast4: input.cardLast4,
        items: {
          create: cart.map((i) => ({
            bookId: i.format.book.id,
            formatId: i.formatId,
            title: i.format.book.title,
            formatType: i.format.type,
            unitPrice: i.format.price,
            quantity: i.quantity,
            releaseDate: i.format.book.releaseDate,
          })),
        },
      },
    });
    await tx.cartItem.deleteMany({ where: { userId } });
    return order;
  });
}

/** Ownership-scoped lookup: returns null for orders that belong to someone else. */
export function getOwnOrder(userId: string, orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { items: { include: { book: { select: { slug: true, coverUrl: true, author: { select: { name: true } } } } } } },
  });
}
