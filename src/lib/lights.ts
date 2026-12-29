"use client";

import { useEffect, useState } from "react";

/**
 * Lights: the full site, or a flat, fast version of the same pages.
 *
 * Until 29 Dec 2026 this was a FULL / FLAT switch in the nav. Nobody could tell
 * what it did, so the device answers now: flat when it asks for less motion or
 * is saving data, full otherwise. A 3D view that is off still offers a button to
 * load it for this visit.
 *
 * The mode lives on <html data-lights>, set by an inline script before first
 * paint, because this is a static export and every route ships the same HTML.
 */

export type Lights = "full" | "flat";

const EVENT = "aj-lights-change";

/** Inlined first in the document. The old saved choice is cleared: there is no switch left to undo it with. */
export const LIGHTS_BOOT =
  `try{localStorage.removeItem('aj-lights')}catch(e){}` +
  `try{if(matchMedia('(prefers-reduced-motion: reduce)').matches||(navigator.connection||{}).saveData)document.documentElement.dataset.lights='flat'}catch(e){}`;

export function readLights(): Lights {
  if (typeof document === "undefined") return "full";
  return document.documentElement.dataset.lights === "flat" ? "flat" : "full";
}

export function setLights(mode: Lights) {
  if (mode === "flat") document.documentElement.dataset.lights = "flat";
  else delete document.documentElement.dataset.lights;
  window.dispatchEvent(new CustomEvent(EVENT));
}

/**
 * "unknown" until the first effect runs. The server cannot know the visitor's
 * choice, so every caller must render the same thing on the server and on the
 * first client pass; reading the attribute during render instead would be a
 * hydration mismatch on every page.
 */
export function useLights(): Lights | "unknown" {
  const [mode, setMode] = useState<Lights | "unknown">("unknown");
  useEffect(() => {
    const sync = () => setMode(readLights());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return mode;
}
