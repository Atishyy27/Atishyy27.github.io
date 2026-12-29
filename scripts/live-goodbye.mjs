// Presses one reason on the live goodbye page, marked version "selftest", to check that it reaches PostHog.
import { chromium } from "playwright";
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36" });
await c.addInitScript(() => { for (const [k, v] of [["webdriver", false], ["userAgentData", undefined]]) Object.defineProperty(Navigator.prototype, k, { configurable: true, get: () => v }); });
const p = await c.newPage();
await p.goto("https://atishay.tech/goodbye/leetcode-analytics/?v=selftest&ref=selftest");
await p.waitForTimeout(3000);
await p.getByRole("button", { name: "Something broke" }).click();
await p.waitForTimeout(5000);
console.log("GOODBYE after the tap: " + (await p.getByRole("status").innerText()).replace(/\n+/g, " | "));
await b.close();
