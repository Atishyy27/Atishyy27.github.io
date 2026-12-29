/**
 * Where we met. atishay.tech/meet shows the event he is at that day, and
 * atishay.tech/meet?e=anything works at once for one that is not in the list.
 * Events are added on the day by scripts/meet-event.mjs, never ahead of it:
 * this file is public, and it would say where he is going to be.
 */
export type MeetEvent = { slug: string; name: string; place?: string; day?: string };

const SLUG = /^[a-z0-9-]{1,32}$/;

/** "2026-12-27" in India, whatever the phone's own clock zone is. */
export const indiaDay = (now: number) => new Date(now + 5.5 * 3600e3).toISOString().slice(0, 10);

export function eventFor(search: string, events: MeetEvent[], now: number): MeetEvent | null {
  const asked = (new URLSearchParams(search).get("e") ?? "").trim().toLowerCase().replace(/\s+/g, "-");
  if (SLUG.test(asked)) {
    return events.find((e) => e.slug === asked) ?? {
      slug: asked,
      name: asked.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" "),
      day: indiaDay(now),
    };
  }
  // The same evening runs past midnight, so yesterday's event still counts until 6 am.
  const today = indiaDay(now);
  const lateNight = indiaDay(now - 6 * 3600e3);
  return events.find((e) => e.day === today) ?? events.find((e) => e.day === lateNight) ?? null;
}

export const dayText = (day?: string) =>
  day ? new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

export function mailTo(email: string, ev: MeetEvent | null): string {
  const where = ev ? ` at ${ev.name}` : "";
  const body = `Hi Atishay,\n\nWe met${where}${ev?.day ? ` on ${dayText(ev.day)}` : ""}. I'm `;
  return `mailto:${email}?subject=${encodeURIComponent(`We met${where}`)}&body=${encodeURIComponent(body)}`;
}

const esc = (s: string) => s.replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");

export function vcard(p: { name: string; title: string; org: string; email: string; site: string; linkedin: string; github: string }, ev: MeetEvent | null): string {
  const [first, ...rest] = p.name.split(" ");
  const note = ev ? `Met at ${[ev.name, ev.place, dayText(ev.day)].filter(Boolean).join(", ")}` : "";
  return [
    "BEGIN:VCARD", "VERSION:3.0",
    `N:${esc(rest.join(" "))};${esc(first)};;;`, `FN:${esc(p.name)}`,
    `ORG:${esc(p.org)}`, `TITLE:${esc(p.title)}`,
    `EMAIL;TYPE=INTERNET:${p.email}`,
    `URL:${p.site}`, `URL:${p.linkedin}`, `URL:${p.github}`,
    ...(note ? [`NOTE:${esc(note)}`] : []),
    "END:VCARD", "",
  ].join("\r\n");
}
