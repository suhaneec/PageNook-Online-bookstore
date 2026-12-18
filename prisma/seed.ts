import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { authors, books, genres } from "./catalog";
import { fallbackSummary } from "../src/lib/summary-fallback";

const prisma = process.env.TURSO_DATABASE_URL
  ? new PrismaClient({ adapter: new PrismaLibSQL({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN }) })
  : new PrismaClient();

// Demo reviews: [bookSlug, reviewerEmail, rating, body]
const REVIEWS: [string, string, number, string][] = [
  ["the-god-of-small-things", "ananya@pagenook.in", 5, "The prose is lyrical and strange in the best way. The twins felt so vivid, and the ending broke my heart."],
  ["the-god-of-small-things", "kabir@pagenook.in", 4, "Beautiful writing, though the non-linear structure was hard to follow for the first fifty pages."],
  ["the-god-of-small-things", "meera@pagenook.in", 5, "Kerala comes alive — the river, the house, the history. A moving, unforgettable novel."],
  ["the-god-of-small-things", "rohan@pagenook.in", 3, "Gorgeous sentences but slow in places. I admired it more than I enjoyed it."],
  ["malgudi-days", "ananya@pagenook.in", 5, "Funny, gentle and wise. Every story is a small window into a town I now feel I know."],
  ["malgudi-days", "rohan@pagenook.in", 5, "Simple language, huge heart. Perfect bedtime reading; the astrologer story is a classic."],
  ["malgudi-days", "kabir@pagenook.in", 4, "Charming characters and lovely humour. The hardcover binding is excellent."],
  ["godaan-hindi", "meera@pagenook.in", 5, "प्रेमचंद का सबसे सशक्त उपन्यास. Hori's story is heartbreaking and the village setting is so real."],
  ["godaan-hindi", "kabir@pagenook.in", 4, "A demanding but rewarding read. Dense in places, but the characters stay with you."],
  ["godaan-hindi", "rohan@pagenook.in", 5, "Read it in school, re-read it now — it is even more moving as an adult. Good quality paper too."],
  ["sea-of-poppies", "ananya@pagenook.in", 5, "Gripping historical adventure. The research is astonishing and the ship's crew are vivid characters."],
  ["sea-of-poppies", "meera@pagenook.in", 3, "The pidgin dialogue made it slow going at first, but the story picks up."],
  ["sea-of-poppies", "rohan@pagenook.in", 4, "Couldn't put it down after the first third. Immersive history of the opium trade."],
  ["the-namesake", "kabir@pagenook.in", 4, "Quiet and precise. Gogol's struggle with his name is touching."],
  ["the-namesake", "ananya@pagenook.in", 5, "Elegant writing about family and belonging; felt very personal."],
  ["gitanjali", "meera@pagenook.in", 5, "Poetic and calming. I keep it on my bedside table."],
  ["jaya", "rohan@pagenook.in", 5, "Accessible retelling with lovely illustrations — the notes on regional variants are fascinating."],
];

