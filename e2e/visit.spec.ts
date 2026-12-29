import { gunzipSync } from "node:zlib";
import { test, expect, type Page } from "@playwright/test";
import { mockNetwork } from "./helpers";

const read = new WeakMap<Page, (b: Buffer) => void>();
type Ev = { event: string; properties: Record<string, unknown> };

/** Every event the page sent, whatever way PostHog packed it. */
async function listen(page: Page): Promise<Ev[]> {
  await page.addInitScript(() => {
    const ua = navigator.userAgent.replace("Headless", "");
    const say = (k: string, v: unknown) => Object.defineProperty(Navigator.prototype, k, { configurable: true, get: () => v });
    say("webdriver", false);
    say("userAgent", ua);
    say("userAgentData", undefined);
    // The test cannot see what a beacon carries, so what is sent that way is also kept here.
    const Plain = window.Blob;
    const parts = new WeakMap<Blob, BlobPart[]>();
    window.Blob = class extends Plain {
      constructor(p: BlobPart[] = [], o?: BlobPropertyBag) { super(p, o); parts.set(this, p); }
    } as typeof Blob;
    const real = navigator.sendBeacon.bind(navigator);
    say("sendBeacon", (url: string, body: BodyInit) => {
      const p = body instanceof Plain ? parts.get(body)?.[0] : body;
      const b64 = typeof p === "string" ? btoa(unescape(encodeURIComponent(p)))
        : p ? btoa(String.fromCharCode(...new Uint8Array(p as ArrayBuffer))) : "";
      localStorage.setItem("test-beacons", (localStorage.getItem("test-beacons") ?? "") + b64 + "\n");
      return real(url, body);
    });
  });
  await mockNetwork(page);
  const out: Ev[] = [];
  read.set(page, (b) => {
    let t = b.toString();
    if (b[0] === 0x1f && b[1] === 0x8b) t = gunzipSync(b).toString();
    else if (t.startsWith("data=")) t = Buffer.from(decodeURIComponent(t.slice(5)), "base64").toString();
    try {
      const j = JSON.parse(t);
      out.push(...[j.batch ?? j].flat().filter((e: Ev) => e?.event));
    } catch { /* not events */ }
  });
  page.on("request", (r) => {
    const b = r.url().includes("posthog.com") ? r.postDataBuffer() : null;
    if (b) read.get(page)!(b);
  });
  return out;
}
/** Adds what left by beacon, as a page does when it closes. */
async function beacons(page: Page) {
  const all = await page.evaluate(() => { const v = localStorage.getItem("test-beacons") ?? ""; localStorage.removeItem("test-beacons"); return v; });
  for (const line of all.split("\n")) if (line) read.get(page)!(Buffer.from(line, "base64"));
}
const names = (evs: Ev[]) => evs.map((e) => e.event);
const first = (evs: Ev[], n: string) => evs.find((e) => e.event === n)?.properties ?? {};

