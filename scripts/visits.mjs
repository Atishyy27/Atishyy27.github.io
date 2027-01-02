// Who came to atishay.tech, what held them, and where they left. Written by src/components/Track.tsx.
//   node scripts/visits.mjs [--days 7] [--from acme] [--all]   the report (--all adds visits nobody touched, mostly crawlers)
//   node scripts/visits.mjs v<id>                              one visit, step by step
// Needs POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID in .env.local, or in the file POSTHOG_ENV points to.
// Prints visit ids, places and counts. Never an address or a person's id.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const env = Object.fromEntries(readFileSync(process.env.POSTHOG_ENV ?? ".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/"/g, "")]));
if (!env.POSTHOG_PERSONAL_API_KEY || !env.POSTHOG_PROJECT_ID) {
  console.error("missing POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID");
  process.exit(1);
}
const days = Math.min(90, Math.max(1, Number(opt("--days")) || 7));
const one = args.find((a) => /^v[a-z0-9]{12}$/.test(a));
const from = /^[a-z0-9-]{1,32}$/.test(opt("--from") ?? "") ? opt("--from") : "";

async function ask(sql) {
  const r = await fetch(`https://us.posthog.com/api/projects/${env.POSTHOG_PROJECT_ID}/query/`, {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: { Authorization: `Bearer ${env.POSTHOG_PERSONAL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query: sql }, refresh: "force_blocking" }), // PostHog hands out old answers otherwise
  });
  const j = await r.json();
  if (!j.results) throw new Error("query failed: " + JSON.stringify(j).slice(0, 300));
  return j.results;
}

const rows = (await ask(
  `select toString(timestamp), event, properties from events where properties.$host = 'atishay.tech' and ifNull(toString(properties.visit), '') ` +
  (one ? `= '${one}'` : `!= '' and timestamp > now() - interval ${days} day`) + ` order by timestamp limit 50000`
)).map(([t, event, p]) => ({ t: Date.parse(/Z|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(" ", "T") + "Z"), event, p: typeof p === "string" ? JSON.parse(p) : p }));

// PostHog gives this back as text or already read, depending on the value.
const widgets = (p) => (typeof p.widgets === "string" ? JSON.parse(p.widgets) : p.widgets ?? {});
const ist = (t) => new Date(t + 5.5 * 3600e3).toISOString().slice(5, 16).replace("T", " ");
const dur = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);
const add = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);

const visits = new Map(), had = new Set();
for (const r of rows) {
  // The last events of a page are sent twice on purpose.
  const once = `${r.p.visit} ${r.p.step} ${r.event}`;
  if (r.p.step && had.has(once)) continue;
  had.add(once);
  if (!visits.has(r.p.visit)) visits.set(r.p.visit, { id: r.p.visit, at: r.t, evs: [], secs: {}, pages: [], idle: 0 });
  const v = visits.get(r.p.visit);
  v.evs.push(r);
  if (r.event === "widget_time") {
    for (const [k, s] of Object.entries(widgets(r.p))) add(v.secs, `${r.p.page} ${k}`, s);
    v.idle += r.p.idle || 0;
  }
  if (r.event === "page_open") v.pages.push(r.p.page);
  if (r.event === "visit_real") v.real = true;
}
const place = (v) => { const p = v.evs[0].p; return [p.$geoip_city_name, p.$geoip_country_name].filter(Boolean).join(", ") || "place unknown"; };
const who = (v) => {
  const s = v.evs.find((e) => e.event === "visit_start")?.p ?? {};
  const p = v.evs[0].p;
  return [p.from ? `link:${p.from}` : s.site ? `from ${s.site}` : "direct", place(v), `${p.$device_type ?? "?"} ${p.$browser ?? ""}`.trim(), s.nth > 1 ? `visit number ${s.nth}` : "first visit"].join(" | ");
};
const total = (v) => Object.values(v.secs).reduce((a, b) => a + b, 0);

if (one) {
  const v = visits.get(one);
  if (!v) { console.log("no such visit"); process.exit(0); }
  console.log(`${one}  ${ist(v.at)} IST  ${who(v)}`);
  const line = {
    visit_start: (p) => `arrived on ${p.page}`,
    visit_real: () => "first touch, key or scroll",
    page_open: (p) => `opened ${p.page}`,
    widget_time: (p) => `looked at ${Object.entries(widgets(p)).map(([k, s]) => `${k} ${dur(s)}`).join(", ") || "nothing"}${p.idle ? `, idle ${dur(p.idle)}` : ""}`,
    control_click: (p) => `pressed "${p.what}" in ${p.widget}`,
    link_click: (p) => `clicked "${p.what}" in ${p.widget}, to ${p.target}`,
    rage_tap: (p) => `RAGE TAP on "${p.what}" in ${p.widget}`,
    page_hidden: (p) => `closed or left the tab on ${p.page} after ${dur(p.secs)}, scrolled ${p.scroll_pct}%, last on ${p.last_widget}`,
    tab_back: (p) => `came back after ${dur(p.away_secs)} in another tab or app`,
    ask: (p) => `asked the ask box (${p.words} words), ${p.found ? `it answered with ${p.answer}` : "it had no answer"}`,
    search_pick: (p) => `searched and opened ${p.item}`,
    terminal_command: (p) => `typed ${p.name} in the terminal`,
    meet_tap: (p) => `on the meet page tapped ${p.what}${p.event ? ` (${p.event})` : ""}`,
    meet_booking: (p) => (p.ok ? "BOOKED A CALL" : `tried to book, ${p.why}`),
    page_left: (p) => `left ${p.page} after ${dur(p.secs)}, scrolled ${p.scroll_pct}%, last on ${p.last_widget}`,
    site_error: (p) => `BROKE: ${p.msg} ${p.at}`,
  };
  for (const e of v.evs.sort((a, b) => a.t - b.t || (a.p.step ?? 0) - (b.p.step ?? 0))) if (line[e.event]) console.log(`  ${new Date(e.t + 5.5 * 3600e3).toISOString().slice(11, 19)}  ${line[e.event](e.p)}`);
  process.exit(0);
}

// the scripted visitor (live-walk) only shows when asked for by name
const everyone = [...visits.values()].filter((v) => (from ? v.evs[0].p.from === from : !/selftest/.test(v.evs[0].p.from ?? "")));
const real = everyone.filter((v) => v.real);
const shown = args.includes("--all") ? everyone : real;
console.log(`atishay.tech, last ${days} days: ${everyone.length} visits, ${real.length} with a hand on them (tap, key or scroll).`);
if (real.length < 30) console.log("Under 30 real visits: read these as stories, not as rates.");

console.log("\nWHO CAME");
for (const v of shown.sort((a, b) => b.at - a.at).slice(0, 25)) {
  console.log(`  ${v.id}  ${ist(v.at)}  ${who(v)}`);
  console.log(`      ${dur(total(v))} on ${v.pages.length} page(s): ${v.pages.join(" > ").slice(0, 120)}`);
  if (total(v)) console.log(`      longest: ${top(v.secs, 3).map(([k, s]) => `${k} ${dur(s)}`).join(", ")}`);
}
const held = {}, by = {}, pressed = {}, last = {}, projects = {}, oss = {}, projectSecs = {};
let away = 0, awaySecs = 0;
const broke = {};
for (const v of shown) {
  for (const [k, s] of Object.entries(v.secs)) { add(held, k, s); add(by, k); }
  for (const { event, p } of v.evs) {
    if (event === "control_click" || event === "link_click") add(pressed, `${p.widget}: ${p.what}`);
    if (event === "page_open" && /^\/projects\/[^/]+/.test(p.page)) add(projects, p.page.split("/")[2]);
    if (event === "widget_time" && /^\/projects\/[^/]+/.test(p.page)) add(projectSecs, p.page.split("/")[2], p.secs);
    if (event === "link_click" && p.outbound && !/github\.com\/.+\/(pull|issues|commit|releases)|github\.com\/search/.test(p.target) && /^\/(projects)?/.test(p.page)) add(projects, `${new URL(p.target).host.replace("www.", "")} (went to it, ${p.widget})`);
    if (event === "link_click" && /github\.com\/.+\/(pull|issues|commit|releases)/.test(p.target)) add(oss, p.target.replace("https://github.com/", ""));
    if (event === "page_open" && /^\/oss\/.+/.test(p.page)) add(oss, `${p.page} (page)`);
    if (event === "tab_back") { away++; awaySecs += p.away_secs; }
    // an ad blocker stopping PostHog's own add-on scripts is not the site breaking
    if (event === "site_error" && !/dead-clicks-autocapture|web-vitals|surveys|posthog/i.test(p.at)) add(broke, `${p.msg} ${p.at} (release ${p.release})`);
  }
  const end = v.evs.filter((e) => e.event === "page_left" || e.event === "page_hidden").at(-1);
  if (end) add(last, `${end.p.page} ${end.p.last_widget}`);
}
const list = (title, o, show) => { console.log(`\n${title}`); const t = top(o, 15); if (!t.length) console.log("  nothing yet"); for (const [k, n] of t) console.log(`  ${show(k, n)}`); };
list("WHICH WIDGET HELD THEM", held, (k, s) => `${dur(s).padStart(8)}  ${by[k]} visits  ${k}`);
list("WHICH PROJECT THEY OPENED", projects, (k, n) => `${String(n).padStart(4)}x  ${k}${projectSecs[k] ? `, read for ${dur(projectSecs[k])}` : ""}`);
list("WHICH OPEN SOURCE WORK THEY OPENED", oss, (k, n) => `${String(n).padStart(4)}x  ${k}`);
list("WHAT THEY PRESSED", pressed, (k, n) => `${String(n).padStart(4)}x  ${k}`);
list("WHERE THEY LEFT", last, (k, n) => `${String(n).padStart(4)}  ${k}`);
// Links sent with a job application carry ?ref=a<id>-<company> (cnc tools/getmehired/ref_links.py).
const apps = {};
for (const v of everyone) {
  const tag = v.evs[0].p.from ?? "";
  if (/^a\d+-/.test(tag)) add(apps, `${tag}  ${ist(v.at)}  ${dur(total(v))} on ${v.pages.join(" > ").slice(0, 80)}`);
}
list("FROM JOB APPLICATIONS", apps, (k) => k);
list("WHAT BROKE", broke, (k, n) => `${String(n).padStart(4)}x  ${k}`);
console.log(`\nOther tabs or apps: left and came back ${away} times, away ${dur(awaySecs)} in all.`);
console.log("One visit: node scripts/visits.mjs <visit id>");
