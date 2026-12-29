import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { allProjects, pagedProjects } from "@/content/projects";
import { canEmbed } from "@/lib/embeddable";
import LiveDemos, { type Demo } from "@/components/LiveDemos";
import { otherHackathons } from "@/content/site";
import ProjectExplorer from "@/components/ProjectExplorer";
import InBrowserPreview from "@/components/InBrowserPreview";

export const metadata: Metadata = seo(
  "/projects/",
  "Projects · Atishay Jain",
  "Every built thing: government platforms, client products, institute systems, Chrome extensions, developer tools, hackathon builds and personal projects. Filter by type or domain.",
);

// This was a flat table of text rows. The research that produced that shape was
// about scannability, and it was right about scannability: a row is faster to
// read than a card. It was answering the wrong question. The complaint was never
// that the list was slow to read, it was that a site whose job is to show built
// software showed no software. A row cannot carry a screenshot; a card can.
//
// It then absorbed /work on 22 Oct 2026. /work rendered the same nineteen items
// from the arrays this list is derived from, split across three sections. One
// list of nineteen with a filter beats two lists of nineteen in any order.

export default function ProjectsIndex() {
  const withProof = allProjects.filter((p) => p.links.length > 0).length;
  const demos: Demo[] = allProjects.flatMap((p) => {
    const live = p.links.find((l) => canEmbed(l.href));
    return live ? [{ slug: p.slug, name: p.name, href: live.href }] : [];
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-24 sm:px-8">
      <h1 className="display text-[length:var(--step-display)]">Projects</h1>
      <p className="mt-6 max-w-prose text-[var(--fg-muted)]">
        {allProjects.length} of them: government platforms, client products, institute
        systems, three Chrome extensions, developer tools, hackathon builds and my
        own.{" "}
        {withProof} link to something you can open and check yourself. The rest are
        private client work and say so.
      </p>

      {/* Interactive in-browser live window replacing the duplicate store shelf */}
      <section data-w="app-preview" className="mt-12 hidden sm:block">
        <InBrowserPreview />
      </section>

      <div data-w="live-demos">
        <LiveDemos demos={demos} />
      </div>

      <div data-w="project-list">
        <ProjectExplorer
          projects={allProjects}
          paged={pagedProjects.map((p) => p.slug)}
          otherHackathons={otherHackathons}
        />
      </div>

      <p className="mt-12 text-[length:var(--step-small)] text-[var(--fg-muted)]">
        Every card links to the artifact itself where one exists. Nothing here is a
        mockup. The two Play Store apps show their real screens; a project without a
        screenshot shows a generated cover, not a stand-in for one.
      </p>
    </main>
  );
}
