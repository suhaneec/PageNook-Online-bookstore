// Deterministic, non-AI review summary (used when the AI is unavailable, and by the seed script).
const LEXICON: { aspect: string; words: [RegExp, string][] }[] = [
  { aspect: "Story", words: [[/gripping|page.?turner|couldn'?t put|engrossing|unputdownable/i, "gripping"], [/moving|heart|tear|cried|touching/i, "moving"], [/funny|hilarious|humou?r|laugh/i, "funny"], [/slow|drag/i, "slow in places"]] },
  { aspect: "Writing", words: [[/beautiful|lyrical|poetic|gorgeous prose|elegant/i, "lyrical"], [/simple|easy|accessible|clear/i, "accessible"], [/dense|difficult|hard to follow/i, "demanding"]] },
  { aspect: "Characters", words: [[/character|people|vivid/i, "vivid"]] },
  { aspect: "Translation", words: [[/translat/i, "well regarded"]] },
  { aspect: "Edition", words: [[/binding|paper|print|cover|hardcover|edition/i, "well made"]] },
  { aspect: "Setting", words: [[/village|town|setting|atmosph|place|history|historical/i, "immersive"]] },
];

export function fallbackSummary(reviews: { rating: number; body: string }[]) {
  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  const tone = avg >= 4.3 ? "overwhelmingly positive" : avg >= 3.5 ? "largely positive" : avg >= 2.5 ? "mixed" : "mostly critical";
  const text = reviews.map((r) => r.body).join(" ");
  const tags: string[] = [];
  for (const { aspect, words } of LEXICON) {
    for (const [re, value] of words) {
      if (re.test(text)) {
        tags.push(`${aspect}: ${value}`);
        break;
      }
    }
    if (tags.length === 4) break;
  }
  const overall = avg >= 3.5 ? "recommended" : avg >= 2.5 ? "divisive" : "not for everyone";
  while (tags.length < 3) {
    const extra = [`Overall: ${overall}`, `Rating: ${avg.toFixed(1)} average`, `Reviews: ${reviews.length} readers`];
    tags.push(extra[tags.length % 3]);
  }
  const low = reviews.filter((r) => r.rating <= 2).length;
  return {
    summary:
      `Reader response is ${tone}, with an average of ${avg.toFixed(1)} out of 5 across ${reviews.length} reviews.` +
      (low ? ` ${low} reader${low > 1 ? "s" : ""} found it less rewarding.` : " No reviewer rated it below three stars."),
    tags: tags.slice(0, 4),
  };
}
