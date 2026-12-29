/**
 * Booking for atishay.tech/meet/book, on his own Google Calendar. Free: one
 * Apps Script web app, no server and no key.
 *
 *   GET            free times only, never what the busy ones are
 *   POST (JSON)    books one: checks again, adds the event, Google mails the invite
 *
 * To block time, put anything in the calendar. To cancel or move a meeting,
 * do it in the calendar; Google tells the guest.
 */
var RULES = {
  // Hours in India by weekday, 0 = Sunday. Leave a day out to close it.
  hours: { 0: [15, 19], 1: [16, 19], 2: [16, 19], 3: [16, 19], 4: [16, 19], 5: [16, 19], 6: [15, 19] },
  minutes: 30,
  gap: 10,          // free minutes kept on both sides of anything in the calendar
  noticeHours: 12,
  daysAhead: 14,
  perDay: 3,        // meetings a day, so a shared link cannot fill the week
  newPerDay: 8,     // bookings made in a day, by everybody together
};
var IST = 5.5 * 3600e3, MIN = 60e3, DAY = 86400e3;
var TAG = "booking=folio";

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
  var mine = Calendar.Events.list("primary", { timeMin: from, timeMax: to, singleEvents: true, maxResults: 200, privateExtendedProperty: TAG }).items || [];
  return {
    busy: (busy.busy || []).map(function (b) { return [Date.parse(b.start), Date.parse(b.end)]; }),
    mine: mine.filter(function (e) { return e.start && e.start.dateTime; }),
  };
}
function slotsNow(now, cal) {
  return freeSlots(now, cal.busy, cal.mine.map(function (e) { return Date.parse(e.start.dateTime); }), RULES);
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
    var b = readBooking(JSON.parse(raw));
    if (b.error) return reply({ ok: false, error: b.error });
    if (!lock.tryLock(15000)) return reply({ ok: false, error: "calendar" });

    var now = Date.now(), cal = calendarNow(now);
    if (slotsNow(now, cal).indexOf(b.start) < 0) return reply({ ok: false, error: "taken" });
    var again = cal.mine.some(function (x) { return (x.attendees || []).some(function (a) { return String(a.email).toLowerCase() === b.email; }); });
    if (again) return reply({ ok: false, error: "already" });
    var props = PropertiesService.getScriptProperties(), key = "made-" + new Date(now + IST).toISOString().slice(0, 10);
    var made = Number(props.getProperty(key)) || 0;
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
    props.deleteAllProperties();
    props.setProperty(key, String(made + 1));
    return reply({ ok: true, start: new Date(b.start).toISOString(), meet: ev.hangoutLink || "" });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: "calendar" });
  } finally {
    lock.releaseLock();
  }
}

/** Run once in the editor: Google asks for permission, and the log shows the first free times. */
function setup() {
  var now = Date.now();
  console.log(slotsNow(now, calendarNow(now)).slice(0, 5).map(function (t) { return new Date(t).toString(); }).join("\n"));
}
