"use client";

import { useSongs } from "@/lib/song-index";
import { THEME_GROUPS, groupOfTheme, themeLabel } from "@/lib/themes";
import { HashLink } from "@/components/shared/hash-link";

/** Every theme, by group, with how many songs it has. */
export function ThemesScreen() {
  const { songs } = useSongs();
  const counts = new Map<string, number>();
  for (const s of songs ?? []) for (const t of s.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
  const known = new Set(THEME_GROUPS.flatMap((g) => g.themes));
  const added = [...counts.keys()].filter((t) => !known.has(t)).sort();

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-12 lg:px-6">
      <h1 className="sr-only">All themes</h1>
      {THEME_GROUPS.map((g) => (
        <section key={g.key} data-group={g.key} className="pigment mb-9">
          <h2 className="border-b-2 border-pigment pb-1.5">
            <span className="font-heading text-[1.375rem] font-bold text-pigment-text">{g.label}</span>{" "}
            <span className="ml-1 text-[0.9375rem] text-muted-foreground">{g.english}</span>
          </h2>
          <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
            {[...g.themes, ...added.filter((t) => groupOfTheme(t) === g.key)].map((t) => (
              <li key={t} className="border-b border-border">
                <HashLink
                  to={`mezmur?theme=${encodeURIComponent(t)}`}
                  className="flex min-h-12 items-center justify-between gap-2 py-2 outline-none hover:text-primary focus-visible:bg-foreground/8"
                >
                  <span className="min-w-0 font-heading text-[1.0625rem] leading-snug font-semibold">{themeLabel(t)}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">{songs ? (counts.get(t) ?? 0) : ""}</span>
                </HashLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
