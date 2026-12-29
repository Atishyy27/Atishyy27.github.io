"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { person } from "@/content/site";
import events from "@/content/meet-events.json";
import { BOOKING_URL } from "@/lib/booking";
import { capture } from "@/lib/posthog";
import { eventFor, mailTo } from "@/lib/meet";

type State = "loading" | "ready" | "failed" | "sending" | "done";
const WHY: Record<string, string> = {
  taken: "Somebody just took that time. Pick another one.",
  already: "You already have a call booked with me. Check your mail for the invite.",
  full: "Too many calls were booked today. Try again tomorrow, or email me.",
  name: "Add your name.",
  email: "That email does not look right. The invite goes there.",
};
const FIELD = "mt-1 block min-h-12 w-full rounded-lg border border-[#ffffff66] bg-[var(--bg-raised)] px-3 py-2 text-base";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function Book() {
  const [state, setState] = useState<State>("loading");
  const [slots, setSlots] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(30);
  const [onDay, setOnDay] = useState("");
  const [slot, setSlot] = useState("");
  const [error, setError] = useState("");
  const [zone, setZone] = useState("");
  const [meet, setMeet] = useState("");
  const done = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(BOOKING_URL, { signal: AbortSignal.timeout(20_000) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error);
      setSlots(j.slots);
      setMinutes(j.minutes);
      setOnDay((d) => (j.slots.some((s: string) => day(s) === d) ? d : j.slots[0] ? day(j.slots[0]) : ""));
      setState("ready");
    } catch {
      setState("failed");
    }
  }, []);

  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " "));
    if (BOOKING_URL) void load();
    else setState("failed");
  }, [load]);
  useEffect(() => { if (state === "done") done.current?.focus(); }, [state]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      // Plain text, so the browser sends it without asking the script first: Apps Script cannot answer that question.
      const r = await fetch(BOOKING_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ ...Object.fromEntries(f), start: slot, met: eventFor(location.search, events, Date.now())?.name ?? "" }),
        signal: AbortSignal.timeout(30_000),
      });
      const j = await r.json();
      capture("meet_booking", { ok: j.ok, why: j.error ?? "" });
      if (j.ok) {
        setMeet(j.meet);
        setState("done");
        return;
      }
      setError(WHY[j.error] ?? "That did not work. Email me instead, and I will set it up.");
      if (j.error === "taken") { setSlot(""); await load(); }
      setState("ready");
    } catch {
      // It may have gone through, so nobody is told to try again blindly.
      setError("I could not confirm that. Check your mail for an invite before you try again.");
      setState("ready");
    }
  }

  const mail = (
    <a href={mailTo(person.email, null)} className="mt-4 inline-flex min-h-11 items-center text-base text-[var(--accent)] underline underline-offset-4">
      Email me instead
    </a>
  );

  if (state === "done") {
    return (
      <div data-w="book-done">
        <h1 ref={done} tabIndex={-1} className="text-[1.75rem] font-semibold leading-tight outline-none">Booked for {day(slot)}, {time(slot)}</h1>
        <p className="mt-3 text-base text-[var(--fg-muted)]">The invite is in your mail. To move or cancel, reply to it there.</p>
        {meet ? <a href={meet} className="mt-4 inline-flex min-h-11 items-center break-all text-base text-[var(--accent)] underline underline-offset-4">{meet.replace("https://", "")}</a> : null}
      </div>
    );
  }

  const days = [...new Set(slots.map(day))];
  return (
    <>
      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Book a call with me</h1>
      <p className="mt-2 text-base text-[var(--fg-muted)]">{minutes} minutes on Google Meet.{zone ? ` Times are in your time zone, ${zone}.` : ""}</p>

      {state === "loading" ? (
        <div role="status" className="mt-6">
          <span className="sr-only">Loading free times</span>
          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => <div key={i} className="h-12 rounded-lg bg-[var(--bg-raised)]" />)}
          </div>
        </div>
      ) : state === "failed" ? (
        <div className="mt-6"><p role="alert" className="text-base">My calendar is not answering right now.</p>{mail}</div>
      ) : slots.length === 0 ? (
        <div className="mt-6"><p className="text-base">No free times in the next two weeks.</p>{mail}</div>
      ) : (
        <>
          <div data-w="book-day" className="mt-6">
            <h2 className="text-base font-medium">Day</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {days.map((d) => (
                <button key={d} type="button" aria-pressed={d === onDay} onClick={() => { setOnDay(d); setSlot(""); }} className={`min-h-12 rounded-lg border px-1 text-sm ${d === onDay ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[#ffffff66]"}`}>{d}</button>
              ))}
            </div>
          </div>
          <div data-w="book-time" className="mt-6">
            <h2 className="text-base font-medium">Time</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {slots.filter((s) => day(s) === onDay).map((s) => (
                <button key={s} type="button" aria-pressed={s === slot} onClick={() => setSlot(s)} className={`min-h-12 rounded-lg border px-1 text-sm ${s === slot ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[#ffffff66]"}`}>{time(s)}</button>
              ))}
            </div>
          </div>
          <form data-w="book-form" onSubmit={submit} className="ph-no-capture mt-6 grid gap-4">
            <label className="block text-base">Your name<input name="name" required maxLength={80} autoComplete="name" className={FIELD} /></label>
            <label className="block text-base">Your email<input name="email" type="email" required maxLength={120} autoComplete="email" className={FIELD} /></label>
            <label className="block text-base">What should we talk about?<textarea name="about" rows={2} maxLength={300} className={FIELD} /></label>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px" />
            {error ? <p role="alert" className="text-base text-[#ff9b8a]">{error}</p> : null}
            <button type="submit" disabled={!slot || state === "sending"} className="min-h-14 rounded-lg bg-[var(--accent)] px-4 text-lg font-semibold text-[#06181a] disabled:bg-[var(--bg-raised)] disabled:text-[var(--fg-muted)]">
              {state === "sending" ? "Booking…" : slot ? `Book ${day(slot)}, ${time(slot)}` : "Pick a time first"}
            </button>
          </form>
        </>
      )}
    </>
  );
}
