import { gunzipSync } from "node:zlib";
import { test, expect } from "@playwright/test";
import { mockNetwork } from "./helpers";

const URL_ = "/goodbye/leetcode-analytics/?v=2.1.0";

test("one tap sends the reason and the version, then offers the issue form", async ({ page }) => {
  // PostHog drops automated browsers, so this one says it is an ordinary one.
  await page.addInitScript(() => {
    const ua = navigator.userAgent.replace("Headless", "");
    const say = (k: string, v: unknown) => Object.defineProperty(Navigator.prototype, k, { configurable: true, get: () => v });
    say("webdriver", false);
    say("userAgent", ua);
    say("userAgentData", undefined);
  });
  await mockNetwork(page);
  const sent: string[] = [];
  page.on("request", (r) => {
    if (!r.url().includes("posthog.com")) return;
    const b = r.postDataBuffer();
    if (!b) return;
    const text = b.toString();
    if (b[0] === 0x1f && b[1] === 0x8b) sent.push(gunzipSync(b).toString());
    else if (text.startsWith("data=")) sent.push(Buffer.from(decodeURIComponent(text.slice(5)), "base64").toString());
    else sent.push(text);
  });
  await page.goto(URL_);
  await page.getByRole("button", { name: "The ratings looked wrong" }).click();
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.getByRole("link", { name: "Tell me which problem on GitHub" })).toHaveAttribute(
    "href", "https://github.com/Atishyy27/leetcode-analytics/issues/new?title=Wrong%20rating%3A%20"
  );
  await expect.poll(() => sent.join("\n"), { timeout: 15_000 }).toContain("extension_removed_reason");
  const all = sent.join("\n");
  expect(all).toContain('"reason":"wrong-ratings"');
  expect(all).toContain('"version":"2.1.0"');
});

test("the page is hidden from search and links back to the store", async ({ page }) => {
  await mockNetwork(page);
  await page.goto(URL_);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "Add it back" })).toHaveAttribute("href", /pcgnpclciloahjpjhhmjbalpcdmlkpba$/);
  await expect(page.locator("h1")).toHaveCount(1);
});

for (const width of [320, 390, 1440]) {
  test(`fits ${width} px, before and after a tap, and nothing below it moves`, async ({ page }) => {
    await mockNetwork(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto(URL_);
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await wide()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `shots/goodbye-${width}.png`, fullPage: true });
    const back = page.getByRole("link", { name: "Add it back" });
    const before = await back.evaluate((e) => e.getBoundingClientRect().top + scrollY);
    await page.getByRole("button", { name: "Something broke" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    const after = await back.evaluate((e) => e.getBoundingClientRect().top + scrollY);
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
    expect(await wide()).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `shots/goodbye-${width}-after.png`, fullPage: true });
  });
}
