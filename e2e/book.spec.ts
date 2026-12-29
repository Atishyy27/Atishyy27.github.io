import { test, expect, type Page } from "@playwright/test";
import { mockNetwork } from "./helpers";

const SLOTS = ["2027-01-06T10:30:00.000Z", "2027-01-06T11:00:00.000Z", "2027-01-07T10:30:00.000Z"];
async function script(page: Page, answer: (body: Record<string, string>) => object, slots = () => SLOTS) {
  await mockNetwork(page);
  const sent: Record<string, string>[] = [];
  await page.route("https://booking.test/exec", (route) => {
    const q = route.request();
    const headers = { "access-control-allow-origin": "*" };
    if (q.method() === "GET") return route.fulfill({ headers, json: { ok: true, minutes: 30, slots: slots() } });
    sent.push(JSON.parse(q.postData()!));
    return route.fulfill({ headers, json: answer(sent.at(-1)!) });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  return sent;
}
async function fill(page: Page) {
  await page.locator('[data-w="book-time"] button').first().click();
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Your email").fill("asha@x.co");
}
test.use({ timezoneId: "Asia/Kolkata" });

test("from the meet page to a booked call, with the event on it", async ({ page }) => {
  const sent = await script(page, () => ({ ok: true, meet: "https://meet.google.com/abc" }));
  await page.goto("/meet/?e=codex");
  await page.getByRole("link", { name: "Book a call with me" }).click();
  const month = page.locator('[data-w="book-day"]');
  await expect(month.getByRole("heading", { name: "January 2027" })).toBeVisible();
  await expect(month.locator("button[aria-pressed]:not([disabled])")).toHaveCount(2);
  await expect(month.getByRole("button", { name: /Next month/ })).toBeDisabled();
  await month.getByRole("button", { name: /7 January, 1 free/ }).click();
  await expect(page.locator('[data-w="book-time"] button')).toHaveCount(1);
  await month.getByRole("button", { name: /6 January, 2 free/ }).click();
  await expect(page.getByRole("button", { name: "Pick a time first" })).toBeDisabled();
  await fill(page);
  await page.screenshot({ path: "shots/book.jpg", type: "jpeg", quality: 70, fullPage: true });
  await page.getByRole("button", { name: /^Book / }).click();
  await expect(page.getByRole("heading", { name: /Booked for Wed.*4:00/ })).toBeFocused();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ name: "Asha", email: "asha@x.co", start: SLOTS[0], met: "Codex Community Meetup", website: "" });
});

test("a time that was just taken is said so, dropped, and what was typed stays", async ({ page }) => {
  let taken = false;
  await script(page, () => { taken = true; return { ok: false, error: "taken" }; }, () => (taken ? SLOTS.slice(1) : SLOTS));
  await page.goto("/meet/book/");
  await fill(page);
  await page.getByRole("button", { name: /^Book / }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(/just took that time/);
  await expect(page.locator('[data-w="book-time"] button')).toHaveCount(1);
  await expect(page.getByLabel("Your name")).toHaveValue("Asha");
});

test("a calendar that does not answer, or has no time, offers mail", async ({ page }) => {
  await script(page, () => ({}), () => []);
  await page.goto("/meet/book/");
  await expect(page.getByText("No free times in the next month.")).toBeVisible();
  await page.route("https://booking.test/exec", (r) => r.abort());
  await page.reload();
  await expect(page.locator("main").getByRole("alert")).toHaveText(/not answering/);
  await expect(page.getByRole("link", { name: "Email me instead" })).toBeVisible();
});
