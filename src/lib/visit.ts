/**
 * The rules of the visit log. No browser in here, so they can be tested.
 *
 * One visit is one browser tab. Each second on screen goes to the one widget
 * that fills most of the window, so the widget times add up to the time spent
 * on the page.
 */

/** No tap, key or scroll for this long, and the time counts as idle. */
export const IDLE_AFTER_MS = 60_000;

/** Not crypto.randomUUID: a page opened over plain http has none, and the call took the whole page down. */
export const newVisitId = () => "v" + Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join("");

export type Box = { name: string; top: number; bottom: number };

/** The widget filling most of the window, or "page" when none of them does. */
export function mainWidget(boxes: Box[], viewport: number): string {
  let best = "page";
  let most = 0;
  for (const b of boxes) {
    const seen = Math.min(b.bottom, viewport) - Math.max(b.top, 0);
    const height = b.bottom - b.top;
    if (height <= 0 || seen <= most) continue;
    if (seen < viewport * 0.2 && seen < height * 0.6) continue;
    most = seen;
    best = b.name;
  }
  return best;
}

/** Seconds per widget since the last take(). */
export class Stopwatch {
  private secs: Record<string, number> = {};
  private idle = 0;
  last = "page";
  /** Widgets in the order they were first looked at on this page. */
  order: string[] = [];

  tick(widget: string, sinceInputMs: number, dt = 1) {
    if (sinceInputMs > IDLE_AFTER_MS) {
      this.idle += dt;
      return;
    }
    this.last = widget;
    if (!this.order.includes(widget)) this.order.push(widget);
    this.secs[widget] = (this.secs[widget] ?? 0) + dt;
  }

  take(): { widgets: Record<string, number>; secs: number; idle: number } | null {
    const round = (n: number) => Math.round(n * 10) / 10;
    const widgets = Object.fromEntries(Object.entries(this.secs).map(([k, v]) => [k, round(v)]));
    const secs = round(Object.values(this.secs).reduce((a, b) => a + b, 0));
    const idle = round(this.idle);
    this.secs = {};
    this.idle = 0;
    return secs || idle ? { widgets, secs, idle } : null;
  }

  newPage() {
    this.last = "page";
    this.order = [];
  }
}

/** The tag on a link he shared, ?ref=acme, the event on /meet?e=codex, or a post's utm tags. Anything that is not a plain word is dropped. */
export function refTag(search: string): string {
  const q = new URLSearchParams(search);
  const utm = [q.get("utm_source"), q.get("utm_campaign")].filter(Boolean).join("-");
  const tag = q.get("ref") ?? q.get("e") ?? utm;
  return /^[a-z0-9-]{1,32}$/i.test(tag) ? tag.toLowerCase() : "";
}

/** Sites of his own work, where a visit from here should say so. */
const HIS = /(^|\.)(vercel\.app|onrender\.com|atishyy27\.github\.io|geniussolarservices\.com|sgsitsincubationforum\.com|davvincubationcentre\.com)$/;

/** The same link with "came from the portfolio" on it, for his own projects and store pages. Others are left alone. */
export function withSource(href: string, campaign: string): string {
  let u: URL;
  try { u = new URL(href); } catch { return href; }
  if (u.searchParams.has("utm_source")) return href;
  const c = campaign.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "site";
  const tags = { utm_source: "atishay.tech", utm_medium: "portfolio", utm_campaign: c };
  if (u.hostname === "play.google.com") {
    // Play reads its own field, not the ordinary ones.
    u.searchParams.set("referrer", new URLSearchParams(tags).toString());
    return u.href;
  }
  const tripkit = u.hostname === "atishay.tech" && u.pathname.startsWith("/tripkit");
  if (u.hostname !== "chromewebstore.google.com" && !tripkit && !HIS.test(u.hostname)) return href;
  for (const [k, v] of Object.entries(tags)) u.searchParams.set(k, v);
  return u.href;
}

/** An error without the parts that could carry someone's data, or null when it is not ours. */
export function cleanError(message: string, source = "", line = 0): { msg: string; at: string } | null {
  if (!message || message === "Script error." || /(chrome|moz|safari-web)-extension:/.test(message + source)) return null;
  const msg = message
    .replace(/https?:\/\/[^\s"')]+/g, "[link]")
    .replace(/\S+@\S+\.\S+/g, "[mail]")
    .replace(/\d{3,}/g, "#")
    .slice(0, 160);
  const file = source.split(/[?#]/)[0].split("/").pop() ?? "";
  return { msg, at: file ? `${file}:${line}` : "" };
}

/** True on the fourth quick tap in a row on the same thing: it is not answering. */
export class RageTaps {
  private name = "";
  private times: number[] = [];
  tap(name: string, at: number): boolean {
    if (name !== this.name) this.times = [];
    this.name = name;
    this.times = [...this.times.filter((t) => at - t < 2000), at];
    return this.times.length === 4;
  }
}
