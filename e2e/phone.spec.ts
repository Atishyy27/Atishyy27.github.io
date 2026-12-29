import { test, expect } from "@playwright/test";
import { mockNetwork } from "./helpers";

const PAGES = ["/", "/projects/", "/oss/", "/stats/", "/writing/", "/about/", "/meet/"];
for (const width of [320, 390]) {
  for (const path of PAGES) {
    test(`${width} px: ${path} fits the screen`, async ({ page }) => {
      await mockNetwork(page);
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      await page.waitForTimeout(800);
      // Lazy pictures load as they come near, so the photo of the page needs one pass down it.
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      const found = await page.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const clipped = (el: Element | null): boolean => {
          for (let p = el?.parentElement; p; p = p.parentElement) {
            if (p !== document.body && /auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true;
          }
          return false;
        };
        const wide = [...document.querySelectorAll("main *, nav *, footer *")]
          .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > W + 1 || r.left < -1) && !clipped(e); })
          .slice(0, 6).map((e) => `${e.tagName}.${String((e as HTMLElement).className).slice(0, 60)} "${e.textContent?.trim().slice(0, 30)}"`);
        const tiny = [...document.querySelectorAll("main *")].filter((e) => {
          const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
          return own && parseFloat(getComputedStyle(e).fontSize) < 12 && e.getBoundingClientRect().height > 0;
        }).length;
        return { wide, tiny, tall: Math.round(document.documentElement.scrollHeight / 844) };
      });
      console.log(`PHONE ${width} ${path} screens=${found.tall} tinyText=${found.tiny} wide=${JSON.stringify(found.wide)}`);
      if (width === 390) await page.screenshot({ path: `shots/phone${path.replace(/\//g, "-")}.jpg`, type: "jpeg", quality: 60, fullPage: true });
      const cards = await page.locator(".project-card:visible").evaluateAll((c) => c.map((e) => Math.round(e.getBoundingClientRect().height)));
      if (cards.length) expect(Math.max(...cards), "tallest project card").toBeLessThanOrEqual(220);
      expect(found.wide).toEqual([]);
      expect(found.tiny, "text under 12 px").toBe(0);
      if (path === "/" && width === 390) expect(found.tall, "screens to scroll on the home page").toBeLessThanOrEqual(12);
    });
  }
}
