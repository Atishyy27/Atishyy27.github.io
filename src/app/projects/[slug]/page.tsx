import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { pagedProjects, getProject, CATEGORY_LABEL } from "@/content/projects";
import { entriesForProject, formatDate } from "@/lib/journal";
import LiveEmbed from "@/components/LiveEmbed";
import Shots from "@/components/Shots";
import { SHOTS } from "@/content/shots";
import { canEmbed } from "@/lib/embeddable";
import { Logo } from "@/components/Logo";
import JsonLd, { softwareProject } from "@/components/JsonLd";

export const dynamicParams = false;

export function generateStaticParams() {
  return pagedProjects.map((p) => ({ slug: p.slug }));
}

// What people search for, where the project's own name does not say it.
const TITLE: Record<string, string> = {
  "leetcode-analytics": "LeetCode problem rating extension for Chrome: LeetCode Rating Analytics",
};

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  return seo(`/projects/${slug}/`, TITLE[slug] ?? `${p.name} · Atishay Jain`, TITLE[slug] ? p.blurb : p.story || p.blurb);
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();

  const entries = entriesForProject(p.slug);

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-20 sm:px-8">
      <JsonLd
        data={softwareProject({
          slug: p.slug,
          name: p.name,
          blurb: p.blurb,
          stack: p.stack,
          links: p.links,
          org: p.org,
        })}
      />

      <Link href="/projects/" className="link text-sm">Projects</Link>

      <header className="mt-10">
        <div className="flex items-center gap-3">
          {/* A real app icon where the store serves one, otherwise the favicon
              or monogram chip. The icon is the better mark when it exists
              because it is the artwork the project actually ships under. */}
          {p.image ? (
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg-raised)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.image}
                alt=""
                width={48}
                height={48}
                loading="eager"
                className="h-full w-full object-cover"
              />
            </span>
          ) : (
            <Logo name={p.name} domain={p.domain} size={40} />
          )}
          <p className="text-sm text-[var(--fg-muted)]">
            {CATEGORY_LABEL[p.category]}
            {p.org ? ` · ${p.org}` : ""}
          </p>
        </div>
        <h1 className="display mt-4 text-4xl leading-[1.05] sm:text-5xl">{p.name}</h1>
        {p.story ? <p className="mt-5 text-lg text-[var(--fg-muted)]">{p.story}</p> : null}
      </header>

      <section className="mt-12">
        <h2 className="text-sm font-medium text-[var(--fg-muted)]">What it is</h2>
        {/* Points first, resume-grade. Prose blurb only where points aren't written yet. */}
        {p.points.length > 0 ? (
          <ul className="mt-4 space-y-2.5">
            {p.points.map((pt, i) => (
              <li key={i} className="flex gap-3 leading-relaxed">
                <span className="mt-[0.6rem] h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 leading-relaxed">{p.blurb}</p>
        )}
        {p.countsAsOf ? (
          <p className="mt-3 font-mono text-[10px] tracking-[0.12em] text-[var(--fg-muted)] uppercase">
            counts checked {formatDate(p.countsAsOf)}
          </p>
        ) : null}
      </section>

      {p.links.length > 0 || p.privateNote ? (
        <section className="mt-12">
          <h2 className="text-sm font-medium text-[var(--fg-muted)]">Proof</h2>
          {p.links.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {p.links.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link text-sm"
                  >
                    {l.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {p.privateNote ? (
            <p className="mt-4 text-sm text-[var(--fg-muted)]">{p.privateNote}</p>
          ) : null}

          {/* If the thing is live and its host permits framing, run it here
              rather than only describing it. Only the first embeddable link is
              offered: two frames of the same project is noise. */}
          {(() => {
            const live = p.links.find((l) => canEmbed(l.href));
            return live ? <LiveEmbed href={live.href} name={p.name} /> : null;
          })()}

          {/* Apps that can never be framed get their screens instead. */}
          <Shots shots={SHOTS[p.slug] ?? []} name={p.name} />
        </section>
      ) : null}

      {p.learnt.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-sm font-medium text-[var(--fg-muted)]">What I learnt</h2>
          <div className="mt-4 space-y-2">
            {p.learnt.map((l, i) => (
              <details
                key={i}
                className="group rounded-lg border border-[var(--line)] bg-[var(--bg-raised)] px-4 py-3"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
                  {l.title}
                  <span className="shrink-0 text-lg leading-none text-[var(--fg-muted)] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[var(--fg-muted)]">{l.body}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {entries.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-sm font-medium text-[var(--fg-muted)]">The long version</h2>
          <ul className="mt-4 space-y-2">
            {entries.map((e) => (
              <li key={e.slug}>
                <Link href={`/journal/${e.slug}/`} className="link text-sm">
                  {e.title}
                </Link>
                <span className="ml-3 text-xs text-[var(--fg-muted)]">
                  {formatDate(e.date)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-12 border-t border-[var(--line)] pt-8">
        <h2 className="text-sm font-medium text-[var(--fg-muted)]">Built with</h2>
        <p className="mt-4 font-mono text-sm text-[var(--fg-muted)]">{p.stack.join("  ·  ")}</p>
      </section>
    </main>
  );
}
