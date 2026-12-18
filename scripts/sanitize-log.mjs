#!/usr/bin/env node
// Redacts secrets from exported Claude Code session logs before committing them to logs/.
//   node scripts/sanitize-log.mjs <raw-export.txt> logs/session-1.txt
// Review the output yourself afterwards — this is a safety net, not a guarantee.
import fs from "node:fs";

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error("usage: node scripts/sanitize-log.mjs <input> <output>");
  process.exit(1);
}
let text = fs.readFileSync(input, "utf8");
const rules = [
  [/sk-ant-[A-Za-z0-9_\-]{10,}/g, "[REDACTED_ANTHROPIC_KEY]"],
  [/(ANTHROPIC_API_KEY|AUTH_SECRET|TURSO_AUTH_TOKEN|DATABASE_URL|TURSO_DATABASE_URL)\s*[=:]\s*["']?[^\s"']+["']?/g, "$1=[REDACTED]"],
  [/eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}/g, "[REDACTED_JWT]"],
  [/libsql:\/\/[^\s"']+/g, "libsql://[REDACTED]"],
  [/\b(gh[pousr]_[A-Za-z0-9]{20,})\b/g, "[REDACTED_GITHUB_TOKEN]"],
  [/\b[a-f0-9]{64}\b/g, "[REDACTED_HEX_SECRET]"],
  [/(Admin|Reader)@123/g, "[REDACTED_PASSWORD]"],
  [/(password["']?\s*[:=]\s*["'])[^"']+(["'])/gi, "$1[REDACTED]$2"],
  [/\/Users\/[^/\s]+/g, "/Users/[user]"],
];
let count = 0;
for (const [re, sub] of rules) text = text.replace(re, (...m) => (count++, typeof sub === "string" ? sub.replace(/\$(\d)/g, (_, i) => m[i] ?? "") : sub));
fs.writeFileSync(output, text);
console.log(`Wrote ${output} (${count} redactions).`);
