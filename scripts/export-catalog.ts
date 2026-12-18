// Exports the seed catalogue (prisma/catalog.ts) to JSON for the Streamlit app.
//   npx tsx scripts/export-catalog.ts
import fs from "node:fs";
import { authors, books, genres, REVIEWS } from "../prisma/catalog";

const covers = new Set(fs.readdirSync("public/covers").map((f) => f.replace(/\.jpg$/, "")));
const out = {
  genres,
  authors,
  books: books.map((b) => ({ ...b, cover: covers.has(b.slug) ? `${b.slug}.jpg` : null })),
  reviews: REVIEWS.map(([book, email, rating, body]) => ({ book, email, rating, body })),
};
fs.writeFileSync("streamlit_app/data/seed.json", JSON.stringify(out, null, 1));
console.log(`Exported ${out.books.length} books, ${out.authors.length} authors, ${out.reviews.length} reviews.`);
