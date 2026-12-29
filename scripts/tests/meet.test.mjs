import test from "node:test";
import assert from "node:assert/strict";
import { eventFor, mailTo, vcard } from "../../src/lib/meet.ts";

const list = [{ slug: "codex", name: "Codex Community Meetup", place: "Bengaluru", day: "2026-12-27" }];
const at = (s) => Date.parse(s);

test("the event of the day shows by itself, until 6 the next morning in India", () => {
  assert.equal(eventFor("", list, at("2026-12-27T15:00:00+05:30"))?.slug, "codex");
  assert.equal(eventFor("", list, at("2026-12-28T01:00:00+05:30"))?.slug, "codex");
  assert.equal(eventFor("", list, at("2026-12-28T09:00:00+05:30")), null);
});

test("a named link wins, and a name that is not in the list still works", () => {
  assert.equal(eventFor("?e=codex", list, at("2027-03-01T10:00:00+05:30"))?.day, "2026-12-27");
  assert.deepEqual(eventFor("?e=Dev Fest", list, at("2027-03-01T10:00:00+05:30")), { slug: "dev-fest", name: "Dev Fest", day: "2027-03-01" });
  assert.equal(eventFor("?e=<b>x", list, at("2027-03-01T10:00:00+05:30")), null);
});

test("the mail and the contact both remember where we met", () => {
  const m = decodeURIComponent(mailTo("a@b.co", list[0]));
  assert.match(m, /subject=We met at Codex Community Meetup/);
  assert.match(m, /on 27 Dec 2026/);
  const p = { name: "Atishay Jain", title: "T", org: "O, Inc", email: "a@b.co", site: "s", linkedin: "l", github: "g" };
  assert.match(vcard(p, list[0]), /NOTE:Met at Codex Community Meetup\\, Bengaluru\\, 27 Dec 2026\r\n/);
  assert.match(vcard(p, null), /ORG:O\\, Inc\r\n/);
  assert.doesNotMatch(vcard(p, null), /NOTE/);
});
