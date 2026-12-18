import "server-only";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "./db";

export const MAX_PER_LINE = 10;
export const PENDING_COOKIE = "pn_pending_add";

/** Not a server action (lives outside "use server"). Called right after login/sign-up: adds the item a logged-out visitor tried to add. Returns true if added. */
export async function consumePendingAdd(userId: string): Promise<boolean> {
  const store = await cookies();
  const raw = store.get(PENDING_COOKIE)?.value;
  if (!raw) return false;
  store.delete(PENDING_COOKIE);
  const parsed = z.object({ formatId: z.string().min(1), quantity: z.number().int().min(1).max(MAX_PER_LINE) }).safeParse((() => { try { return JSON.parse(raw); } catch { return null; } })());
  if (!parsed.success) return false;
  const format = await prisma.bookFormat.findUnique({ where: { id: parsed.data.formatId } });
  if (!format || format.stock <= 0) return false;
  const existing = await prisma.cartItem.findUnique({ where: { userId_formatId: { userId, formatId: format.id } } });
  const quantity = Math.min((existing?.quantity ?? 0) + parsed.data.quantity, format.stock, MAX_PER_LINE);
  await prisma.cartItem.upsert({
    where: { userId_formatId: { userId, formatId: format.id } },
    create: { userId, formatId: format.id, quantity },
    update: { quantity },
  });
  revalidatePath("/", "layout");
  return true;
}
