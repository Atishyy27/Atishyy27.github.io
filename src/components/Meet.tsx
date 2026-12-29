"use client";

import { useEffect, useState } from "react";
import { experience, person } from "@/content/site";
import events from "@/content/meet-events.json";
import { BOOKING_URL } from "@/lib/booking";
import { capture } from "@/lib/posthog";
import { dayText, eventFor, mailTo, vcard, type MeetEvent } from "@/lib/meet";

const job = experience[0];
const social = (label: string) => person.socials.find((s) => s.label === label)!.href;

const CONTACTS = [
  { id: "linkedin", label: "LinkedIn", href: social("LinkedIn") },
  { id: "github", label: "GitHub", href: social("GitHub") },
  { id: "x", label: "X", href: social("X") },
  { id: "resume", label: "Résumé", href: person.resumeHref },
];

const CARD = "rounded-xl border border-[var(--line)] bg-[var(--bg-raised)]";

export default function Meet() {
  // Which event is only known in the browser, so the line keeps its place until then.
  const [ev, setEv] = useState<MeetEvent | null>(null);
  useEffect(() => {
    const found = eventFor(location.search, events, Date.now());
    setEv(found);
    capture("meet_open", { event: found?.slug ?? "" });
  }, []);

  const tapped = (what: string) => capture("meet_tap", { what, event: ev?.slug ?? "" });

  function save() {
    tapped("save");
    const card = vcard({
      name: person.name, title: job.role, org: job.org, email: person.email,
      site: "https://atishay.tech", linkedin: social("LinkedIn"), github: social("GitHub"),
    }, ev);
    const url = URL.createObjectURL(new Blob([card], { type: "text/vcard" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "Atishay-Jain.vcf" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <>
      <div data-w="meet-intro">
        <div className="flex items-center gap-4">
          <img src="/me/atishay.webp" alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-full object-cover" />
          <div className="min-w-0">
            <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{person.name}</h1>
            <p className="mt-1 text-base text-[var(--fg-muted)]">{job.role} at {job.org}</p>
          </div>
        </div>
        <p className="mt-5 min-h-6 text-base text-[var(--accent)]" aria-live="polite">
          {ev ? `We met at ${[ev.name, dayText(ev.day)].filter(Boolean).join(", ")}` : ""}
        </p>
        <p className="mt-2 text-lg leading-snug">
          I build things people can use without signing up for anything.
        </p>
      </div>

      <div data-w="meet-contact" className="mt-6 grid gap-3">
        <button
          type="button"
          onClick={save}
          className="min-h-14 rounded-lg bg-[var(--accent)] px-4 text-lg font-semibold text-[#06181a] active:opacity-80"
        >
          Save my contact
        </button>
        <a
          href={mailTo(person.email, ev)}
          data-track="meet:email"
          onClick={() => tapped("email")}
          className="flex min-h-14 items-center justify-center rounded-lg border border-[var(--accent)] px-4 text-lg font-medium text-[var(--accent)] active:bg-[var(--accent-soft)]"
        >
          Email me who you are
        </a>
        <div className="grid grid-cols-2 gap-3">
          {CONTACTS.map((c) => (
            <a
              key={c.id}
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              data-track={`meet:${c.id}`}
              onClick={() => tapped(c.id)}
              className={`flex min-h-14 items-center justify-center text-base font-medium active:bg-[var(--accent-soft)] ${CARD}`}
            >
              {c.label}
            </a>
          ))}
        </div>
        {BOOKING_URL ? (
          <a
            href={`/meet/book/${ev ? `?e=${ev.slug}` : ""}`}
            data-track="meet:book"
            onClick={() => tapped("book")}
            className={`flex min-h-14 items-center justify-center text-base font-medium active:bg-[var(--accent-soft)] ${CARD}`}
          >
            Book a call with me
          </a>
        ) : null}
      </div>
    </>
  );
}
