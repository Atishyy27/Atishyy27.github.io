import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { mockNetwork } from "./helpers";

test("meet: contact, mail and first screen all carry the event", async ({ page }) => {
  await mockNetwork(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/meet/?e=codex");
  await expect(page.getByText("We met at Codex Community Meetup, 27 Dec 2026")).toBeVisible();
  const save = page.getByRole("button", { name: "Save my contact" });
  await expect(save).toBeInViewport({ ratio: 1 });
  for (const name of ["Email me who you are", "LinkedIn", "GitHub"]) {
    await expect(page.locator("main").getByRole("link", { name, exact: true }).first()).toBeInViewport({ ratio: 1 });
  }
  const mail = await page.getByRole("link", { name: "Email me who you are" }).getAttribute("href");
  expect(decodeURIComponent(mail!)).toContain("We met at Codex Community Meetup");
  const [file] = await Promise.all([page.waitForEvent("download"), save.click()]);
  expect(file.suggestedFilename()).toBe("Atishay-Jain.vcf");
  expect(readFileSync((await file.path())!, "utf8")).toContain("NOTE:Met at Codex Community Meetup");
  await page.getByRole("button", { name: "Show a QR code" }).click();
  await expect(page.getByAltText("QR code for atishay.tech/meet")).toBeVisible();
  await page.screenshot({ path: "shots/meet-codex.jpg", type: "jpeg", quality: 70, fullPage: true });
});

test("meet: with no event it says nothing about one", async ({ page }) => {
  await mockNetwork(page);
  await page.clock.setFixedTime(new Date("2027-02-10T10:00:00Z"));
  await page.goto("/meet/");
  await expect(page.getByRole("button", { name: "Save my contact" })).toBeVisible();
  await expect(page.getByText(/We met at/)).toHaveCount(0);
});

test("meet: every app, the clients, ICPC and all four contest sites are there", async ({ page }) => {
  await mockNetwork(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/meet/");
  const shown = page.locator('[data-w="meet-try"] a:visible');
  await expect(shown).toHaveCount(7);
  await expect(shown.first()).toContainText("YES");
  await expect(shown.nth(1)).toContainText("LeetCode Analytics");
  await page.getByText("Show 2 more").click();
  await expect(shown).toHaveCount(9);
  for (const a of await shown.all()) expect(await a.getAttribute("href")).toMatch(/^https:/);
  await expect(page.locator('[data-w="meet-built-for"] a')).toHaveCount(7);
  const order = await page.locator("main section[data-w]").evaluateAll((l) => l.map((e) => e.getAttribute("data-w")));
  expect(order.indexOf("meet-oss")).toBeLessThan(order.indexOf("meet-contests"));
  await expect(page.getByText("Rank 12 at ICPC")).toBeVisible();
  for (const s of ["LeetCode", "Codeforces", "CodeChef", "AtCoder"]) {
    await expect(page.locator('[data-w="meet-contests"]').getByRole("link", { name: new RegExp(s) })).toContainText(/\d{3,4}/);
  }
  await expect(page.locator("nav").getByRole("button", { name: /^(full|flat)$/i })).toHaveCount(0);
});

test("the search hint names a key a Windows keyboard has", async ({ page }) => {
  await mockNetwork(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open command palette" })).toContainText("Ctrl K");
});
