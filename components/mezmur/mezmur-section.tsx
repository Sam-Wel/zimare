"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { faceOf } from "@/lib/geez";
import { BOOKS } from "@/lib/constants";
import { useIsAdmin } from "@/lib/admin";
import { goBack, goTo, parseHash, useHash } from "@/lib/route";
import { hasSong, songsOf, toggleInList, useSaved, type SavedSong } from "@/lib/my-lists";
import { pigmentOf, themeLabel } from "@/lib/themes";
import {
  FACETS,
  countFilters,
  filtersFrom,
  filtersToQuery,
  findSongs,
  otherPrintings,
  placeOf,
  useSongs,
  useWordMatches,
  type Facet,
  type Filters,
  type Song,
  type Sort,
} from "@/lib/song-index";
import { AddToList } from "@/components/lists/add-to-list";
import { Ruled, primaryButton } from "@/components/shared/cards";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BookSwitch, SongFilters } from "./song-filters";
import { SongList, type RowAction } from "./song-list";
import { SongPage } from "./song-page";

const number = (n: number) => n.toLocaleString("en");
const songWord = (n: number) => (n === 1 ? "song" : "songs");

function chipLabel(facet: Facet, value: string): string {
  if (facet === "theme") return themeLabel(value);
  if (facet === "length") return value === "short" ? "Short" : "Long";
  return facet === "book" ? (BOOKS[value] ?? value) : value;
}

function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  // The address is updated as you type, so the box keeps its own text and only follows
  // the address when something else (Back, Clear all) changed it.
  const [text, setText] = useState(value);
  const [sent, setSent] = useState(value);
  if (value !== sent) {
    setSent(value);
    setText(value);
  }
  const send = (q: string) => {
    setText(q);
    setSent(q);
    onChange(q);
  };
  return (
    <div className="relative w-full">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-primary" />
      <input
        type="search"
        id="mezmur-search"
        value={text}
        onChange={(e) => send(e.target.value)}
        placeholder="Title, words or number"
        aria-label="Search songs by title, words, singer or number"
        className="h-13 w-full rounded-lg border border-input bg-card pr-12 pl-12 text-[1.0625rem] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => send("")}
          className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:text-foreground"
        >
          <X className="size-5" />
        </button>
      )}
    </div>
  );
}

function Chips({ filters, onRemove, onClear }: { filters: Filters; onRemove: (facet: Facet, v: string) => void; onClear: () => void }) {
  const picked = FACETS.filter((f) => f !== "book").flatMap((facet) => filters[facet].map((value) => ({ facet, value })));
  if (picked.length === 0 && filters.book.length === 0 && !filters.q) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {picked.map(({ facet, value }) => (
        <button
          key={`${facet}/${value}`}
          type="button"
          onClick={() => onRemove(facet, value)}
          aria-label={`Remove ${chipLabel(facet, value)}`}
          data-group={facet === "theme" ? pigmentOf(value) : undefined}
          className="pigment flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md bg-pigment pr-2 pl-3 text-[0.9375rem] text-ivory hover:brightness-115"
        >
          <span className={cn((facet === "theme" || facet === "singer") && "font-heading")}>{chipLabel(facet, value)}</span>
          <X className="size-4" />
        </button>
      ))}
      <button type="button" onClick={onClear} className="min-h-9 cursor-pointer px-2 text-[0.9375rem] font-medium text-primary first:-ml-2 underline-offset-4 hover:underline">
        Clear all
      </button>
    </div>
  );
}

