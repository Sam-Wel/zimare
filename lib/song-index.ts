"use client";

import { useEffect, useMemo, useState } from "react";
import { BOOKS, type Mezmur } from "./constants";
import { foldGeez } from "./geez";
import { nthPrinting, sameSong } from "./same-songs";
import { restFetch } from "./supabase";
import { THEME_GROUPS, groupOfTheme } from "./themes";

// Every song without its lyrics, loaded once (about 70 KB), so that filters and search answer at once
// and can say how many songs each choice gives. Lyrics are read when a song is opened.

export type SongRow = Pick<
  Mezmur,
  "id" | "title" | "topics" | "language" | "length" | "speed" | "book" | "number" | "position" | "singer"
> & { first_line: string };

export interface Song extends SongRow {
  key: string; // its address: "song/4910" (no book in it)
  legacy: string; // the address it had before, "ephrata/166", so old links still open
  folded: string; // title, first line and singer, for searching
  sortTitle: string;
}

export const BOOK_ORDER = Object.keys(BOOKS);
const COLUMNS = "id,title,first_line,topics,language,length,speed,book,number,position,singer";
const CHUNK = 1000; // the most Supabase returns at once

async function fetchChunk(offset: number) {
  const params = new URLSearchParams({ select: COLUMNS, order: "id", limit: String(CHUNK), offset: String(offset) });
  const resp = await restFetch("mezmur", params, { Prefer: "count=exact" });
  const total = Number(resp.headers.get("content-range")?.split("/")[1]);
  return { rows: (await resp.json()) as SongRow[], total };
}

function toSongs(rows: SongRow[]): Song[] {
  const seen = new Map<string, number>();
  for (const r of rows) if (r.book && r.number) seen.set(`${r.book}/${r.number}`, (seen.get(`${r.book}/${r.number}`) ?? 0) + 1);
  return rows.map((r) => {
    const numbered = `${r.book}/${r.number}`;
    // chants without a number, and numbers the book prints twice, go by their place in the book
    // the address of a song names no book (the books are for the admin only); links made before still open
    const legacy = !r.book ? `song/${r.id}` : r.number && seen.get(numbered) === 1 ? numbered : `${r.book}/p${r.position}`;
    return {
      ...r,
      key: `song/${r.id}`,
      legacy,
      folded: foldGeez([r.title, r.first_line, r.singer ?? ""].join(" | ")),
      sortTitle: r.title.replace(/^[^\p{L}\p{N}]+/u, ""),
    };
  });
}

let loading: Promise<Song[]> | null = null;

export function loadSongs(): Promise<Song[]> {
  loading ??= (async () => {
    const first = await fetchChunk(0);
    const rest = [];
    for (let at = CHUNK; at < first.total; at += CHUNK) rest.push(fetchChunk(at));
    return toSongs([first, ...(await Promise.all(rest))].flatMap((c) => c.rows));
  })();
  loading.catch(() => (loading = null)); // a failed load can be tried again
  return loading;
}

