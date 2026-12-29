"use client";

import { useCallback, useEffect, useState } from "react";
import { BOOKING_URL } from "@/lib/booking";

type Time = { id: string; start: string; end: string };
type Meeting = Time & { title: string; about: string; answer: string; meet: string };
type Hours = Record<string, [number, number] | null>;
type Status = { open: boolean; hours: Hours; blocks: Time[]; meetings: Meeting[] };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const WHY: Record<string, string> = { key: "This link no longer works. Run setup again and open the new one.", time: "That time does not make sense.", id: "That one is already gone.", hours: "The end has to be after the start." };
const IST = { timeZone: "Asia/Kolkata" } as const;
const clock = (h: number) => (h === 24 ? "12 am" : `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`);
const when = (t: Time) => {
  const d = (s: string) => new Date(s).toLocaleDateString("en-IN", { ...IST, weekday: "short", day: "numeric", month: "short" });
  const c = (s: string) => new Date(s).toLocaleTimeString("en-IN", { ...IST, hour: "numeric", minute: "2-digit" });
  if (Date.parse(t.end) - Date.parse(t.start) === 864e5 && c(t.start) === "12:00 am") return `${d(t.start)}, all day`;
  return `${d(t.start)}, ${c(t.start)} to ${c(t.end)}`;
};
const CARD = "rounded-xl border border-[var(--line)] bg-[var(--bg-raised)] p-4";
const BUTTON = "min-h-12 rounded-lg border border-[#ffffff66] px-3 text-base active:bg-[var(--accent-soft)] disabled:opacity-40";
const SELECT = "min-h-11 rounded-lg border border-[#ffffff66] bg-[var(--bg)] px-2 text-base";

