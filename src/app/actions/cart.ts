"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { MAX_PER_LINE, PENDING_COOKIE } from "@/lib/cart";

export type CartState = { ok?: boolean; error?: string; message?: string } | undefined;


const AddSchema = z.object({ formatId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(MAX_PER_LINE), returnTo: z.string().optional() });

export async function addToCart(_: CartState, formData: FormData): Promise<CartState> {
  const parsed = AddSchema.safeParse(Object.fromEntries(formData));
  const returnTo = typeof formData.get("returnTo") === "string" && String(formData.get("returnTo")).startsWith("/") ? String(formData.get("returnTo")) : "/books";
  if (!parsed.success) return { error: "Please choose a format and quantity." };
  const { formatId, quantity } = parsed.data;
  const user = await getCurrentUser();
  if (!user) {
    // Remember what they wanted; login/sign-up adds it to the bag and lands them on /cart.
    (await cookies()).set(PENDING_COOKIE, JSON.stringify({ formatId, quantity }), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 30 });
    redirect(`/login?next=${encodeURIComponent("/cart")}&reason=bag&from=${encodeURIComponent(returnTo)}`);
  }

  const format = await prisma.bookFormat.findUnique({ where: { id: formatId }, include: { book: { select: { title: true } } } });
  if (!format) return { error: "That edition is no longer available." };
  const existing = await prisma.cartItem.findUnique({ where: { userId_formatId: { userId: user.id, formatId } } });
  const wanted = (existing?.quantity ?? 0) + quantity;
  if (format.stock <= 0) return { error: "Sorry — this format is sold out." };
  if (wanted > format.stock) return { error: `Only ${format.stock} ${format.stock === 1 ? "copy" : "copies"} available.` };
  if (wanted > MAX_PER_LINE) return { error: `You can order up to ${MAX_PER_LINE} copies of one edition.` };

  await prisma.cartItem.upsert({
    where: { userId_formatId: { userId: user.id, formatId } },
    create: { userId: user.id, formatId, quantity },
    update: { quantity: wanted },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: `${format.book.title} added to your bag.` };
}

export async function updateCartItem(formData: FormData) {
  const user = await requireUser("/cart");
  const id = String(formData.get("id") ?? "");
  const quantity = Number(formData.get("quantity"));
  // Scope by userId so a user can never change someone else's cart line.
  const item = await prisma.cartItem.findFirst({ where: { id, userId: user.id }, include: { format: true } });
  if (!item) return;
  if (!Number.isInteger(quantity) || quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
  } else {
    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: Math.min(quantity, item.format.stock, MAX_PER_LINE) } });
  }
  revalidatePath("/", "layout");
}

export async function removeCartItem(formData: FormData) {
  const user = await requireUser("/cart");
  await prisma.cartItem.deleteMany({ where: { id: String(formData.get("id") ?? ""), userId: user.id } });
  revalidatePath("/", "layout");
}