export function useSongs() {
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    loadSongs().then(
      (s) => !cancelled && (setSongs(s), setFailed(false)),
      (err) => {
        console.error(err);
        if (!cancelled) setFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  return { songs, failed, retry: () => { setFailed(false); setAttempt((n) => n + 1); } };
}

// ── One song, several printings ────────────────────────────────────────────

/** How many songs there are, a song that is printed twice counted once. */
export const countSongs = (songs: readonly Song[]): number => new Set(songs.map((s) => sameSong(s.id))).size;

/** The same, for each value the songs have: their themes, or their book. */
export function tally(songs: readonly Song[], values: (s: Song) => readonly string[]): Map<string, number> {
  const sets = new Map<string, Set<number>>();
  for (const s of songs) for (const v of values(s)) addTo(sets, v, sameSong(s.id));
  return sizes(sets);
}

function addTo(sets: Map<string, Set<number>>, value: string, song: number) {
  const set = sets.get(value);
  if (set) set.add(song);
  else sets.set(value, new Set([song]));
}
const sizes = (sets: Map<string, Set<number>>) => new Map([...sets].map(([v, set]) => [v, set.size]));

/** Where a song is in a list: itself, or else another printing of it. */
export function placeOf(songs: readonly Song[], song: Song): number {
  const at = songs.indexOf(song);
  return at >= 0 ? at : songs.findIndex((s) => sameSong(s.id) === sameSong(song.id));
}

/** The other places the song is printed. */
export const otherPrintings = (songs: readonly Song[], song: Song): Song[] =>
  songs.filter((s) => s !== song && sameSong(s.id) === sameSong(song.id)).sort((a, b) => nthPrinting(a.id) - nthPrinting(b.id));

// ── Filters ────────────────────────────────────────────────────────────────

export const FACETS = ["book", "theme", "lang", "singer", "length"] as const;
export type Facet = (typeof FACETS)[number];
export type Sort = "title" | "book" | "new";

export interface Filters {
  book: string[];
  theme: string[];
  lang: string[];
  singer: string[];
  length: string[];
  q: string;
  sort: Sort;
}

export function filtersFrom(query: URLSearchParams): Filters {
  const sort = query.get("sort");
  return {
    book: query.getAll("book"),
    theme: query.getAll("theme"),
    lang: query.getAll("lang"),
    singer: query.getAll("singer"),
    length: query.getAll("length"),
    q: query.get("q") ?? "",
    sort: sort === "book" || sort === "new" ? sort : "title",
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  for (const facet of FACETS) for (const v of f[facet]) p.append(facet, v);
  if (f.q) p.set("q", f.q);
  if (f.sort !== "title") p.set("sort", f.sort);
  return p.size ? `?${p}` : "";
}

export function countFilters(f: Filters): number {
  return FACETS.reduce((n, facet) => n + f[facet].length, 0);
}

const valuesOf: Record<Facet, (s: Song) => readonly string[]> = {
  book: (s) => (s.book ? [s.book] : []),
  theme: (s) => s.topics,
  lang: (s) => [s.language],
  singer: (s) => (s.singer ? [s.singer] : []),
  length: (s) => [s.length],
};

// One test per group of choices. Inside a group any choice will do (ልደት or ጥምቀት); every group that
// has a choice must agree (ማርያም and ወረብ). Each group of themes counts as a group of its own.
interface Test {
  name: string;
  facet: Facet;
  wanted: Set<string>;
}

function testsFor(f: Filters): Test[] {
  const tests: Test[] = [];
  for (const facet of FACETS) {
    if (facet === "theme") {
      for (const g of THEME_GROUPS) {
        const wanted = f.theme.filter((t) => groupOfTheme(t) === g.key);
        if (wanted.length) tests.push({ name: g.key, facet, wanted: new Set(wanted) });
      }
    } else if (f[facet].length) {
      tests.push({ name: facet, facet, wanted: new Set(f[facet]) });
    }
  }
  return tests;
}

const passes = (s: Song, t: Test) => valuesOf[t.facet](s).some((v) => t.wanted.has(v));

export interface Results {
  songs: Song[]; // in the order shown, each song once
  inWords: number; // how many at the end were found in the lyrics only
  counts: Record<Facet, Map<string, number>>; // songs each choice would give
  anyBook: number; // songs there would be without the choice of book
}

export function findSongs(all: Song[], f: Filters, wordMatches: ReadonlySet<number> | null): Results {
  const tests = testsFor(f);
  const q = foldGeez(f.q);
  const number = /^\s*\d+\s*$/.test(f.q) ? Number(f.q) : null;
  const searching = q !== "" || number !== null;

  const counted = Object.fromEntries(FACETS.map((x) => [x, new Map<string, Set<number>>()])) as Record<Facet, Map<string, Set<number>>>;
  const anyBook = new Set<number>();
  // Of the printings that fit, the one that fits the search best is shown, then the fullest.
  const best = new Map<number, { song: Song; rank: number }>();

  for (const song of all) {
    let rank = 0;
    if (searching) {
      if (number !== null) rank = song.number === number ? 0 : -1;
      else {
        const at = song.folded.indexOf(q);
        rank = at === 0 ? 0 : at > 0 ? 1 : wordMatches?.has(song.id) ? 2 : -1;
      }
      if (rank < 0) continue;
    }
    const failed = tests.filter((t) => !passes(song, t));
    const same = sameSong(song.id);
    if (failed.length === 0) {
      const other = best.get(same);
      if (!other || rank < other.rank || (rank === other.rank && nthPrinting(song.id) < nthPrinting(other.song.id))) best.set(same, { song, rank });
    }
    // A choice's count follows every other group's choices, so a song that fails one group only
    // still counts for the choices inside that group.
    if (failed.length <= 1) {
      if (failed.length === 0 || failed[0].name === "book") anyBook.add(same);
      for (const facet of FACETS) {
        for (const v of valuesOf[facet](song)) {
          const group = facet === "theme" ? groupOfTheme(v) : facet;
          if (failed.length === 0 || failed[0].name === group) addTo(counted[facet], v, same);
        }
      }
    }
  }

  const bookRank = (s: Song) => (s.book ? BOOK_ORDER.indexOf(s.book) : BOOK_ORDER.length);
  const byBook = (a: Song, b: Song) => bookRank(a) - bookRank(b) || (a.position ?? a.id) - (b.position ?? b.id);
  const order: Record<Sort, (a: Song, b: Song) => number> = {
    title: (a, b) => (a.sortTitle < b.sortTitle ? -1 : a.sortTitle > b.sortTitle ? 1 : byBook(a, b)),
    book: byBook,
    new: (a, b) => b.id - a.id,
  };
  const found = [...best.values()].sort((a, b) => a.rank - b.rank || order[f.sort](a.song, b.song));
  return {
    songs: found.map((x) => x.song),
    inWords: found.filter((x) => x.rank === 2).length,
    counts: Object.fromEntries(FACETS.map((x) => [x, sizes(counted[x])])) as Results["counts"],
    anyBook: anyBook.size,
  };
}

// Songs whose lyrics hold the query: asked of the database, because the index has no lyrics.
export function useWordMatches(q: string): ReadonlySet<number> | null {
  const folded = useMemo(() => foldGeez(q), [q]);
  const [found, setFound] = useState<{ q: string; ids: ReadonlySet<number> } | null>(null);
  const ask = folded.length >= 3;
  useEffect(() => {
    if (!ask) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ select: "id", search_text: `ilike.*${folded}*`, limit: String(CHUNK) });
        const rows = (await (await restFetch("mezmur", params)).json()) as { id: number }[];
        if (!cancelled) setFound({ q: folded, ids: new Set(rows.map((r) => r.id)) });
      } catch (err) {
        console.error(err); // titles still answer
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ask, folded]);
  return ask && found?.q === folded ? found.ids : null;
}

// ── One song ───────────────────────────────────────────────────────────────

export type SongText = Pick<Mezmur, "lyrics" | "refs" | "translation" | "media_url" | "section">;

const texts = new Map<number, Promise<SongText>>();

export function loadText(id: number): Promise<SongText> {
  let text = texts.get(id);
  if (!text) {
    const params = new URLSearchParams({ select: "lyrics,refs,translation,media_url,section", id: `eq.${id}` });
    text = restFetch("mezmur", params).then(async (r) => {
      const [row] = (await r.json()) as SongText[];
      if (!row) throw new Error(`song ${id} not found`);
      return row;
    });
    text.catch(() => texts.delete(id));
    texts.set(id, text);
  }
  return text;
}
