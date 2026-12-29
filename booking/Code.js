/**
 * Booking for atishay.tech/meet/book, on his own Google Calendar. Free: one
 * Apps Script web app, no server and no key.
 *
 *   GET            free times only, never what the busy ones are
 *   POST (JSON)    books one: checks again, adds the event, Google mails the invite
 *
 * To block time, put anything in the calendar, or use atishay.tech/meet/manage.
 *
 *   POST with his key   the same page's API, for a phone shortcut too:
 *     {"key": "...", "do": "status"}
 *     {"key": "...", "do": "busy", "minutes": 60}                 from now
 *     {"key": "...", "do": "busy", "day": "2026-12-30"}           a whole day
 *     {"key": "...", "do": "busy", "from": "<ISO>", "to": "<ISO>"}
 *     {"key": "...", "do": "free", "id": "..."}                   undo a block
 *     {"key": "...", "do": "cancel", "id": "..."}                 a meeting; Google tells the guest
 *     {"key": "...", "do": "hours", "hours": {"0": null, "1": [10, 22], ...}}
 *     {"key": "...", "do": "open", "on": false}                   stop or start all booking
 * The key lives in the script's own properties, never in this file.
 */
var RULES = {
  // Hours in India by weekday, 0 = Sunday. Leave a day out to close it.
  hours: { 0: [10, 22], 1: [10, 22], 2: [10, 22], 3: [10, 22], 4: [10, 22], 5: [10, 22], 6: [10, 22] },
  minutes: 30,
  gap: 10,          // free minutes kept on both sides of anything in the calendar
  noticeHours: 2,
  daysAhead: 30,
  perDay: 6,        // meetings a day, so a shared link cannot fill the week
  newPerDay: 8,     // bookings made in a day, by everybody together
};
var IST = 5.5 * 3600e3, MIN = 60e3, DAY = 86400e3;
var TAG = "booking=folio", BLOCK = "booking=block";

/** Seven weekdays, each null or [from, to] in whole hours, or null when it is not that. */
function readHours(h) {
  var out = {};
  for (var d = 0; d < 7; d++) {
    var v = h && h[d];
    if (v == null) { out[d] = null; continue; }
    if (!(v.length === 2 && v[0] >= 0 && v[1] <= 24 && v[0] < v[1] && v[0] % 1 === 0 && v[1] % 1 === 0)) return null;
    out[d] = [v[0], v[1]];
  }
  return out;
}

/** The time to block, [from, to] in ms, or null. */
function readBlock(p, now) {
  var from, to;
  if (/^\d{4}-\d\d-\d\d$/.test(p.day || "")) { from = Date.parse(p.day + "T00:00:00+05:30"); to = from + DAY; }
  else if (p.minutes) { from = now; to = now + Number(p.minutes) * MIN; }
  else { from = Date.parse(p.from); to = Date.parse(p.to); }
  return from && to && to > from && to - from <= 31 * DAY ? [from, to] : null;
}

function props() { return PropertiesService.getScriptProperties(); }
function rulesNow() {
  var saved = JSON.parse(props().getProperty("hours") || "null"), out = {};
  for (var k in RULES) out[k] = RULES[k];
  if (saved) out.hours = saved;
  if (props().getProperty("open") === "no") out.hours = {};
  return out;
}

function tagged(tag, now) {
  return Calendar.Events.list("primary", {
    timeMin: new Date(now).toISOString(), timeMax: new Date(now + 60 * DAY).toISOString(),
    singleEvents: true, orderBy: "startTime", maxResults: 100, privateExtendedProperty: tag,
  }).items || [];
}

function manage(p) {
  var key = props().getProperty("key"), now = Date.now();
  if (!key || p.key !== key) return { ok: false, error: "key" };
  if (p.do === "busy") {
    var b = readBlock(p, now);
    if (!b) return { ok: false, error: "time" };
    Calendar.Events.insert({
      summary: "Busy", description: "Blocked on atishay.tech/meet/manage",
      start: { dateTime: new Date(b[0]).toISOString() }, end: { dateTime: new Date(b[1]).toISOString() },
      reminders: { useDefault: false }, extendedProperties: { private: { booking: "block" } },
    }, "primary");
  } else if (p.do === "free" || p.do === "cancel") {
    // Only what this script made can be removed through it.
    var mine = tagged(p.do === "free" ? BLOCK : TAG, now).some(function (e) { return e.id === p.id; });
    if (!mine) return { ok: false, error: "id" };
    Calendar.Events.remove("primary", p.id, { sendUpdates: p.do === "cancel" ? "all" : "none" });
  } else if (p.do === "hours") {
    var h = readHours(p.hours);
    if (!h) return { ok: false, error: "hours" };
    props().setProperty("hours", JSON.stringify(h));
  } else if (p.do === "open") {
    props().setProperty("open", p.on ? "yes" : "no");
  } else if (p.do !== "status") return { ok: false, error: "do" };

  var when = function (e) { return { id: e.id, start: e.start.dateTime, end: e.end.dateTime }; };
  return {
    ok: true,
    open: props().getProperty("open") !== "no",
    hours: JSON.parse(props().getProperty("hours") || "null") || RULES.hours,
    blocks: tagged(BLOCK, now).map(when),
    meetings: tagged(TAG, now).map(function (e) {
      var m = when(e), a = (e.attendees || [])[0] || {};
      m.title = e.summary; m.about = e.description || ""; m.answer = a.responseStatus || ""; m.meet = e.hangoutLink || "";
      return m;
    }),
  };
}