function ListSkeleton() {
  return (
    <Ruled aria-label="Loading songs">
      {[62, 48, 70, 55, 64, 44].map((w, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border py-4 last:border-0">
          <div className="size-12 shrink-0 animate-pulse rounded-full bg-muted" />
          <div className="flex-1">
            <div className="h-5 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
            <div className="mt-2 h-3.5 w-1/4 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </Ruled>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="px-4 py-12 text-center">
      <p>The songs could not be loaded. Check your connection.</p>
      <button type="button" onClick={onRetry} className={`${primaryButton} mt-4`}>
        Try again
      </button>
    </div>
  );
}

/** While a list is being filled: what it is called, how far along it is, and the way back to it. */
function FillingBar({ name, count, onDone }: { name: string; count: number; onDone: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-gold bg-canopy pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] pb-[max(0.5rem,env(safe-area-inset-bottom))] text-ivory">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 pt-2 lg:px-6">
      <p aria-live="polite" className="min-w-0 flex-1 truncate">
        <strong className={cn("font-semibold", faceOf(name))}>{name}</strong>
        <span className="ml-2 text-[0.9375rem] tabular-nums opacity-90">
          {count} {songWord(count)}
        </span>
      </p>
      <button type="button" onClick={onDone} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-ivory px-5 font-semibold text-canopy-ink outline-none focus-visible:ring-3 focus-visible:ring-gold">
        <Check className="size-5" /> Done
      </button>
      </div>
    </div>
  );
}

export function MezmurSection() {
  const hash = useHash();
  const { path, query } = useMemo(() => parseHash(hash), [hash]);
  const admin = useIsAdmin();
  // the books are shown to the admin only: for everyone else a book in the address is ignored
  const filters = useMemo(() => {
    const f = filtersFrom(query);
    return admin ? f : { ...f, book: [], sort: f.sort === "book" ? ("title" as const) : f.sort };
  }, [query, admin]);
  // Opened from a list ("?list=") the songs before and after are the list's; with "?to=" the reader is
  // filling a list, and every row adds to it.
  const saved = useSaved();
  const listId = query.get("list");
  const toId = query.get("to");
  const filling = toId ? (saved.lists.find((l) => l.id === toId) ?? null) : null;
  const fromList = useMemo(() => (listId ? songsOf(saved, listId) : null), [listId, saved]);
  const withList = useCallback(
    (f: Filters) => {
      const q = filtersToQuery(f);
      return toId ? `${q}${q ? "&" : "?"}to=${toId}` : q;
    },
    [toId]
  );
  const listQuery = withList(filters);
  const [asking, setAsking] = useState<SavedSong | null>(null);

  const { songs, failed, retry } = useSongs();
  const wordMatches = useWordMatches(filters.q);
  const results = useMemo(() => (songs ? findSongs(songs, filters, wordMatches) : null), [songs, filters, wordMatches]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const picked = countFilters(filters);
  const inSheet = picked - filters.book.length;

  // ── Changing the filters ──
  const listTop = useRef<HTMLDivElement>(null);
  const apply = useCallback((next: Filters) => goTo(`mezmur${withList(next)}`, { replace: true }), [withList]);
  // Every change shows the new list from its top, also when the reader had scrolled into the old one.
  const before = useRef(listQuery);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = listQuery;
    if (was === listQuery || !listTop.current?.offsetParent) return;
    if (listTop.current.getBoundingClientRect().top < 0) listTop.current.scrollIntoView();
  }, [listQuery]);
  const toggle = useCallback(
    (facet: Facet, value: string) => {
      const has = filters[facet].includes(value);
      apply({ ...filters, [facet]: has ? filters[facet].filter((v) => v !== value) : [...filters[facet], value] });
    },
    [apply, filters]
  );
  const clear = useCallback(() => apply({ ...filtersFrom(new URLSearchParams()), sort: filters.sort }), [apply, filters.sort]);

  // ── Opening and closing a song ──
  const openKey = path.join("/");
  const open = useMemo(() => (openKey && songs ? (songs.find((s) => s.key === openKey || s.legacy === openKey) ?? null) : null), [openKey, songs]);
  const listScroll = useRef<{ y: number; query: string } | null>(null);

  const openSong = useCallback(
    (song: Song) => {
      if (!openKey) listScroll.current = { y: window.scrollY, query: listQuery };
      goTo(`mezmur/${song.key}${listId ? `?list=${listId}` : listQuery}`, { replace: openKey !== "" });
    },
    [listId, listQuery, openKey]
  );
  const closeSong = useCallback(() => goBack(listId ? `lists/${listId}` : `mezmur${listQuery}`), [listId, listQuery]);
  useLayoutEffect(() => {
    const was = listScroll.current;
    if (openKey || !was) return;
    if (was.query === listQuery) window.scrollTo(0, was.y); // not when the song led to another list, by its theme
    listScroll.current = null;
  }, [openKey, listQuery]);

  const around = useMemo(() => {
    if (!fromList) return results?.songs ?? [];
    const byId = new Map((songs ?? []).map((s) => [s.id, s]));
    return fromList.flatMap((s) => byId.get(s.id) ?? []);
  }, [fromList, results, songs]);
  // A song that is taken out of its list while it is open keeps the songs it had before and after it.
  const [kept, setKept] = useState(around);
  const inPlace = !open || placeOf(around, open) >= 0;
  if (inPlace && kept !== around) setKept(around);
  const order = inPlace ? around : kept;
  const at = open ? placeOf(order, open) : -1;
  const prev = at > 0 ? order[at - 1] : null;
  const next = at >= 0 && at < order.length - 1 ? order[at + 1] : null;
  const listName = listId === "favorites" ? "Favorites" : listId === "recent" ? "Recent" : saved.lists.find((l) => l.id === listId)?.name;

  const action: RowAction = filling
    ? { kind: "fill", has: (id) => hasSong(filling.songs, id), onToggle: (song) => toggleInList(filling.id, song) }
    : { kind: "ask", onAsk: setAsking };

  if (openKey && songs && !open) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-2xl font-bold">This song isn&apos;t here</p>
        <p className="mt-2 text-muted-foreground">The link may be old or mistyped.</p>
        <button type="button" onClick={() => goTo("mezmur", { replace: true })} className={`${primaryButton} mt-5`}>
          See all songs
        </button>
      </div>
    );
  }

  const total = results?.songs.length ?? 0;
  const noCounts = new Map<string, number>();

  return (
    <>
      {open && (
        <SongPage
          key={open.id}
          song={open}
          prev={prev}
          next={next}
          printings={songs ? otherPrintings(songs, open) : []}
          backTo={listName ?? "Songs"}
          remember={listId !== "recent"} // or the songs would change places while you turn the pages
          onClose={closeSong}
          onOpen={openSong}
          onAdd={setAsking}
        />
      )}
      {/* A song's link was opened and the songs are still on their way, or did not come. */}
      {openKey && !open && (
        <div className="mx-auto max-w-4xl px-4 pt-6">
          {failed ? <LoadFailed onRetry={retry} /> : <p className="py-16 text-center text-muted-foreground">Opening the song…</p>}
          <button type="button" onClick={closeSong} className="mx-auto block min-h-11 cursor-pointer rounded-lg px-4 font-medium text-primary">
            All songs
          </button>
        </div>
      )}
      <AddToList song={asking} onClose={() => setAsking(null)} />

      {/* Kept in place while a song is open, so Back finds the list as it was. */}
      <div hidden={openKey !== ""}>
        <div className="mx-auto max-w-6xl px-4 pt-4 lg:px-6">
          <h1 className="sr-only">Search mezmur</h1>
          <SearchBox value={filters.q} onChange={(q) => apply({ ...filters, q })} />
        </div>

        <div className={cn("mx-auto max-w-6xl px-4 pb-20 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-10 lg:px-6 lg:pb-12", filling && "pb-40 lg:pb-28")}>
          <aside aria-label="Filters" className="hidden lg:block">
            <div className="sticky top-(--header-h) max-h-[calc(100dvh-var(--header-h))] overflow-y-auto py-4 [scrollbar-width:none]">
              {songs && results ? (
                <SongFilters songs={songs} filters={filters} counts={results.counts} onToggle={toggle} />
              ) : null}
            </div>
          </aside>

          <div className="min-w-0 pt-3">
            <div ref={listTop} className="scroll-mt-(--header-h)">
              {admin && (
              <BookSwitch
                picked={filters.book}
                counts={results?.counts.book ?? noCounts}
                total={results?.anyBook ?? 0}
                onPick={(b) => apply({ ...filters, book: b ? [b] : [] })}
              />
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 py-3">
                <p aria-live="polite" className="text-[0.9375rem] text-foreground">
                  {results && (
                    <>
                      <strong className="font-semibold tabular-nums">{number(total)}</strong> {songWord(total)}
                    </>
                  )}
                </p>
                <label className="ml-auto flex items-center gap-2 text-[0.9375rem] text-muted-foreground">
                  Order
                  <select
                    value={filters.sort}
                    onChange={(e) => apply({ ...filters, sort: e.target.value as Sort })}
                    className="min-h-9 cursor-pointer rounded-md border border-input bg-card px-2 text-foreground outline-none focus-visible:border-ring"
                  >
                    <option value="title">ሀ ለ ሐ (title)</option>
                    {admin && <option value="book">As in the book</option>}
                    <option value="new">Newest first</option>
                  </select>
                </label>
                <div className="w-full empty:hidden">
                  <Chips filters={filters} onRemove={toggle} onClear={clear} />
                </div>
              </div>
            </div>

            {failed ? (
              <LoadFailed onRetry={retry} />
            ) : !results ? (
              <ListSkeleton />
            ) : total === 0 ? (
              <div className="py-14 text-center">
                <p className="text-xl font-semibold">No song matches{filters.q && ` “${filters.q}”`}</p>
                <p className="mt-2 text-muted-foreground">
                  {picked > 0 ? "Try removing a filter." : "Try fewer letters, or another word from the song."}
                </p>
                <button type="button" onClick={clear} className={`${primaryButton} mt-5`}>
                  See all songs
                </button>
              </div>
            ) : (
              <SongList
                key={listQuery}
                songs={results.songs}
                inWords={results.inWords}
                hrefOf={(s) => `#mezmur/${s.key}${listQuery}`}
                onOpen={openSong}
                action={action}
              />
            )}
          </div>
        </div>

        {filling && <FillingBar name={filling.name} count={filling.songs.length} onDone={() => goBack(`lists/${filling.id}`)} />}

        {/* Phones and tablets: the filters open from above the bar at the foot, within the thumb's reach. */}
        <div className={cn("pointer-events-none fixed inset-x-0 z-20 flex justify-center lg:hidden", filling ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-[calc(var(--tabs-h)+0.75rem)] md:bottom-5")}>
          <button
            type="button"
            disabled={!results}
            onClick={() => setSheetOpen(true)}
            className="pointer-events-auto flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-gold bg-canopy px-5 font-semibold text-ivory shadow-lg shadow-black/30 outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
          >
            <SlidersHorizontal className="size-5" /> Filters
            {inSheet > 0 && <span className="grid size-6 place-items-center rounded-sm bg-gold text-sm text-canopy-ink tabular-nums">{inSheet}</span>}
          </button>
        </div>
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[86dvh] gap-0 rounded-t-xl bg-card pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-base lg:hidden">
            <SheetHeader className="border-b border-border px-5 py-4">
              <SheetTitle className="font-heading text-xl font-bold">Filter songs</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
              {songs && results && <SongFilters songs={songs} filters={filters} counts={results.counts} onToggle={toggle} />}
            </div>
            <div className="flex items-center gap-3 border-t border-border px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={clear}
                disabled={picked === 0}
                className="min-h-12 cursor-pointer px-3 font-medium text-primary disabled:cursor-default disabled:opacity-35"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className={`${primaryButton} flex-1 tabular-nums`}
              >
                Show {number(total)} {songWord(total)}
              </button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
