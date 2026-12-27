import type { Metadata } from "next";
import Goodbye from "@/components/Goodbye";
import { listings } from "@/content/store";
import { person } from "@/content/site";
import { seo } from "@/lib/seo";

// Chrome opens this page when someone removes the extension (2.1.0 and later).
// It is not in the menu or the sitemap: the only way here is an uninstall.
const listing = listings.find((l) => l.slug === "leetcode-analytics")!;
const social = (label: string) => person.socials.find((s) => s.label === label)!.href;

export const metadata: Metadata = {
  ...seo(
    "/goodbye/leetcode-analytics/",
    "LeetCode Rating Analytics was removed",
    "Tell Atishay what went wrong with the extension."
  ),
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col justify-center px-6 pt-28 sm:px-8">
      <h1 className="display text-4xl leading-[1.1] sm:text-5xl">
        LeetCode Rating Analytics is removed
      </h1>
      <Goodbye
        slug={listing.slug}
        issues="https://github.com/Atishyy27/leetcode-analytics/issues/new"
      />
      <p className="mt-10 text-base">
        Removed it by mistake?{" "}
        <a href={listing.href} data-track="goodbye:add-back" className="text-[var(--accent)] underline underline-offset-4">
          Add it back
        </a>
      </p>
      <div className="mt-12 border-t border-[var(--line)] pt-6 text-sm text-[var(--fg-muted)]">
        <p>I&rsquo;m {person.name}, and I built it.</p>
        <div className="mt-1 flex flex-wrap gap-x-6">
          {[
            ["GitHub", social("GitHub")],
            ["LinkedIn", social("LinkedIn")],
            ["My other work", "/projects/"],
          ].map(([label, href]) => (
            <a key={label} href={href} className="inline-flex min-h-11 items-center">
              <span className="link">{label}</span>
            </a>
          ))}
        </div>
        <p className="mt-4">
          This site counts visits and the reason you tap. It does not know your LeetCode account.
        </p>
      </div>
    </main>
  );
}
