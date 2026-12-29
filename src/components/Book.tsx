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
/** The visitor's own calendar day, "2026-12-30". */
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const long = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

/** One month, weeks from Monday. A day with no free time cannot be pressed. */
function Month({ free, picked, onPick }: { free: Map<string, number>; picked: string; onPick: (k: string) => void }) {
  const keys = [...free.keys()].sort();
  const [at, setAt] = useState(() => (picked || keys[0]).slice(0, 7));
  const [y, m] = at.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const days = new Date(y, m, 0).getDate();
  const blank = (first.getDay() + 6) % 7;
  const move = (n: number) => setAt(key(new Date(y, m - 1 + n, 1)).slice(0, 7));
  const arrow = "grid h-11 w-11 place-items-center rounded-lg border border-[#ffffff66] disabled:border-[var(--line)] disabled:opacity-30";
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-raised)] p-3">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" disabled={at <= keys[0].slice(0, 7)} onClick={() => move(-1)} className={arrow}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M11 4L6 9l5 5" /></svg>
        </button>
        <h2 aria-live="polite" className="text-base font-medium">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
        <button type="button" aria-label="Next month" disabled={at >= keys[keys.length - 1].slice(0, 7)} onClick={() => move(1)} className={arrow}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M7 4l5 5-5 5" /></svg>
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d} aria-hidden="true" className="py-1 text-[0.8125rem] text-[var(--fg-muted)]">{d}</span>)}
        {Array.from({ length: blank }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const k = `${at}-${String(i + 1).padStart(2, "0")}`;
          const n = free.get(k) ?? 0;
          return (
            <button
              key={k}
              type="button"
              disabled={!n}
              aria-pressed={k === picked}
              aria-label={`${long(k)}, ${n ? `${n} free` : "no free time"}`}
              onClick={() => onPick(k)}
              className={`h-11 rounded-lg text-base tabular-nums ${
                k === picked ? "bg-[var(--accent)] font-semibold text-[#06181a]"
                  : n ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                  : "text-[var(--fg-muted)] opacity-40"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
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
      setOnDay((d) => (j.slots.some((s: string) => key(new Date(s)) === d) ? d : j.slots[0] ? key(new Date(j.slots[0])) : ""));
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

  // Boardy books into the same calendar, so a time it takes is gone from here too.
  const boardy = (
    <p className="mt-8 border-t border-[var(--line)] pt-4 text-base text-[var(--fg-muted)]">
      Rather do it by text?{" "}
      <a href="https://cal.boardy.ai/atishyy27" target="_blank" rel="noopener noreferrer" data-track="book:boardy" className="text-[var(--accent)] underline underline-offset-4">Ask Boardy</a>
      , an AI that sets up my calls. It asks for your phone number.
    </p>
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

  const free = new Map<string, number>();
  for (const s of slots) free.set(key(new Date(s)), (free.get(key(new Date(s))) ?? 0) + 1);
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
        <div className="mt-6"><p className="text-base">No free times in the next month.</p>{mail}</div>
      ) : (
        <>
          <div data-w="book-day" className="mt-6">
            <Month free={free} picked={onDay} onPick={(k) => { setOnDay(k); setSlot(""); }} />
          </div>
          <div data-w="book-time" className="mt-6">
            <h2 className="text-base font-medium">{onDay ? long(onDay) : "Time"}</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {slots.filter((s) => key(new Date(s)) === onDay).map((s) => (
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
      {boardy}
    </>
  );
}
