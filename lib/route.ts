"use client";

import { useSyncExternalStore } from "react";

// The address after '#' says what is open: "#mezmur", "#mezmur?theme=ማርያም", "#mezmur/ephrata/166".
// Filters replace the current entry; opening a song adds one, so Back returns to the list.

const CHANGED = "zimare:route";

function subscribe(cb: () => void) {
  for (const e of ["hashchange", "popstate", CHANGED]) window.addEventListener(e, cb);
  return () => {
    for (const e of ["hashchange", "popstate", CHANGED]) window.removeEventListener(e, cb);
  };
}

export function useHash(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash.replace(/^#/, ""),
    () => ""
  );
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part; // a mistyped link: let the page say it found nothing
  }
}

export interface HashRoute {
  section: string;
  path: string[];
  query: URLSearchParams;
}

export function parseHash(hash: string): HashRoute {
  const [path, query = ""] = hash.split("?");
  const [section, ...rest] = path.split("/").map(decode);
  return { section, path: rest.filter(Boolean), query: new URLSearchParams(query) };
}

export function goTo(hash: string, { replace = false } = {}) {
  if (hash === window.location.hash.replace(/^#/, "")) return;
  // `inApp` marks an entry opened from another page of the app, so that closing it can go back.
  if (replace) window.history.replaceState(window.history.state, "", `#${hash}`);
  else window.history.pushState({ inApp: true }, "", `#${hash}`);
  window.dispatchEvent(new Event(CHANGED));
  if (!replace) window.scrollTo(0, 0);
}

/** Back to the page this one was opened from; `otherwise` when it was opened by a link. */
export function goBack(otherwise: string) {
  if (window.history.state?.inApp) window.history.back();
  else goTo(otherwise, { replace: true });
}
