/**
 * PageNook verification script — run against a running server:
 *   npm run build && npm start   (or npm run dev)
 *   BASE_URL=http://localhost:3000 npm run verify
 *
 * Checks RBAC / URL access, order ownership, empty-cart blocking, stock decrement,
 * oversell protection and author search. Leaves the database as it found it.
 */
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");

import { prisma } from "../src/lib/db";
import { signSession, SESSION_COOKIE } from "../src/lib/session";
import { CheckoutError, placeOrder } from "../src/lib/orders";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const results: { name: string; pass: boolean; detail: string }[] = [];
const check = (name: string, pass: boolean, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

async function cookieFor(email: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, cookie: `${SESSION_COOKIE}=${await signSession(u.id)}` };
}
const get = (path: string, cookie?: string) => fetch(BASE + path, { redirect: "manual", headers: cookie ? { cookie } : {} });

const SHIP = { shipName: "Verify Bot", phone: "9876543210", line1: "1 Test Street", city: "Chennai", state: "Tamil Nadu", pincode: "600001", giftWrap: true, giftMessage: "Happy reading!", cardLast4: "4242" };

async function main() {
  const reader = await cookieFor("reader@pagenook.in");
  const meera = await cookieFor("meera@pagenook.in");
  const admin = await cookieFor("admin@pagenook.in");
  const meeraOrder = await prisma.order.findFirstOrThrow({ where: { userId: meera.id } });

  // 1. Private pages need login
  for (const p of ["/cart", "/checkout", "/orders", `/orders/${meeraOrder.id}`, "/admin", "/admin/books/new"]) {
    const r = await get(p);
    check(`Anonymous ${p} → login`, r.status === 307 && (r.headers.get("location") ?? "").includes("/login"), `status ${r.status}`);
  }

  // 2. Non-admin cannot open admin pages by URL
  for (const p of ["/admin", "/admin/books", "/admin/books/new", "/admin/orders", "/admin/authors/new"]) {
    const r = await get(p, reader.cookie);
    check(`User ${p} → 404`, r.status === 404, `status ${r.status}`);
  }
  const adminRes = await get("/admin/books", admin.cookie);
  check("Admin /admin/books → 200", adminRes.status === 200, `status ${adminRes.status}`);

  // 3. Non-admin cannot invoke an admin server action directly (forged POST with a real action id)
  const html = await adminRes.text();
  const actionField = html.match(/name="(\$ACTION_ID_[a-f0-9]+)"\/><input type="hidden" name="formatId"/)?.[1];
  const fmt = await prisma.bookFormat.findFirstOrThrow({ where: { book: { slug: "the-guide" }, type: "PAPERBACK" } });
  if (actionField) {
    const form = new FormData();
    form.set(actionField, "");
    form.set("formatId", fmt.id);
    form.set("price", "1");
    form.set("stock", "9999");
    const post = (cookie: string) => fetch(`${BASE}/admin/books`, { method: "POST", body: form, redirect: "manual", headers: { cookie, origin: BASE } });
    await post(reader.cookie);
    const after = await prisma.bookFormat.findUniqueOrThrow({ where: { id: fmt.id } });
    check("User forging admin updateStock action is rejected", after.stock === fmt.stock && after.price === fmt.price, `stock ${after.stock}, price ${after.price}`);
    // Positive control: the identical request from an admin does go through (so the rejection above is the role check).
    form.set("price", String(fmt.price));
    await post(admin.cookie);
    const ctrl = await prisma.bookFormat.findUniqueOrThrow({ where: { id: fmt.id } });
    check("Same request as admin succeeds (control)", ctrl.stock === 9999, `stock ${ctrl.stock}`);
    await prisma.bookFormat.update({ where: { id: fmt.id }, data: { stock: fmt.stock, price: fmt.price } });
  } else {
    check("User forging admin updateStock action is rejected", false, "could not find action id in admin HTML");
  }

  // 4. Order ownership: changing the order id in the URL does not reveal other users' orders
  const foreign = await get(`/orders/${meeraOrder.id}`, reader.cookie);
  check("User opening another user's order → 404", foreign.status === 404, `status ${foreign.status}`);
  const own = await get(`/orders/${meeraOrder.id}`, meera.cookie);
  check("Owner opening own order → 200", own.status === 200 && (await own.text()).includes(meeraOrder.number), `status ${own.status}`);

  // 5. Empty cart cannot check out (page + transaction)
  const savedCart = await prisma.cartItem.findMany({ where: { userId: reader.id } });
  await prisma.cartItem.deleteMany({ where: { userId: reader.id } });
  const co = await get("/checkout", reader.cookie);
  const coHtml = await co.text();
  check("Empty-cart /checkout shows no payment form", coHtml.includes("Your bag is empty") && !coHtml.includes("cardNumber"), `status ${co.status}`);
  const ordersBefore = await prisma.order.count();
  let blocked = false;
  try {
    await placeOrder(reader.id, SHIP);
  } catch (e) {
    blocked = e instanceof CheckoutError;
  }
  check("Empty-cart placeOrder is rejected, no order created", blocked && (await prisma.order.count()) === ordersBefore);

  // 6. Placing an order decrements that format's stock by 1 (and only that format)
  const hc = await prisma.bookFormat.findFirstOrThrow({ where: { book: { slug: "the-namesake" }, type: "HARDCOVER" } });
  const pb = await prisma.bookFormat.findFirstOrThrow({ where: { book: { slug: "the-namesake" }, type: "PAPERBACK" } });
  await prisma.cartItem.create({ data: { userId: reader.id, formatId: hc.id, quantity: 1 } });
  const order = await placeOrder(reader.id, SHIP);
  const hcAfter = await prisma.bookFormat.findUniqueOrThrow({ where: { id: hc.id } });
  const pbAfter = await prisma.bookFormat.findUniqueOrThrow({ where: { id: pb.id } });
  check("Order decrements hardcover stock by exactly 1", hcAfter.stock === hc.stock - 1, `${hc.stock} → ${hcAfter.stock}`);
  check("Paperback stock untouched", pbAfter.stock === pb.stock, `${pb.stock} → ${pbAfter.stock}`);
  check("Cart cleared after order", (await prisma.cartItem.count({ where: { userId: reader.id } })) === 0);
  check("Gift wrap ₹49 + message saved", order.giftWrapFee === 49 && order.giftMessage === "Happy reading!" && order.total === order.subtotal + order.shipping + 49);

  // 7. No overselling
  await prisma.bookFormat.update({ where: { id: hc.id }, data: { stock: 0 } });
  await prisma.cartItem.create({ data: { userId: reader.id, formatId: hc.id, quantity: 1 } });
  let oversell = false;
  try {
    await placeOrder(reader.id, SHIP);
  } catch (e) {
    oversell = e instanceof CheckoutError;
  }
  const hcZero = await prisma.bookFormat.findUniqueOrThrow({ where: { id: hc.id } });
  check("Out-of-stock format cannot be ordered (stock never negative)", oversell && hcZero.stock === 0, `stock ${hcZero.stock}`);

  // restore DB state
  await prisma.cartItem.deleteMany({ where: { userId: reader.id } });
  await prisma.order.delete({ where: { id: order.id } });
  await prisma.bookFormat.update({ where: { id: hc.id }, data: { stock: hc.stock } });
  for (const c of savedCart) await prisma.cartItem.create({ data: { userId: c.userId, formatId: c.formatId, quantity: c.quantity } });

  // 8. Searching an author opens the author page with all their books
  const s = await get("/books?q=narayan");
  const loc = s.headers.get("location") ?? "";
  check("Search 'narayan' → author page", s.status === 307 && loc.includes("/authors/r-k-narayan"), loc);
  const authorHtml = await (await get("/authors/r-k-narayan")).text();
  const narayanBooks = await prisma.book.findMany({ where: { author: { slug: "r-k-narayan" } }, select: { title: true } });
  const missing = narayanBooks.filter((b) => !authorHtml.includes(b.title.replace(/&/g, "&amp;").replace(/'/g, "&#x27;")));
  check(`Author page lists all ${narayanBooks.length} books`, missing.length === 0, missing.map((m) => m.title).join(", "));

  // 9. Product page carries both format prices for the live switch
  const g = await prisma.book.findFirstOrThrow({ where: { slug: "godaan-hindi" }, include: { formats: true } });
  const pHtml = await (await get("/books/godaan-hindi")).text();
  check("Product page has paperback & hardcover prices", g.formats.every((f) => pHtml.includes(f.price.toLocaleString("en-IN"))));

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  await prisma.$disconnect();
  process.exit(failed ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
