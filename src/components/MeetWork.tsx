import { CP } from "@/content/cp";
import { allOrgs } from "@/content/oss";
import { OSS_STATS } from "@/content/oss-stats";
import { allProjects, pagedProjects } from "@/content/projects";
import { experience } from "@/content/site";
import { listings } from "@/content/store";

/**
 * What he does, for somebody he has just met: things they can open on their own
 * phone first, then who he builds for, then contests and open source. Counts
 * and ratings come from the generated files; only the plain one-liners are typed.
 */

type Item = { slug: string; name?: string; line: string; go: string; icon?: string; href?: string };

/** Best first, in his order. */
const OPEN_NOW: Item[] = [
  { slug: "yes-wellness-platform", name: "YES", line: "Wellness app for the Ministry of Ayush, MP", go: "Get" },
  { slug: "leetcode-analytics", line: "The real rating of every LeetCode problem", go: "Add" },
  { slug: "sram", line: "App for the Ministry of Labour, MP", go: "Get" },
  { slug: "sync-lis-and-the-mehfil-jukebox", name: "sync-lis", line: "The same song, at the same moment, with friends", go: "Add" },
  { slug: "ek-awaaz", line: "Speak once, be heard in 24 Indian languages", go: "Open", icon: "/ext/ek-awaaz.svg" },
  { slug: "voice-khata", name: "Voice Khata", line: "Say who owes you, and it keeps the shop’s book", go: "Open", icon: "/ext/voice-khata.svg", href: "https://khata-bolo.vercel.app" },
  { slug: "tripkit", name: "Tripkit", line: "Type a town and see what is open right now", go: "Open", icon: "/ext/tripkit.svg" },
];

const ALSO: Item[] = [
  { slug: "prd-verification-tool", line: "Gets placement PDFs and forms right", go: "Add" },
  { slug: "baithak", name: "Baithak", line: "Meeting notes, with who has to do what", go: "Open" },
];

const BUILT_FOR: Item[] = [
  { slug: "4moral", name: "MoralOne", line: "Community app, client work", go: "" },
  { slug: "genius-solar-services", line: "Company website", go: "" },
  { slug: "davv-incubation-centre", line: "University startup centre", go: "" },
  { slug: "sgsits-incubation-forum", line: "College startup forum", go: "" },
  { slug: "sgsits-techfest-2025", line: "Festival website", go: "" },
  { slug: "gs27", line: "Study material for my college", go: "" },
];

const bySlug = new Map(allProjects.map((p) => [p.slug, p]));
const paged = new Set(pagedProjects.map((p) => p.slug));
const LIVE = /Live|Store/;

