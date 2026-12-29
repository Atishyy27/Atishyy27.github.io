// A visitor with a script: walks the live site doing known things for known times, and prints what the visit log should say.
// Runs on GitHub (.github/workflows/live-walk.yml). Then: node scripts/visits.mjs <visit id>, and compare.
import { chromium } from "playwright";
const SITE = process.env.SITE ?? "https://atishay.tech";
const browser = await chromium.launch({ channel: "chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36" });
await ctx.addInitScript(() => {
  // PostHog drops automated browsers.
  for (const [k, v] of [["webdriver", false], ["userAgentData", undefined]]) Object.defineProperty(Navigator.prototype, k, { configurable: true, get: () => v });
});
const page = await ctx.newPage();
const did = [];
const wait = (s) => page.waitForTimeout(s * 1000);
async function look(name, secs) {
  await page.locator(`[data-w="${name}"]`).first().evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  await wait(secs);
  did.push(`${name} ${secs}s`);
}
await page.goto(`${SITE}/?ref=selftest`);
await wait(2);
await page.touchscreen.tap(200, 400);
await look("case-studies", 8);
await look("year-heatmap", 5);
await page.locator('[data-w="year-heatmap"] button[aria-pressed="false"]').first().click();
did.push("pressed the other heatmap view");
await wait(2);
await page.goto(`${SITE}/projects/`);
await wait(2);
await look("project-list", 6);
await page.locator('.project-card a[href^="/projects/"]').first().click();
await page.waitForURL(/\/projects\/.+/);
did.push(`opened project ${new URL(page.url()).pathname}`);
await wait(4);
const flip = (hidden) => page.evaluate((h) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
  document.dispatchEvent(new Event("visibilitychange"));
}, hidden);
await flip(true); await wait(5); await flip(false);
did.push("away 5s, then back");
await wait(1);
await page.goto(`${SITE}/oss/`);
await wait(2);
const [pr] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }).catch(() => null), page.locator('[data-w="release-citations"] a[href*="/pull/"]').first().click()]);
did.push(`clicked an open source PR ${pr ? pr.url() : ""}`);
await pr?.close();
await page.goto(`${SITE}/writing/`);
await wait(2);
await page.getByLabel("terminal input").fill("ask selftestsecret rust");
await page.getByLabel("terminal input").press("Enter");
did.push("asked the ask box one question (its words must NOT be in the log)");
await wait(5);
console.log("VISIT " + (await page.evaluate(() => sessionStorage.getItem("aj-visit"))));
await page.goto("about:blank");
await wait(3);
console.log("DID\n  " + did.join("\n  "));
await browser.close();
