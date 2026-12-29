import test from "node:test";
import assert from "node:assert/strict";
import { IDLE_AFTER_MS, RageTaps, Stopwatch, cleanError, mainWidget, newVisitId, refTag, withSource } from "../../src/lib/visit.ts";

test("the widget filling most of the window gets the second", () => {
  const boxes = [{ name: "a", top: -500, bottom: 200 }, { name: "b", top: 200, bottom: 900 }];
  assert.equal(mainWidget(boxes, 800), "b");
});

test("a widget taller than three windows still counts", () => {
  assert.equal(mainWidget([{ name: "tall", top: -900, bottom: 2400 }], 800), "tall");
});

test("a sliver at the edge is not what somebody is reading", () => {
  assert.equal(mainWidget([{ name: "next", top: 750, bottom: 1600 }], 800), "page");
  assert.equal(mainWidget([{ name: "hidden", top: 0, bottom: 0 }], 800), "page");
});

test("a small widget fully on screen counts", () => {
  assert.equal(mainWidget([{ name: "strip", top: 100, bottom: 150 }], 800), "strip");
});

test("widget times add up to the time on the page, and idle time is kept apart", () => {
  const w = new Stopwatch();
  for (let i = 0; i < 5; i++) w.tick("a", 0);
  w.tick("b", 0);
  w.tick("b", IDLE_AFTER_MS + 1);
  assert.deepEqual(w.take(), { widgets: { a: 5, b: 1 }, secs: 6, idle: 1 });
  assert.equal(w.take(), null);
  assert.equal(w.last, "b");
  assert.deepEqual(w.order, ["a", "b"]);
});

test("only a plain word is taken from a shared link", () => {
  assert.equal(refTag("?ref=Acme-1"), "acme-1");
  assert.equal(refTag("?ref=a@b.co"), "");
  assert.equal(refTag("?ref=<script>"), "");
  assert.equal(refTag("?ref=" + "a".repeat(40)), "");
  assert.equal(refTag(""), "");
  assert.equal(refTag("?utm_source=x&utm_campaign=14prs"), "x-14prs");
  assert.equal(refTag("?ref=acme&utm_source=x"), "acme");
});

test("an error loses links, mails and long numbers, and other people's errors are dropped", () => {
  assert.deepEqual(cleanError("bad https://x.y/z?k=1 for me@x.co 12345", "https://atishay.tech/_next/a.js?v=2", 9), {
    msg: "bad [link] for [mail] #", at: "a.js:9",
  });
  assert.equal(cleanError("Script error."), null);
  assert.equal(cleanError("boom", "chrome-extension://abc/x.js"), null);
});

test("the fourth quick tap on one thing is a rage tap, once", () => {
  const r = new RageTaps();
  assert.deepEqual([0, 200, 400, 600, 800].map((t) => r.tap("x", t)), [false, false, false, true, false]);
  assert.equal(r.tap("y", 900), false);
  assert.deepEqual([0, 3000, 6000, 9000].map((t) => r.tap("slow", 10_000 + t)), [false, false, false, false]);
});

test("his own projects are told the visit came from here, and nobody else's link changes", () => {
  assert.equal(withSource("https://baithak-teal.vercel.app/", "baithak"), "https://baithak-teal.vercel.app/?utm_source=atishay.tech&utm_medium=portfolio&utm_campaign=baithak");
  assert.match(withSource("https://chromewebstore.google.com/detail/x/abc", "LeetCode Analytics"), /utm_campaign=leetcode-analytics$/);
  assert.match(withSource("https://atishay.tech/tripkit/", "tripkit"), /utm_campaign=tripkit$/);
  const play = new URL(withSource("https://play.google.com/store/apps/details?id=in.gov.mp.shree.yes", "YES"));
  assert.equal(play.searchParams.get("id"), "in.gov.mp.shree.yes");
  assert.equal(play.searchParams.get("referrer"), "utm_source=atishay.tech&utm_medium=portfolio&utm_campaign=yes");
  for (const same of ["https://github.com/nasa-gcn/gcn.nasa.gov/pull/3934", "https://linkedin.com/in/atishyy27", "https://evilvercel.app/", "mailto:a@b.co", "/projects/"]) assert.equal(withSource(same, "x"), same);
  assert.equal(withSource("https://a.vercel.app/?utm_source=mine", "x"), "https://a.vercel.app/?utm_source=mine");
});

test("a visit gets an id even where the browser has no crypto.randomUUID", () => {
  const real = globalThis.crypto.randomUUID;
  Object.defineProperty(globalThis.crypto, "randomUUID", { configurable: true, value: undefined });
  try {
    assert.match(newVisitId(), /^v[a-z0-9]{12}$/);
    assert.notEqual(newVisitId(), newVisitId());
  } finally {
    Object.defineProperty(globalThis.crypto, "randomUUID", { configurable: true, value: real });
  }
});