test("a visit is one story: who, which widget, how long, what was pressed", async ({ page }) => {
  const evs = await listen(page);
  await page.goto("/?ref=acme");
  await page.waitForTimeout(1000);
  await page.mouse.wheel(0, 10);
  await page.locator('[data-w="year-heatmap"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(3500);
  await page.locator('[data-w="year-heatmap"] button[aria-pressed="false"]').first().click();
  // A page opened without a reload must be timed too.
  await page.getByRole("link", { name: /View full research section/ }).click();
  await expect(page).toHaveURL(/\/writing\//);
  await page.waitForTimeout(2500);
  await page.locator('[data-w="writing-feed"], [data-w="research-papers"]').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.goto("/about/");
  await expect.poll(async () => { await beacons(page); return evs.some((e) => e.event === "page_open" && e.properties.page === "/about/"); }, { timeout: 15_000 }).toBe(true);

  const start = first(evs, "visit_start");
  expect(start).toMatchObject({ from: "acme", nth: 1, page: "/" });
  expect(names(evs)).toContain("visit_real");
  expect(first(evs, "control_click")).toMatchObject({ widget: "year-heatmap" });
  const ids = new Set(evs.filter((e) => e.properties.step).map((e) => e.properties.visit));
  expect(ids.size, "one visit id across three pages").toBe(1);
  const secs: Record<string, number> = {};
  for (const e of evs.filter((e) => e.event === "widget_time")) {
    for (const [k, v] of Object.entries(JSON.parse(String(e.properties.widgets)))) secs[k] = (secs[k] ?? 0) + Number(v);
  }
  expect(secs["year-heatmap"], JSON.stringify(secs)).toBeGreaterThan(1.5);
  expect((secs["research-papers"] ?? 0) + (secs["writing-feed"] ?? 0), JSON.stringify(secs)).toBeGreaterThan(1.5);
  const seen = new Map(evs.filter((e) => e.properties.step).map((e) => [JSON.stringify([e.event, e.properties.step]), Number(e.properties.step)]));
  const steps = [...seen.values()];
  expect(new Set(steps).size, "no step number is used twice").toBe(steps.length);
  // Leaving by a full page load, with the beacon lost on the way: the next page must still tell.
  const resent = evs.filter((e) => e.properties.resent && e.properties.page === "/writing/").map((e) => e.event);
  expect(resent, JSON.stringify(evs.map((e) => [e.event, e.properties.step, e.properties.page, e.properties.resent]))).toContain("page_hidden");
  expect(resent).toContain("widget_time");
});

test("going to another browser tab and back is logged with the time away", async ({ page }) => {
  const evs = await listen(page);
  await page.goto("/");
  await page.waitForTimeout(1500);
  const hide = (v: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, v);
  await hide(true);
  await page.waitForTimeout(2200);
  await hide(false);
  await expect.poll(async () => { await beacons(page); return names(evs); }, { timeout: 15_000 }).toContain("tab_back");
  expect(names(evs)).toContain("page_hidden");
  expect(Number(first(evs, "tab_back").away_secs)).toBeGreaterThanOrEqual(2);
});

test("the ask box logs whether it answered, never the question", async ({ page }) => {
  const evs = await listen(page);
  await page.goto("/writing/");
  const box = page.getByLabel("terminal input");
  await box.fill("ask zebrasecret have you worked in rust");
  await box.press("Enter");
  await box.fill("mypasswordcommand");
  await box.press("Enter");
  await page.locator("#terminal").getByText("mypasswordcommand").first().click();
  await expect.poll(() => names(evs), { timeout: 15_000 }).toContain("terminal_command");
  expect(first(evs, "ask")).toMatchObject({ words: 6, button: "" });
  expect(first(evs, "ask").visit).toBe(first(evs, "visit_start").visit);
  expect(first(evs, "terminal_command")).toMatchObject({ name: "unknown" });
  await page.waitForTimeout(3500);
  expect(JSON.stringify(evs)).not.toMatch(/zebrasecret|mypasswordcommand/);
});

test("an error on the page is logged without the private parts", async ({ page }) => {
  const evs = await listen(page);
  await page.goto("/");
  await page.waitForTimeout(500);
  await page.evaluate(() => { setTimeout(() => { throw new Error("boom for me@x.co"); }, 0); });
  await expect.poll(() => names(evs), { timeout: 15_000 }).toContain("site_error");
  expect(JSON.stringify(evs)).not.toContain("me@x.co");
});

test("his own marked browser sends nothing", async ({ page }) => {
  const evs = await listen(page);
  await page.goto("/?me=1");
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(5000);
  expect(evs).toEqual([]);
});

test("over plain http, as some in-app browsers open it, the page stands and the visit is logged", async ({ page }) => {
  // localhost counts as secure, so what plain http takes away is taken away by hand.
  await page.addInitScript(() => Object.defineProperty(Crypto.prototype, "randomUUID", { configurable: true, value: undefined }));
  const evs = await listen(page);
  await page.goto("/oss/?utm_source=x&utm_campaign=14prs");
  await expect.poll(() => names(evs), { timeout: 15_000 }).toContain("page_open");
  await expect(page.locator("h1")).toHaveText("Open source");
  expect(first(evs, "visit_start")).toMatchObject({ from: "x-14prs" });
});
