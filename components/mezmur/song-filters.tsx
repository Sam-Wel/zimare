"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { foldGeez } from "@/lib/geez";
import { BOOKS, LANGUAGES, LENGTHS } from "@/lib/constants";
import { THEME_GROUPS, pigmentOf, themeLabel } from "@/lib/themes";
import { BOOK_ORDER, type Facet, type Filters, type Results, type Song } from "@/lib/song-index";
import type { ThemeGroupKey } from "@/lib/themes";

export type Toggle = (facet: Facet, value: string) => void;

const number = (n: number) => n.toLocaleString("en");

/** One choice with the number of songs it gives. A choice that would give none can't be picked. */
function Choice({
  label,
  count,
  picked,
  group,
  onToggle,
}: {
  label: string;
  count: number;
  picked: boolean;
  group?: ThemeGroupKey;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      disabled={count === 0 && !picked}
      onClick={onToggle}
      data-group={group}
      className={cn(
        "flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-[0.9375rem] transition-colors",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default disabled:opacity-35",
        group && "pigment",
        picked
          ? group
            ? "border-pigment-text bg-pigment text-ivory"
            : "border-primary bg-primary text-primary-foreground"
          : "border-border text-foreground/90 enabled:hover:border-foreground/40 enabled:hover:bg-foreground/4"
      )}
    >
      {picked && <Check className="-ml-0.5 size-4" strokeWidth={2.5} />}
      <span className={cn("font-heading", !group && "font-sans")}>{label}</span>
      <span className={cn("text-[0.8125rem] tabular-nums", picked ? "opacity-80" : "text-muted-foreground")}>{number(count)}</span>
    </button>
  );
}

function Heading({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <h3 className="mb-2.5 flex items-baseline gap-2 font-heading text-lg font-bold text-foreground">
      {children}
      {note && <span className="text-[0.8125rem] font-normal text-muted-foreground">{note}</span>}
    </h3>
  );
}

function SmallSearch({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative mb-3">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-11 w-full rounded-lg border border-input bg-card pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring"
      />
    </div>
  );
}

/** Every choice except the book, which has its own switch above the list. */
export function SongFilters({
  songs,
  filters,
  counts,
  onToggle,
}: {
  songs: Song[];
  filters: Filters;
  counts: Results["counts"];
  onToggle: Toggle;
}) {
  const [themeSearch, setThemeSearch] = useState("");
  const [singerSearch, setSingerSearch] = useState("");
  const [singersOpen, setSingersOpen] = useState(filters.singer.length > 0);
  const singersId = useId();

  const wanted = foldGeez(themeSearch);
  const known = new Set(THEME_GROUPS.flatMap((g) => g.themes));
  const added = [...new Set(songs.flatMap((s) => s.topics))].filter((t) => !known.has(t)).sort();
  const groups = THEME_GROUPS.map((g) => ({
    ...g,
    themes: [...g.themes, ...(g.key === "other" ? added : [])].filter(
      (t) => !wanted || foldGeez(`${themeLabel(t)} ${g.label} ${g.english}`).includes(wanted)
    ),
  })).filter((g) => g.themes.length > 0);

  const singers = [...new Set(songs.flatMap((s) => (s.singer ? [s.singer] : [])))]
    .filter((s) => foldGeez(s).includes(foldGeez(singerSearch)))
    .sort((a, b) => (counts.singer.get(b) ?? 0) - (counts.singer.get(a) ?? 0) || (a < b ? -1 : 1));

  return (
    <div className="flex flex-col gap-7">
      <section>
        <Heading>Language</Heading>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <Choice
              key={l}
              label={l}
              count={counts.lang.get(l) ?? 0}
              picked={filters.lang.includes(l)}
              onToggle={() => onToggle("lang", l)}
            />
          ))}
        </div>
      </section>

      <section>
        <Heading>Theme</Heading>
        <SmallSearch value={themeSearch} onChange={setThemeSearch} label="Find a theme" />
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <div key={g.key} data-group={g.key} className="pigment">
              <p className="mb-2 flex items-baseline gap-2 text-pigment-text">
                <span className="font-heading font-semibold">{g.label}</span>
                <span className="text-[0.8125rem] text-muted-foreground">{g.english}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {g.themes.map((t) => (
                  <Choice
                    key={t}
                    label={themeLabel(t)}
                    group={pigmentOf(t)}
                    count={counts.theme.get(t) ?? 0}
                    picked={filters.theme.includes(t)}
                    onToggle={() => onToggle("theme", t)}
                  />
                ))}
              </div>
            </div>
          ))}
          {groups.length === 0 && <p className="text-[0.9375rem] text-muted-foreground">No theme by that name.</p>}
        </div>
      </section>

      <section>
        <button
          type="button"
          aria-expanded={singersOpen}
          aria-controls={singersId}
          onClick={() => setSingersOpen((o) => !o)}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between font-heading text-lg font-bold"
        >
          Singer
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", singersOpen && "rotate-180")} />
        </button>
        {singersOpen && (
          <div id={singersId} className="mt-1">
            <p className="mb-3 text-[0.8125rem] text-muted-foreground">Only Ephrata names its singers.</p>
            <SmallSearch value={singerSearch} onChange={setSingerSearch} label="Find a singer" />
            <ul>
              {singers.map((s) => {
                const picked = filters.singer.includes(s);
                const count = counts.singer.get(s) ?? 0;
                return (
                  <li key={s}>
                    <button
                      type="button"
                      aria-pressed={picked}
                      disabled={count === 0 && !picked}
                      onClick={() => onToggle("singer", s)}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-2 text-left hover:bg-foreground/4 disabled:opacity-35"
                    >
                      <span className={cn("grid size-5 shrink-0 place-items-center rounded border", picked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/60")}>
                        {picked && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 font-heading text-[0.9375rem]">{s}</span>
                      <span className="text-[0.8125rem] text-muted-foreground tabular-nums">{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <section>
        <Heading>Length</Heading>
        <div className="flex flex-wrap gap-2">
          {LENGTHS.map((l) => (
            <Choice
              key={l}
              label={l === "short" ? "Short" : "Long"}
              count={counts.length.get(l) ?? 0}
              picked={filters.length.includes(l)}
              onToggle={() => onToggle("length", l)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

/** All · Hymn Book · Orthodox Mezmurat · Ephrata, always in sight above the list. */
export function BookSwitch({
  picked,
  counts,
  total,
  onPick,
}: {
  picked: string[];
  counts: Map<string, number>;
  total: number; // in any book; less than the books together, because they share songs
  onPick: (book: string | null) => void;
}) {
  const options: { id: string | null; label: string; count: number }[] = [
    { id: null, label: "All books", count: total },
    ...BOOK_ORDER.map((b) => ({ id: b, label: BOOKS[b], count: counts.get(b) ?? 0 })),
  ];
  return (
    <div role="group" aria-label="Book" className="-mx-4 flex overflow-x-auto border-b border-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <div className="flex min-w-max gap-5">
        {options.map((o) => {
          const on = o.id === null ? picked.length === 0 : picked.includes(o.id);
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={on}
              disabled={!on && o.count === 0}
              onClick={() => onPick(o.id)}
              className={cn(
                "min-h-12 cursor-pointer border-y-3 border-transparent text-[0.9375rem] whitespace-nowrap outline-none focus-visible:bg-foreground/8 disabled:cursor-default disabled:opacity-35",
                on ? "border-b-primary font-semibold text-primary" : "font-medium text-foreground/80 hover:text-foreground"
              )}
            >
              {o.label} <span className="ml-0.5 text-[0.8125rem] font-normal text-muted-foreground tabular-nums">{number(o.count)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
