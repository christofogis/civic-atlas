// Simple or Full definitions: one choice for the glossary page and every term pop-up on the site.
// Remembered on this device; a link can carry it as ?defs=simple or ?defs=full (the glossary page
// reads it, and the choice is then remembered). Simple is the default: the site is for readers
// who haven't followed politics closely, and the full definition is one tap away.
import { useSyncExternalStore } from "react";

const KEY = "civic-atlas:glossary-mode";
export const MODES = ["simple", "full"];
const listeners = new Set();

export function readMode() {
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? "").get("defs");
    if (MODES.includes(q)) return q;
  } catch { /* no location */ }
  try { const v = globalThis.localStorage?.getItem(KEY); if (MODES.includes(v)) return v; } catch { /* storage off */ }
  return "simple";
}

let current = null;
const get = () => (current ??= readMode());

export function setMode(m) {
  if (!MODES.includes(m)) return;
  current = m;
  try { globalThis.localStorage?.setItem(KEY, m); } catch { /* storage off */ }
  listeners.forEach((f) => f());
}

const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };

export const useGlossaryMode = () => [useSyncExternalStore(subscribe, get, () => "simple"), setMode];
