"use client";

import { useSyncExternalStore } from "react";

export interface BrowserStore<T> {
  read: () => T;
  write: (next: T) => void;
  use: () => T;
  useUnsaved: () => boolean;
}

/**
 * A value kept in this browser (localStorage) and shared by every open tab. When the browser refuses
 * to keep it (private browsing, no space left) it still works until the page closes, and
 * `useUnsaved` says so.
 */
export function browserStore<T>(key: string, parse: (text: string | null) => T): BrowserStore<T> {
  const changed = `zimare:${key}`;
  const empty = parse(null);
  let text: string | null = null;
  let value = empty;
  let unsaved = false;

  function read(): T {
    if (unsaved) return value;
    let now: string | null = null;
    try {
      now = localStorage.getItem(key);
    } catch {
      return value;
    }
    if (now !== text) {
      text = now;
      value = parse(now);
    }
    return value;
  }

  function write(next: T) {
    value = next;
    try {
      const now = JSON.stringify(next);
      localStorage.setItem(key, now);
      text = now;
      unsaved = false;
    } catch (err) {
      console.error(err);
      unsaved = true;
    }
    window.dispatchEvent(new Event(changed));
  }

  function subscribe(cb: () => void) {
    window.addEventListener(changed, cb);
    window.addEventListener("storage", cb);
    return () => {
      window.removeEventListener(changed, cb);
      window.removeEventListener("storage", cb);
    };
  }

  return {
    read,
    write,
    use: () => useSyncExternalStore(subscribe, read, () => empty),
    useUnsaved: () => useSyncExternalStore(subscribe, () => unsaved, () => false),
  };
}
