import { CP } from "@/content/cp";
import { OSS_STATS } from "@/content/oss-stats";
import { allProjects } from "@/content/projects";
import { experience } from "@/content/site";
import { listings } from "@/content/store";
import RepoLogo from "./RepoLogo";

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

const BUILT_FOR = [
  { slug: "sgsits-techfest-2025", name: "Aarohan, SGSITS Techfest", line: "In Hindi and English, for a launch day that could not move.", cover: true },
  { slug: "genius-solar-services", name: "Genius Solar", line: "A solar company’s site, built to get people to ask for a quote.", cover: true },
  { slug: "davv-incubation-centre", name: "DAVV Incubation Centre", line: "The university’s startup centre, which its staff edit themselves.", cover: true },
  { slug: "sgsits-incubation-forum", name: "SGSITS Incubation Forum", line: "Where my college’s startups apply for space and support.", cover: true },
  { slug: "4moral", name: "MoralOne", line: "A community app with live chat and orders. I also ran its security check before launch.", cover: false },
  { slug: "pf-management-system", name: "Provident fund books", line: "For my college’s finance office, with a record of every change.", cover: false },
];

/** Merged, and picked because a person who does not code can see the point. */
const FIXED = [
  { owner: "nasa-gcn", name: "NASA’s space alerts", line: "One giant subject line can no longer slow it down", href: "https://github.com/nasa-gcn/gcn.nasa.gov/pull/3934" },
  { owner: "kiwix", name: "Kiwix, offline Wikipedia", line: "Previews open for titles with a question mark", href: "https://github.com/kiwix/kiwix-js/pull/1602" },
  { owner: "igrigorik", name: "Video Speed Controller", line: "Shortcuts keep working after you touch the slider", href: "https://github.com/igrigorik/videospeed/pull/1703" },
];

const bySlug = new Map(allProjects.map((p) => [p.slug, p]));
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

function Row({ it }: { it: Item }) {
  const p = bySlug.get(it.slug);
  const name = it.name ?? p?.name ?? it.slug;
  const live = it.href ?? p?.links.find((l) => LIVE.test(l.label))?.href;
  const href = live ?? `/projects/${it.slug}/`;
  const users = listings.find((l) => l.slug === it.slug)?.users;
  return (
    <a
      href={href}
      data-track={`meet:${it.slug}`}
      {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex items-center gap-3 p-3 active:bg-[var(--accent-soft)]"
    >
      <Icon slug={it.slug} name={name} icon={it.icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium leading-snug">{name}</span>
        <span className="block text-[0.9375rem] leading-snug text-[var(--fg-muted)]">{it.line}</span>
        {users ? <span className="block text-sm text-[var(--fg-muted)]">{users}</span> : null}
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
        <div className="deck mt-4 grid gap-3 [--edge:1.25rem]">
          {BUILT_FOR.map((b) => (
            <a key={b.slug} href={`/projects/${b.slug}/`} data-track={`meet:${b.slug}`} className={`block overflow-hidden active:bg-[var(--accent-soft)] ${CARD}`}>
              {b.cover ? (
                <img src={`/covers/${b.slug}.webp`} alt={`${b.name}, home page`} width={900} height={675} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover object-top" />
              ) : (
                <span aria-hidden className="grid aspect-[16/10] w-full place-items-center bg-[var(--accent-soft)] px-6 text-center text-2xl font-semibold leading-tight tracking-tight text-[var(--accent)]">{b.name}</span>
              )}
              <span className="block p-4">
                <span className="block text-lg font-medium leading-snug">{b.name}</span>
                <span className="mt-1 block text-base leading-snug text-[var(--fg-muted)]">{b.line}</span>
              </span>
            </a>
          ))}
        </div>
        <a href="/projects/" data-track="meet:all-projects" className={MORE}>See all {allProjects.length} projects</a>
      </section>

      <section data-w="meet-oss">
        <H>Open source</H>
        <p className="mt-2 text-base leading-snug text-[var(--fg-muted)]">{OSS_STATS.merged} of my fixes are merged in software other people run. Three you can picture:</p>
        <div className={`mt-4 divide-y divide-[var(--line)] ${CARD}`}>
          {FIXED.map((f) => (
            <a key={f.owner} href={f.href} target="_blank" rel="noopener noreferrer" data-track={`meet:fix:${f.owner}`} className="flex items-center gap-3 p-3 active:bg-[var(--accent-soft)]">
              <RepoLogo owner={f.owner} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium leading-snug">{f.name}</span>
                <span className="block text-[0.9375rem] leading-snug text-[var(--fg-muted)]">{f.line}</span>
              </span>
            </a>
          ))}
        </div>
        <a href="/oss/" data-track="meet:oss" className={MORE}>See all {OSS_STATS.merged}</a>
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

      <a href="/" data-track="meet:portfolio" className={MORE.replace("mt-3 ", "")}>See the full portfolio</a>
    </div>
  );
}
