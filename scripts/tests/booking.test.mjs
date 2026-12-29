import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const box = {};
vm.runInNewContext(readFileSync(new URL("../../booking/Code.js", import.meta.url), "utf8") + ";this.f = freeSlots; this.r = readBooking; this.R = RULES; this.h = readHours; this.b = readBlock;", box);
const at = (s) => Date.parse(s + "+05:30");
// Fixed here, so changing his hours does not break the arithmetic being tested.
const rules = { ...box.R, hours: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [16, 19]])), perDay: 3, noticeHours: 0, daysAhead: 0 };
const show = (l) => [...l].map((t) => new Date(t + 5.5 * 3600e3).toISOString().slice(11, 16));
const WED = "2026-12-30T10:00:00";

test("a free Wednesday gives six half hours from 4 to 7 in India", () => {
  assert.deepEqual(show(box.f(at(WED), [], [], rules)), ["16:00", "16:30", "17:00", "17:30", "18:00", "18:30"]);
});

test("anything in the calendar closes its time and ten minutes around it", () => {
  const busy = [[at("2026-12-30T17:00:00"), at("2026-12-30T17:30:00")]];
  assert.deepEqual(show(box.f(at(WED), busy, [], rules)), ["16:00", "18:00", "18:30"]);
});

test("three meetings close the day, and the next day stays open", () => {
  const booked = ["16:00", "17:00", "18:00"].map((h) => at(`2026-12-30T${h}:00`));
  assert.deepEqual(show(box.f(at(WED), [], booked, rules)), []);
  assert.equal(box.f(at(WED), [], booked, { ...rules, daysAhead: 1 }).length, 6);
});

test("notice is kept, and just after midnight in India is already the new day", () => {
  assert.deepEqual(show(box.f(at("2026-12-30T05:00:00"), [], [], { ...rules, noticeHours: 12 })), ["17:00", "17:30", "18:00", "18:30"]);
  const l = box.f(at("2026-12-31T00:30:00"), [], [], rules);
  assert.equal(new Date(l[0] + 5.5 * 3600e3).toISOString().slice(0, 10), "2026-12-31");
});

test("a booking is cleaned, and bad ones are refused", () => {
  const ok = { name: " A\n<b>B ", email: "Me@X.co", start: "2026-12-30T10:30:00Z", about: "x".repeat(900) };
  const b = box.r(ok);
  assert.equal(b.name, "A b B");
  assert.equal(b.email, "me@x.co");
  assert.equal(b.about.length, 300);
  assert.equal(box.r({ ...ok, email: "a@b.co,c@d.co" }).error, "email");
  assert.equal(box.r({ ...ok, name: "" }).error, "name");
  assert.equal(box.r({ ...ok, start: "soon" }).error, "start");
  assert.equal(box.r({ ...ok, website: "spam" }).error, "refused");
});

test("hours are seven days of whole hours, or refused", () => {
  assert.equal(JSON.stringify(box.h({ 1: [10, 22] })), '{"0":null,"1":[10,22],"2":null,"3":null,"4":null,"5":null,"6":null}');
  for (const bad of [[22, 10], [10, 25], [9.5, 12], [10]]) assert.equal(box.h({ 1: bad }), null);
});

test("a block is minutes from now, a day in India, or two times, and never longer than a month", () => {
  const now = at(WED);
  assert.deepEqual([...box.b({ minutes: 60 }, now)], [now, now + 3600e3]);
  assert.deepEqual([...box.b({ day: "2026-12-31" }, now)], [at("2026-12-31T00:00:00"), at("2027-01-01T00:00:00")]);
  assert.equal(box.b({ from: "2026-12-31T10:00:00Z", to: "2026-12-31T09:00:00Z" }, now), null);
  assert.equal(box.b({ minutes: 60 * 24 * 60 }, now), null);
  assert.equal(box.b({}, now), null);
});
