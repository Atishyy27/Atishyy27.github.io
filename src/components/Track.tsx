"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track as toSupabase } from "@/lib/analytics";
import { capture, posthogEnabled, visitInfo } from "@/lib/posthog";
import { RageTaps, Stopwatch, cleanError, mainWidget, refTag, withSource, type Box } from "@/lib/visit";

/**
 * The visit log: where a visitor came from, how long each widget held them,
 * what they pressed, when they left the tab and came back, and
 * what broke. scripts/visits.mjs prints it.
 *
 * Until 29 Dec 2026 this watched only the sections of the first page opened,
 * and a section taller than two windows never counted. It now looks at the
 * whole screen once a second, on every page.
 *
 * Never what somebody types.
 */
const watch = new Stopwatch();
const rage = new RageTaps();
let page = "";
let pageAt = 0;
let deepest = 0;
let step = 0;
let lastInput = 0;

const store = (kind: "localStorage" | "sessionStorage", key: string, value?: string) => {
  try {
    if (value !== undefined) window[kind].setItem(key, value);
    return window[kind].getItem(key) ?? "";
  } catch {
    return value ?? "";
  }
};

let visit = "";
let from = "";
function log(event: string, props: Record<string, unknown> = {}, now = false) {
  const all = { visit, step: ++step, from, page, ...props };
  capture(event, all, now);
  if (!now) return;
  // What is sent while a page closes does not always arrive (measured on the live site, 29 Dec 2026).
  // It is kept here too and sent again by the next page. scripts/visits.mjs drops the second copy by its step.
  try {
    const kept = JSON.parse(store("localStorage", "aj-outbox") || "[]") as unknown[];
    store("localStorage", "aj-outbox", JSON.stringify([...kept.slice(-19), [event, all, Date.now()]]));
  } catch { /* storage is off or full */ }
}

function sendKept() {
  try {
    const kept = JSON.parse(store("localStorage", "aj-outbox") || "[]") as [string, Record<string, unknown>, number][];
    store("localStorage", "aj-outbox", "[]");
    for (const [event, props, at] of kept) capture(event, { ...props, resent: true }, false, new Date(at));
  } catch { /* nothing kept */ }
}

const SELECTOR = "[data-w], section[id], footer";
const nameOf = (el: Element) => el.getAttribute("data-w") || el.id || el.tagName.toLowerCase();

function boxes(): Box[] {
  return [...document.querySelectorAll(SELECTOR)]
    .filter((el) => !el.querySelector(SELECTOR)) // the inner one is the widget
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { name: nameOf(el), top: r.top, bottom: r.bottom };
    });
}

function flush(now = false) {
  const t = watch.take();
  if (!t) return;
  log("widget_time", { widgets: JSON.stringify(t.widgets), secs: t.secs, idle: t.idle }, now);
  for (const [w, s] of Object.entries(t.widgets)) toSupabase({ type: "dwell", target: w, ms: Math.round(s * 1000) });
}

/** "page_left" for a move inside the site, "page_hidden" when it may be the last we hear. */
function closePage(event: "page_left" | "page_hidden", now = false) {
  if (!page) return;
  flush(now);
  log(event, {
    secs: Math.round((performance.now() - pageAt) / 1000),
    scroll_pct: deepest,
    last_widget: watch.last,
    order: watch.order.join(" > ").slice(0, 300),
  }, now);
}

/** What was pressed: its own label for a control, where it goes for a link. */
function pressed(el: HTMLElement) {
  const box = el.closest(SELECTOR);
  const label = el.getAttribute("data-track") || el.getAttribute("aria-label") || el.textContent?.trim().replace(/\s+/g, " ") || el.tagName;
  return { widget: box ? nameOf(box) : "page", what: label.slice(0, 60) };
}

