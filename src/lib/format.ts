export const GIFT_WRAP_FEE = 49;
export const GIFT_MESSAGE_MAX = 150;
export const FREE_SHIPPING_THRESHOLD = 999;
export const SHIPPING_FEE = 49;
export const LANGUAGES = ["English", "Hindi", "Bengali", "Tamil", "Malayalam", "Kannada", "Telugu", "Marathi", "Urdu"] as const;
export const FORMAT_TYPES = ["PAPERBACK", "HARDCOVER"] as const;
export type FormatType = (typeof FORMAT_TYPES)[number];

export function formatINR(n: number) {
  return "₹" + n.toLocaleString("en-IN");
}

export function formatLabel(t: string) {
  return t === "HARDCOVER" ? "Hardcover" : "Paperback";
}

export function isPreorder(releaseDate: Date | string | null | undefined, now = new Date()) {
  if (!releaseDate) return false;
  return new Date(releaseDate).getTime() > now.getTime();
}

export function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function shippingFor(subtotal: number) {
  return subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE;
}