export default function Manage() {
  const [key, setKey] = useState<string | null>(null);
  const [s, setS] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [day, setDay] = useState("");
  const [sure, setSure] = useState("");
  const [hours, setHours] = useState<Hours>({});

  const call = useCallback(async (k: string, body: Record<string, unknown>, done = "") => {
    setBusy(true);
    setNote("");
    try {
      const r = await fetch(BOOKING_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ key: k, ...body }), signal: AbortSignal.timeout(30_000) });
      const j = await r.json();
      if (!j.ok) throw new Error(WHY[j.error] ?? "Google did not accept that.");
      setS(j);
      setHours(j.hours);
      setSure("");
      setNote(done);
    } catch (e) {
      setNote(e instanceof Error && Object.values(WHY).includes(e.message) ? e.message : "Your calendar did not answer. Try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const k = localStorage.getItem("aj-booking-key") ?? "";
    setKey(k);
    if (k && BOOKING_URL) void call(k, { do: "status" });
  }, [call]);

  if (key === "") return <p className="text-base">This page is private. Open it with your own control link.</p>;
  const go = (body: Record<string, unknown>, done: string) => void call(key!, body, done);
  const restOfDay = () => {
    const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
    return { do: "busy", from: new Date().toISOString(), to: new Date(Date.parse(`${today}T00:00:00+05:30`) + 864e5).toISOString() };
  };

  return (
    <div aria-busy={busy}>
      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Booking controls</h1>
      <p role="status" className="mt-2 min-h-6 text-base text-[var(--accent)]">{note || (busy ? "Asking your calendar…" : "")}</p>
      {!s ? (
        note ? <button type="button" className={`mt-4 ${BUTTON}`} onClick={() => go({ do: "status" }, "")}>Try again</button> : null
      ) : (
        <div className="mt-4 grid gap-8">
          <section>
            <h2 className="text-xl font-semibold">{s.open ? "People can book you" : "Booking is off"}</h2>
            <button type="button" disabled={busy} className={`mt-3 w-full ${BUTTON}`} onClick={() => go({ do: "open", on: !s.open }, s.open ? "Booking is off." : "Booking is on.")}>
              {s.open ? "Turn booking off" : "Turn booking on"}
            </button>
          </section>

          <section>
            <h2 className="text-xl font-semibold">I&rsquo;m busy</h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button type="button" disabled={busy} className={BUTTON} onClick={() => go({ do: "busy", minutes: 60 }, "Blocked for 1 hour.")}>1 hour</button>
              <button type="button" disabled={busy} className={BUTTON} onClick={() => go({ do: "busy", minutes: 180 }, "Blocked for 3 hours.")}>3 hours</button>
              <button type="button" disabled={busy} className={BUTTON} onClick={() => go(restOfDay(), "Blocked for the rest of today.")}>Today</button>
            </div>
            <div className="mt-2 flex gap-2">
              <label className="min-w-0 flex-1"><span className="sr-only">Day to block</span><input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={`w-full ${SELECT} min-h-12`} /></label>
              <button type="button" disabled={busy || !day} className={BUTTON} onClick={() => go({ do: "busy", day }, "Blocked that day.")}>Block day</button>
            </div>
            {s.blocks.length ? (
              <ul className="mt-3 grid gap-2">
                {s.blocks.map((b) => (
                  <li key={b.id} className={`flex items-center justify-between gap-3 ${CARD}`}>
                    <span className="text-base">{when(b)}</span>
                    <button type="button" disabled={busy} className="min-h-11 shrink-0 text-base text-[var(--accent)] underline underline-offset-4" onClick={() => go({ do: "free", id: b.id }, "Free again.")}>Free it</button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section>
            <h2 className="text-xl font-semibold">Who is coming</h2>
            {s.meetings.length === 0 ? <p className="mt-2 text-base text-[var(--fg-muted)]">Nobody has booked yet.</p> : (
              <ul className="mt-3 grid gap-2">
                {s.meetings.map((m) => (
                  <li key={m.id} className={CARD}>
                    <p className="text-base font-medium">{m.title}</p>
                    <p className="text-base text-[var(--fg-muted)]">{when(m)}</p>
                    {m.about ? <p className="mt-2 whitespace-pre-line break-words text-base">{m.about}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-x-6">
                      {m.meet ? <a href={m.meet} className="inline-flex min-h-11 items-center text-base text-[var(--accent)] underline underline-offset-4">Join</a> : null}
                      <button type="button" disabled={busy} className="min-h-11 text-base text-[#ff9b8a] underline underline-offset-4" onClick={() => (sure === m.id ? go({ do: "cancel", id: m.id }, "Cancelled. Google told them.") : setSure(m.id))}>
                        {sure === m.id ? `Yes, cancel and tell ${m.title.replace(/ and Atishay$/, "")}` : "Cancel"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="text-xl font-semibold">Weekly hours</h2>
            <ul className="mt-3 grid gap-2">
              {ORDER.map((d) => {
                const h = hours[d];
                const set = (v: [number, number] | null) => setHours({ ...hours, [d]: v });
                return (
                  <li key={d} className="flex min-h-12 items-center justify-between gap-2">
                    <label className="flex min-h-11 items-center gap-3 text-base"><input type="checkbox" checked={Boolean(h)} onChange={(e) => set(e.target.checked ? [10, 22] : null)} className="h-5 w-5" />{DAYS[d]}</label>
                    {h ? (
                      <span className="flex items-center gap-1 text-base">
                        <select aria-label={`${DAYS[d]} from`} value={h[0]} onChange={(e) => set([Number(e.target.value), h[1]])} className={SELECT}>{Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{clock(i)}</option>)}</select>
                        to
                        <select aria-label={`${DAYS[d]} until`} value={h[1]} onChange={(e) => set([h[0], Number(e.target.value)])} className={SELECT}>{Array.from({ length: 24 }, (_, i) => <option key={i} value={i + 1}>{clock(i + 1)}</option>)}</select>
                      </span>
                    ) : <span className="text-base text-[var(--fg-muted)]">Closed</span>}
                  </li>
                );
              })}
            </ul>
            <button type="button" disabled={busy || JSON.stringify(hours) === JSON.stringify(s.hours)} className={`mt-3 w-full ${BUTTON}`} onClick={() => go({ do: "hours", hours }, "Hours saved.")}>Save hours</button>
          </section>
        </div>
      )}
    </div>
  );
}