function Icon({ slug, name, icon }: { slug: string; name: string; icon?: string }) {
  const src = icon ?? listings.find((l) => l.slug === slug)?.icon;
  const box = "h-14 w-14 shrink-0 rounded-2xl border border-[var(--line)]";
  return src ? (
    <img src={src} alt="" width={56} height={56} loading="lazy" decoding="async" className={`${box} bg-[var(--bg)] object-contain`} />
  ) : (
    <span aria-hidden className={`${box} grid place-items-center bg-[var(--accent-soft)] text-lg font-medium text-[var(--accent)]`}>
      {name.replace(/[^A-Za-z ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("")}
    </span>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h2 className="text-xl font-semibold">{children}</h2>;
const MORE = "mt-3 inline-flex min-h-11 items-center text-base text-[var(--accent)] underline underline-offset-4";
const CARD = "rounded-2xl border border-[var(--line)] bg-[var(--bg-raised)]";

function Row({ it, inside }: { it: Item; inside?: boolean }) {
  const p = bySlug.get(it.slug);
  const name = it.name ?? p?.name ?? it.slug;
  const live = it.href ?? p?.links.find((l) => LIVE.test(l.label))?.href;
  const href = inside && paged.has(it.slug) ? `/projects/${it.slug}/` : live ?? `/projects/${it.slug}/`;
  const users = listings.find((l) => l.slug === it.slug)?.users;
  return (
    <a
      href={href}
      data-track={`meet:${it.slug}`}
      {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex items-center gap-3 p-3 active:bg-[var(--accent-soft)]"
    >
      {inside ? null : <Icon slug={it.slug} name={name} icon={it.icon} />}
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium leading-snug">{name}</span>
        <span className="block text-[0.9375rem] leading-snug text-[var(--fg-muted)]">{it.line}</span>
        {users && !inside ? <span className="block text-sm text-[var(--fg-muted)]">{users}</span> : null}
      </span>
      {it.go ? <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-4 py-2 text-sm font-medium text-[var(--accent)]">{it.go}</span> : null}
    </a>
  );
}

export default function MeetWork() {
  const job = experience[0];
  const cp = Object.fromEntries(CP.profiles.map((p) => [p.site, p]));
  const cf = CP.profiles.find((p) => p.site === "Codeforces")!.raw;
  const lc = CP.profiles.find((p) => p.site === "LeetCode")!.raw;
  const ac = CP.profiles.find((p) => p.site === "AtCoder")!.raw;
  const cc = CP.profiles.find((p) => p.site === "CodeChef")!.raw;
  const contests = [
    { site: "LeetCode", big: "rating" in lc ? lc.rating : "", small: `${cp.LeetCode.rank}, ${"solved" in lc ? lc.solved : ""} solved` },
    { site: "Codeforces", big: "maxRating" in cf ? cf.maxRating : "", small: `best, ${cp.Codeforces.rank}` },
    { site: "CodeChef", big: "maxRating" in cc ? cc.maxRating : "", small: `best, ${cp.CodeChef.rank}` },
    { site: "AtCoder", big: "maxRating" in ac ? ac.maxRating : "", small: "best rating" },
  ];
  const orgs = allOrgs.filter((o) => o.merged > 0).slice(0, 5).map((o) => o.org);

  return (
    <div className="mt-10 grid gap-10">
      <section data-w="meet-try">
        <H>Try what I have made</H>
        <div className={`mt-4 divide-y divide-[var(--line)] ${CARD}`}>
          {OPEN_NOW.map((it) => <Row key={it.slug} it={it} />)}
        </div>
        <details className="mt-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-base text-[var(--accent)] underline underline-offset-4">Show {ALSO.length} more</summary>
          <div className={`mt-2 divide-y divide-[var(--line)] ${CARD}`}>
            {ALSO.map((it) => <Row key={it.slug} it={it} />)}
          </div>
        </details>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">&ldquo;Add&rdquo; is for Chrome on a computer.</p>
      </section>

      <section data-w="meet-job">
        <H>My job now</H>
        <a href="/about/" data-track="meet:job" className={`mt-4 block p-4 active:bg-[var(--accent-soft)] ${CARD}`}>
          <span className="block text-base font-medium">{job.role}, {job.org}</span>
          <span className="mt-1 block text-base leading-snug text-[var(--fg-muted)]">Testing how well speech-to-text hears real Indian speech.</span>
        </a>
      </section>

      <section data-w="meet-built-for">
        <H>Who I have built for</H>
        <div className={`mt-4 divide-y divide-[var(--line)] ${CARD}`}>
          {BUILT_FOR.map((it) => <Row key={it.slug} it={it} inside />)}
        </div>
        <a href="/projects/" data-track="meet:all-projects" className={MORE}>See all {allProjects.length} projects</a>
      </section>

      <section data-w="meet-contests">
        <H>Contests</H>
        <a href="/stats/" data-track="meet:icpc" className={`mt-4 block overflow-hidden active:bg-[var(--accent-soft)] ${CARD}`}>
          <img src="/photos/icpc-2025-01.webp" alt="My team at the ICPC regional in Mysuru" width={960} height={1280} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover object-[50%_60%]" />
          <span className="block p-4">
            <span className="block text-2xl font-semibold tracking-tight">Rank 12 at ICPC</span>
            <span className="mt-1 block text-base leading-snug text-[var(--fg-muted)]">Asia Amritapuri regional 2025, Mysuru site. Four problems solved.</span>
          </span>
        </a>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {contests.map((c) => (
            <a key={c.site} href={cp[c.site].href} target="_blank" rel="noopener noreferrer" data-track={`meet:${c.site.toLowerCase()}`} className={`block p-4 active:bg-[var(--accent-soft)] ${CARD}`}>
              <span className="block text-[0.9375rem] text-[var(--fg-muted)]">{c.site}</span>
              <span className="mt-1 block text-2xl font-semibold tabular-nums tracking-tight">{c.big}</span>
              <span className="block text-sm text-[var(--fg-muted)]">{c.small}</span>
            </a>
          ))}
        </div>
      </section>

      <section data-w="meet-oss">
        <H>Open source</H>
        <a href="/oss/" data-track="meet:oss" className={`mt-4 block p-4 active:bg-[var(--accent-soft)] ${CARD}`}>
          <span className="block text-2xl font-semibold tabular-nums tracking-tight">{OSS_STATS.merged} fixes merged</span>
          <span className="mt-1 block text-base leading-snug text-[var(--fg-muted)]">In projects other people run: {orgs.join(", ")} and more.</span>
        </a>
        <a href="/" data-track="meet:portfolio" className={MORE}>See the full portfolio</a>
      </section>
    </div>
  );
}
