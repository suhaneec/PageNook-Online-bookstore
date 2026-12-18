"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { CheckoutError, placeOrder } from "@/lib/orders";
import { GIFT_MESSAGE_MAX } from "@/lib/format";

export type CheckoutState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | undefined;

const Schema = z
  .object({
    shipName: z.string().trim().min(2, "Enter the recipient's name").max(80),
    phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    line1: z.string().trim().min(4, "Enter the street address").max(120),
    line2: z.string().trim().max(120).optional(),
    city: z.string().trim().min(2, "Enter the city").max(60),
    state: z.string().trim().min(2, "Enter the state").max(60),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode"),
    giftWrap: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
    giftMessage: z.string().trim().max(GIFT_MESSAGE_MAX, `Gift message must be ${GIFT_MESSAGE_MAX} characters or fewer`).optional(),
    cardNumber: z.string().transform((s) => s.replace(/\s+/g, "")).pipe(z.string().regex(/^\d{16}$/, "Enter a 16-digit card number (any digits — payment is simulated)")),
    cardExpiry: z.string().trim().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiry as MM/YY"),
    cardCvc: z.string().trim().regex(/^\d{3}$/, "3-digit CVC"),
  });

export async function checkout(_: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const user = await requireUser("/checkout");
  const raw = Object.fromEntries(formData) as Record<string, string>;
  // Echo back non-sensitive fields so the form keeps them after React resets it (never the card fields).
  const values = Object.fromEntries(["shipName", "phone", "line1", "line2", "city", "state", "pincode", "giftMessage"].map((k) => [k, String(raw[k] ?? "")]));
  const parsed = Schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Please check the highlighted fields.", fieldErrors, values };
  }
  const d = parsed.data;
  let orderId: string;
  try {
    const order = await placeOrder(user.id, {
      shipName: d.shipName,
      phone: d.phone,
      line1: d.line1,
      line2: d.line2,
      city: d.city,
      state: d.state,
      pincode: d.pincode,
      giftWrap: d.giftWrap,
      giftMessage: d.giftMessage,
      cardLast4: d.cardNumber.slice(-4), // never store the full (fake) card number
    });
    orderId = order.id;
  } catch (e) {
    if (e instanceof CheckoutError) return { error: e.message, values };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/orders/${orderId}?placed=1`);
}
