// Sets the event shown on atishay.tech/meet. Run it on the day: the file is public.
//   node scripts/meet-event.mjs codex "Codex Community Meetup" Bengaluru [2026-12-27]
import { readFileSync, writeFileSync } from "node:fs";
const FILE = new URL("../src/content/meet-events.json", import.meta.url);
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const [slug, name, place = "", day = today] = process.argv.slice(2);
if (!/^[a-z0-9-]{1,32}$/.test(slug ?? "") || !name || !/^\d{4}-\d\d-\d\d$/.test(day)) {
  console.error('usage: node scripts/meet-event.mjs <slug> "<name>" [place] [YYYY-MM-DD]');
  process.exit(1);
}
if (day > today) {
  console.error("FAIL: that day has not come yet, and this list is public. Run it on the day.");
  process.exit(1);
}
const list = JSON.parse(readFileSync(FILE, "utf8")).filter((e) => e.slug !== slug);
list.unshift({ slug, name, ...(place ? { place } : {}), day });
writeFileSync(FILE, JSON.stringify(list, null, 2) + "\n");
console.log(`PASS: /meet shows "${name}" on ${day}, and /meet?e=${slug} always does.`);
