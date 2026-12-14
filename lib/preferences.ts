"use client";

import { useEffect } from "react";
import { browserStore } from "./browser-store";
import { THEME_KEY } from "./theme-script";

export type ThemeMode = "light" | "dark" | "auto";

const theme = browserStore<ThemeMode>(THEME_KEY, (t) => (t === '"dark"' ? "dark" : t === '"auto"' ? "auto" : "light"));

export const useThemeMode = theme.use;
export const setThemeMode = theme.write;

/** Keeps the page in the chosen theme, and follows the phone when that is the choice. */
export function useApplyTheme() {
  const mode = useThemeMode();
  useEffect(() => {
    const phone = window.matchMedia("(prefers-color-scheme: dark)");
    // read again here: on the first run `mode` is still what the server drew
    const apply = () => {
      const now = theme.read();
      document.documentElement.classList.toggle("dark", now === "dark" || (now === "auto" && phone.matches));
    };
    apply();
    phone.addEventListener("change", apply);
    return () => phone.removeEventListener("change", apply);
  }, [mode]);
}

// ── The size of the words on a song page ───────────────────────────────────

export const LYRIC_SIZES = [17, 19, 21, 24, 28, 33];
const size = browserStore<number>("zimare_lyric_size", (t) => (LYRIC_SIZES.includes(Number(t)) ? Number(t) : 21));

export function useLyricSize() {
  const now = size.use();
  const at = LYRIC_SIZES.indexOf(now);
  const step = (by: number) => LYRIC_SIZES[at + by] && size.write(LYRIC_SIZES[at + by]);
  return { size: now, smaller: at > 0 ? () => step(-1) : null, larger: at < LYRIC_SIZES.length - 1 ? () => step(1) : null };
}
