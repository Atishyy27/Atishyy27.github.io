import { test, expect } from "@playwright/test";
import { mockNetwork } from "./helpers";

const KEY = "abcdef0123456789abcdef0123456789abcdef01";

test("his controls: the key leaves the address, nothing is tracked, and each button does its thing", async ({ page }) => {
  await mockNetwork(page);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url() + (r.url().includes("posthog") ? r.postData() ?? "" : "")));
  const sent: Record<string, unknown>[] = [];
  const state = {
    ok: true, open: true, hours: { 0: null, 1: [10, 22], 2: [10, 22], 3: [10, 22], 4: [10, 22], 5: [10, 22], 6: [10, 22] },
    blocks: [] as object[],
    meetings: [{ id: "m1", title: "Asha and Atishay", start: "2027-01-06T10:30:00Z", end: "2027-01-06T11:00:00Z", about: "Met at Codex", answer: "accepted", meet: "https://meet.google.com/abc" }] as object[],
  };
  await page.route("https://booking.test/exec", (route) => {
    const b = JSON.parse(route.request().postData()!);
    sent.push(b);
    if (b.do === "busy") state.blocks = [{ id: "b1", start: "2026-12-30T18:30:00Z", end: "2026-12-31T18:30:00Z" }];
    if (b.do === "cancel") state.meetings = [];
    return route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: b.key === KEY ? state : { ok: false, error: "key" } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/meet/manage/#k=${KEY}`);
  await expect(page.getByRole("heading", { name: "People can book you" })).toBeVisible();
  expect(page.url()).not.toContain(KEY);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  await page.getByLabel("Day to block").fill("2026-12-31");
  await page.getByRole("button", { name: "Block day" }).click();
  await expect(page.getByText("Thu, 31 Dec, all day")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ do: "busy", day: "2026-12-31" });

  await page.getByLabel("Monday from").selectOption("14");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Hours saved.")).toBeVisible();
  expect((sent.at(-1) as { hours: Record<string, number[]> }).hours["1"]).toEqual([14, 22]);
  await page.screenshot({ path: "shots/manage.jpg", type: "jpeg", quality: 70, fullPage: true });

  const before = sent.length;
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(sent.length, "the first press only asks").toBe(before);
  await page.getByRole("button", { name: "Yes, cancel and tell Asha" }).click();
  await expect(page.getByText("Nobody has booked yet.")).toBeVisible();

  await page.waitForTimeout(3500);
  expect(asked.filter((u) => u.includes("posthog"))).toEqual([]);
  expect(asked.join("\n")).not.toContain(KEY);
});

test("without the key it shows nothing", async ({ page }) => {
  await mockNetwork(page);
  await page.goto("/meet/manage/");
  await expect(page.getByText("This page is private.")).toBeVisible();
});
