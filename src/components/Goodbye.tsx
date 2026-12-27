"use client";

import { useEffect, useRef, useState } from "react";
import { capture } from "@/lib/posthog";

const REASONS = [
  { id: "wrong-ratings", label: "The ratings looked wrong", ask: "Tell me which problem", title: "Wrong rating: " },
  { id: "slow", label: "It slowed LeetCode down", ask: "Tell me which page", title: "Slow on: " },
  { id: "broke", label: "Something broke", ask: "Tell me what broke", title: "Broken: " },
  { id: "not-needed", label: "I didn’t need it", ask: null, title: "" },
] as const;

/** One tap says why. The answer is an event, so there is no form to fill in. */
export default function Goodbye({ slug, issues }: { slug: string; issues: string }) {
  const [picked, setPicked] = useState<(typeof REASONS)[number] | null>(null);
  const thanks = useRef<HTMLDivElement>(null);

  // The buttons are gone after a tap, so focus moves to what replaced them.
  useEffect(() => {
    if (picked) thanks.current?.focus();
  }, [picked]);

  if (picked) {
    return (
      <div ref={thanks} tabIndex={-1} role="status" className="mt-8 min-h-[19rem] outline-none">
        <p className="text-lg">Thanks. That tells me what to fix.</p>
        {picked.ask ? (
          <a
            href={`${issues}?title=${encodeURIComponent(picked.title)}`}
            data-track={`goodbye:issue:${picked.id}`}
            className="mt-2 inline-flex min-h-11 items-center text-base text-[var(--accent)]"
          >
            <span className="underline underline-offset-4">{picked.ask} on GitHub</span>
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-8 min-h-[19rem]">
      <h2 id="why" className="text-lg text-[var(--fg-muted)]">
        What went wrong? One tap is enough.
      </h2>
      <div role="group" aria-labelledby="why" className="mt-4 grid gap-2">
        {REASONS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              const version = new URLSearchParams(location.search).get("v") ?? "unknown";
              capture("extension_removed_reason", { slug, reason: r.id, version: version.slice(0, 20) });
              setPicked(r);
            }}
            className="min-h-12 rounded-lg border border-[#ffffff66] bg-[var(--bg-raised)] px-4 py-2 text-left text-base transition-colors hover:border-[var(--accent)] active:bg-[var(--accent-soft)]"
          >
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