async function main() {
  // Wipe in dependency order (idempotent re-seed).
  await prisma.recommendationCache.deleteMany();
  await prisma.reviewSummary.deleteMany();
  await prisma.review.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.bookFormat.deleteMany();
  await prisma.book.deleteMany();
  await prisma.author.deleteMany();
  await prisma.genre.deleteMany();
  await prisma.user.deleteMany();

  const pw = (p: string) => bcrypt.hashSync(p, 10);
  const users = [
    { name: "PageNook Admin", email: "admin@pagenook.in", passwordHash: pw("Admin@123"), role: "ADMIN" },
    { name: "Reader Demo", email: "reader@pagenook.in", passwordHash: pw("Reader@123"), role: "USER" },
    { name: "Meera Iyer", email: "meera@pagenook.in", passwordHash: pw("Reader@123"), role: "USER" },
    { name: "Ananya Sen", email: "ananya@pagenook.in", passwordHash: pw("Reader@123"), role: "USER" },
    { name: "Kabir Malhotra", email: "kabir@pagenook.in", passwordHash: pw("Reader@123"), role: "USER" },
    { name: "Rohan Pillai", email: "rohan@pagenook.in", passwordHash: pw("Reader@123"), role: "USER" },
  ];
  const userIds: Record<string, string> = {};
  for (const u of users) userIds[u.email] = (await prisma.user.create({ data: u })).id;

  const genreIds: Record<string, string> = {};
  for (const g of genres) genreIds[g.slug] = (await prisma.genre.create({ data: g })).id;

  const authorIds: Record<string, string> = {};
  for (const a of authors) authorIds[a.slug] = (await prisma.author.create({ data: a })).id;

  const coversDir = path.join(__dirname, "..", "public", "covers");
  const bookIds: Record<string, string> = {};
  for (const b of books) {
    const coverUrl = fs.existsSync(path.join(coversDir, `${b.slug}.jpg`)) ? `/covers/${b.slug}.jpg` : null;
    const formats = [
      ...(b.pb ? [{ type: "PAPERBACK", price: b.pb[0], stock: b.pb[1] }] : []),
      ...(b.hc ? [{ type: "HARDCOVER", price: b.hc[0], stock: b.hc[1] }] : []),
    ];
    const created = await prisma.book.create({
      data: {
        slug: b.slug,
        title: b.title,
        authorId: authorIds[b.author],
        genreId: genreIds[b.genre],
        language: b.language,
        coverUrl,
        blurb: b.blurb,
        pages: b.pages,
        year: b.year,
        featured: b.featured ?? false,
        releaseDate: b.releaseDate ? new Date(`${b.releaseDate}T00:00:00+05:30`) : null,
        formats: { create: formats },
      },
    });
    bookIds[b.slug] = created.id;
  }

  for (const [i, [slug, email, rating, body]] of REVIEWS.entries()) {
    const createdAt = new Date(Date.UTC(2026, 9, 3) + i * 3.3 * 86_400_000); // spread across Oct–Dec 2026
    await prisma.review.create({ data: { bookId: bookIds[slug], userId: userIds[email], rating, body, createdAt } });
  }
  // Seed summaries with the deterministic summariser; the AI summary replaces it on the next new review.
  for (const slug of new Set(REVIEWS.map((r) => r[0]))) {
    const rs = REVIEWS.filter((r) => r[0] === slug).map((r) => ({ rating: r[2], body: r[3] }));
    if (rs.length < 3) continue;
    const s = fallbackSummary(rs);
    await prisma.reviewSummary.create({
      data: { bookId: bookIds[slug], summary: s.summary, tags: JSON.stringify(s.tags), reviewCount: rs.length, source: "fallback" },
    });
  }

  // One historical order for Meera (used to prove other users cannot open it).
  const fmt = await prisma.bookFormat.findFirstOrThrow({ where: { bookId: bookIds["the-hungry-tide"], type: "PAPERBACK" } });
  await prisma.order.create({
    data: {
      number: "PN-100001",
      userId: userIds["meera@pagenook.in"],
      subtotal: fmt.price,
      shipping: 49,
      total: fmt.price + 49,
      shipName: "Meera Iyer",
      phone: "9800000000",
      line1: "12 Besant Nagar 2nd Avenue",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600090",
      paymentLast4: "4242",
      createdAt: new Date("2026-11-02T10:30:00+05:30"),
      items: {
        create: [{ bookId: bookIds["the-hungry-tide"], formatId: fmt.id, title: "The Hungry Tide", formatType: "PAPERBACK", unitPrice: fmt.price, quantity: 1 }],
      },
    },
  });

  const counts = await Promise.all([prisma.book.count(), prisma.author.count(), prisma.genre.count(), prisma.book.count({ where: { releaseDate: { gt: new Date() } } })]);
  console.log(`Seeded ${counts[0]} books, ${counts[1]} authors, ${counts[2]} genres, ${counts[3]} pre-orders, ${users.length} users.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