/** Free start times, in ms. busy: [[from, to]], booked: start times of meetings made here. No Google calls, so it is tested. */
function freeSlots(now, busy, booked, rules) {
  var out = [], len = rules.minutes * MIN, gap = rules.gap * MIN;
  var midnight = Math.floor((now + IST) / DAY) * DAY - IST;
  for (var d = 0; d <= rules.daysAhead; d++) {
    var day = midnight + d * DAY;
    var hours = rules.hours[new Date(day + IST).getUTCDay()];
    if (!hours) continue;
    var made = booked.filter(function (t) { return t >= day && t < day + DAY; }).length;
    if (made >= rules.perDay) continue;
    for (var t = day + hours[0] * 60 * MIN; t + len <= day + hours[1] * 60 * MIN; t += len) {
      if (t < now + rules.noticeHours * 60 * MIN) continue;
      var clash = busy.some(function (b) { return t < b[1] + gap && t + len > b[0] - gap; });
      if (!clash) out.push(t);
    }
  }
  return out;
}

/** What a visitor sent, cut to size, or the reason it is refused. */
function readBooking(p) {
  var line = function (v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n); };
  if (p.website) return { error: "refused" }; // a field people cannot see
  var b = { name: line(p.name, 80), email: line(p.email, 120).toLowerCase(), about: line(p.about, 300), met: line(p.met, 60), start: Date.parse(p.start) };
  if (!b.name) return { error: "name" };
  if (!/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/.test(b.email)) return { error: "email" };
  if (!b.start) return { error: "start" };
  return b;
}

function calendarNow(now) {
  var from = new Date(now).toISOString(), to = new Date(now + (RULES.daysAhead + 2) * DAY).toISOString();
  var busy = Calendar.Freebusy.query({ timeMin: from, timeMax: to, items: [{ id: "primary" }] }).calendars.primary;
  if (busy.errors) throw new Error("calendar not readable");
  var mine = Calendar.Events.list("primary", { timeMin: from, timeMax: to, singleEvents: true, maxResults: 250, privateExtendedProperty: TAG }).items || [];
  return {
    busy: (busy.busy || []).map(function (b) { return [Date.parse(b.start), Date.parse(b.end)]; }),
    mine: mine.filter(function (e) { return e.start && e.start.dateTime; }),
  };
}
function slotsNow(now, cal) {
  return freeSlots(now, cal.busy, cal.mine.map(function (e) { return Date.parse(e.start.dateTime); }), rulesNow());
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  try {
    var now = Date.now();
    return reply({ ok: true, minutes: RULES.minutes, slots: slotsNow(now, calendarNow(now)).map(function (t) { return new Date(t).toISOString(); }) });
  } catch (e) {
    console.error(e);
    return reply({ ok: false, error: "calendar" });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var raw = (e.postData && e.postData.contents) || "";
    if (raw.length > 4000) return reply({ ok: false, error: "refused" });
    var p = JSON.parse(raw);
    if (p.key) return reply(manage(p));
    var b = readBooking(p);
    if (b.error) return reply({ ok: false, error: b.error });
    if (!lock.tryLock(15000)) return reply({ ok: false, error: "calendar" });

    var now = Date.now(), cal = calendarNow(now);
    if (slotsNow(now, cal).indexOf(b.start) < 0) return reply({ ok: false, error: "taken" });
    var again = cal.mine.some(function (x) { return (x.attendees || []).some(function (a) { return String(a.email).toLowerCase() === b.email; }); });
    if (again) return reply({ ok: false, error: "already" });
    var key = "made-" + new Date(now + IST).toISOString().slice(0, 10);
    var made = Number(props().getProperty(key)) || 0;
    if (made >= RULES.newPerDay) return reply({ ok: false, error: "full" });

    var ev = Calendar.Events.insert({
      summary: b.name + " and Atishay",
      description: [b.about, b.met ? "Met at " + b.met : "", "Booked on atishay.tech/meet"].filter(String).join("\n\n"),
      start: { dateTime: new Date(b.start).toISOString(), timeZone: "Asia/Kolkata" },
      end: { dateTime: new Date(b.start + RULES.minutes * MIN).toISOString(), timeZone: "Asia/Kolkata" },
      attendees: [{ email: b.email, displayName: b.name }],
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }, { method: "popup", minutes: 10 }] },
      extendedProperties: { private: { booking: "folio" } },
      conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: "hangoutsMeet" } } },
    }, "primary", { conferenceDataVersion: 1, sendUpdates: "all" });
    props().getKeys().forEach(function (k) { if (/^made-/.test(k) && k !== key) props().deleteProperty(k); });
    props().setProperty(key, String(made + 1));
    return reply({ ok: true, start: new Date(b.start).toISOString(), meet: ev.hangoutLink || "" });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: "calendar" });
  } finally {
    lock.releaseLock();
  }
}

/** Run once in the editor: Google asks for permission, and the log shows his private control link and the first free times. */
function setup() {
  var now = Date.now();
  if (!props().getProperty("key")) props().setProperty("key", (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 40));
  console.log("Your control page, keep it to yourself:\nhttps://atishay.tech/meet/manage/#k=" + props().getProperty("key"));
  console.log(slotsNow(now, calendarNow(now)).slice(0, 5).map(function (t) { return new Date(t).toString(); }).join("\n"));
}
