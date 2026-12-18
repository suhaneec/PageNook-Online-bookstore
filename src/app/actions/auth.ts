"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { consumePendingAdd } from "@/lib/cart";

export type AuthState = { error?: string; fields?: Record<string, string> } | undefined;

/** Only allow same-site relative redirects (prevents open redirects via ?next=). */
function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

const SignupSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(60),
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().trim().min(8, "Password must be at least 8 characters.").max(100),
});

export async function signup(_: AuthState, formData: FormData): Promise<AuthState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = SignupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: { name: raw.name, email: raw.email } };
  const { name, email, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "An account with this email already exists.", fields: { name, email } };
  }
  // Role is never taken from the form: every sign-up is a USER.
  const user = await prisma.user.create({ data: { name, email, passwordHash: await hashPassword(password), role: "USER" } });
  await createSession(user.id);
  await consumePendingAdd(user.id);
  redirect(safeNext(raw.next));
}

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  // Ignore accidental surrounding whitespace (copy-paste); sign-up trims the same way.
  const password = String(formData.get("password") ?? "").trim();
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Incorrect email or password.", fields: { email } };
  }
  await createSession(user.id);
  await consumePendingAdd(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