export default function Track() {
  const path = usePathname() ?? "";

  // Runs once for the whole visit.
  useEffect(() => {
    if (!posthogEnabled) return;
    const fresh = !store("sessionStorage", "aj-visit");
    visit = store("sessionStorage", "aj-visit") || store("sessionStorage", "aj-visit", `v${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`);
    step = Number(store("sessionStorage", "aj-step")) || 0;
    const tag = refTag(location.search);
    from = tag || store("localStorage", "aj-from");
    if (tag) store("localStorage", "aj-from", tag);
    lastInput = performance.now();
    Object.assign(visitInfo, { visit, from });
    sendKept();

    if (fresh) {
      const nth = (Number(store("localStorage", "aj-visits")) || 0) + 1;
      store("localStorage", "aj-visits", String(nth));
      let site = "";
      try { site = new URL(document.referrer).host; } catch { /* typed in, or hidden by the other site */ }
      page = location.pathname;
      log("visit_start", {
        nth,
        site: site === location.host ? "" : site,
        touch: matchMedia("(pointer: coarse)").matches,
        w: innerWidth,
        h: innerHeight,
      });
      page = "";
    }

    let real = Boolean(store("sessionStorage", "aj-real"));
    const input = () => {
      lastInput = performance.now();
      if (real) return;
      real = true;
      store("sessionStorage", "aj-real", "1");
      log("visit_real"); // a hand on it: what separates people from crawlers
    };
    const inputs = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    inputs.forEach((e) => addEventListener(e, input, { passive: true, capture: true }));

    let at = performance.now();
    const second = setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - at) / 1000, 2); // a sleeping laptop is not a reader
      at = now;
      if (document.hidden) return;
      watch.tick(mainWidget(boxes(), innerHeight), now - lastInput, dt);
      const tall = document.documentElement.scrollHeight;
      deepest = Math.max(deepest, Math.min(100, Math.round((100 * (scrollY + innerHeight)) / tall)));
    }, 1000);
    const half = setInterval(() => flush(), 10_000);

    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.("a, button, summary, [data-track], [role=button]") as HTMLElement | null;
      if (!el) return;
      const p = pressed(el);
      if (rage.tap(p.widget + p.what, performance.now())) log("rage_tap", p);
      const href = el.getAttribute("href");
      if (href && el instanceof HTMLAnchorElement) {
        // Tagged at the click, so every link on the site is covered and the page itself stays clean.
        const own = location.pathname.match(/^\/projects\/([^/]+)/)?.[1];
        const card = el.closest(".project-card")?.querySelector("h2")?.textContent;
        const tagged = withSource(el.href, own ?? card ?? p.widget);
        if (tagged !== el.href) el.href = tagged;
      }
      if (!href) {
        log("control_click", { ...p, on: el.getAttribute("aria-pressed") });
        return;
      }
      const outbound = /^https?:/.test(href) && !href.startsWith(location.origin);
      toSupabase({ type: "click", target: href });
      log("link_click", { ...p, target: href.slice(0, 200), outbound }, outbound || href.endsWith(".pdf") || href.startsWith("mailto:"));
    };
    document.addEventListener("click", onClick, { capture: true });
    const onMiddle = (e: MouseEvent) => { if (e.button === 1) onClick(e); };
    document.addEventListener("auxclick", onMiddle, { capture: true });

    let awayAt = 0;
    let closed = false;
    const onVisible = () => {
      if (document.hidden) {
        awayAt = performance.now();
        if (!closed) closePage("page_hidden", true);
        closed = true;
      } else if (awayAt) {
        log("tab_back", { away_secs: Math.round((performance.now() - awayAt) / 1000), widget: watch.last });
        awayAt = 0;
        closed = false;
        lastInput = performance.now();
      }
      store("sessionStorage", "aj-step", String(step));
    };
    const onHide = () => {
      if (!closed) closePage("page_hidden", true);
      closed = true;
      store("sessionStorage", "aj-step", String(step));
    };
    const onShow = () => { closed = false; };
    document.addEventListener("visibilitychange", onVisible);
    addEventListener("pagehide", onHide);
    addEventListener("pageshow", onShow);

    const seen = new Set<string>();
    const broke = (kind: string, message: string, source?: string, line?: number) => {
      const c = cleanError(message, source, line);
      if (!c || seen.has(c.msg + c.at) || seen.size >= 8) return;
      seen.add(c.msg + c.at);
      log("site_error", { kind, ...c, widget: watch.last });
    };
    const onError = (e: ErrorEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el !== (window as unknown) && el.tagName) broke("file", `${el.tagName.toLowerCase()} did not load`, el.getAttribute("src") ?? el.getAttribute("href") ?? "");
      else broke("error", e.message, e.filename, e.lineno);
    };
    const onReject = (e: PromiseRejectionEvent) => broke("promise", String((e.reason as Error)?.message ?? e.reason));
    addEventListener("error", onError, true);
    addEventListener("unhandledrejection", onReject);

    return () => {
      clearInterval(second);
      clearInterval(half);
      inputs.forEach((e) => removeEventListener(e, input, { capture: true }));
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("auxclick", onMiddle, { capture: true });
      document.removeEventListener("visibilitychange", onVisible);
      removeEventListener("pagehide", onHide);
      removeEventListener("pageshow", onShow);
      removeEventListener("error", onError, true);
      removeEventListener("unhandledrejection", onReject);
    };
  }, []);

  // Runs again on every page, including the ones opened without a reload.
  useEffect(() => {
    if (!posthogEnabled || !path || path === page) return;
    const prev = page;
    closePage("page_left");
    page = path;
    pageAt = performance.now();
    deepest = 0;
    watch.newPage();
    log("page_open", { prev });
    toSupabase({ type: "view", target: path });
  }, [path]);

  return null;
}
