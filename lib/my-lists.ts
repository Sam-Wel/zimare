"use client";

import { browserStore } from "./browser-store";
import { sameSong } from "./same-songs";

// The reader's own lists ("ልደት 2019", a wedding), favourites and recently opened songs. They are kept
// in this browser only. A song is saved by its id in the database, with its title in case the song is
// ever removed; its address can change, its id does not.

export interface SavedSong {
  id: number;
  title: string;
}

export interface MyList {
  id: string;
  name: string;
  songs: SavedSong[];
}

export interface Saved {
  v: 1;
  lists: MyList[];
  favorites: SavedSong[];
  recent: SavedSong[];
}

const RECENT_MAX = 50;
export const NAME_MAX = 80;
export const LINK_MAX = 300; // the most songs a shared link may carry

function songsFrom(x: unknown): SavedSong[] {
  if (!Array.isArray(x)) return [];
  return x.filter((s) => Number.isInteger(s?.id)).map((s) => ({ id: s.id, title: String(s.title ?? "") }));
}

function parse(text: string | null): Saved {
  let raw: Partial<Saved> | null = null;
  try {
    raw = text ? JSON.parse(text) : null;
  } catch (err) {
    console.error(err);
  }
  const lists = Array.isArray(raw?.lists) ? raw.lists : [];
  return {
    v: 1,
    lists: lists
      .filter((l) => typeof l?.id === "string" && typeof l?.name === "string")
      .map((l) => ({ id: l.id, name: l.name, songs: songsFrom(l.songs) })),
    favorites: songsFrom(raw?.favorites),
    recent: songsFrom(raw?.recent),
  };
}

const store = browserStore<Saved>("zimare_lists", parse);

export const useSaved = store.use;
export const useListsUnsaved = store.useUnsaved;

const change = (edit: (s: Saved) => Partial<Saved>) => {
  const now = store.read();
  store.write({ ...now, ...edit(now) });
};
const only = ({ id, title }: SavedSong): SavedSong => ({ id, title });
/** Whether the song is there, in this printing or another. */
export const hasSong = (songs: SavedSong[], id: number) => songs.some((s) => sameSong(s.id) === sameSong(id));
const toggled = (songs: SavedSong[], song: SavedSong) =>
  hasSong(songs, song.id) ? songs.filter((s) => sameSong(s.id) !== sameSong(song.id)) : [...songs, only(song)];

function editList(id: string, edit: (l: MyList) => Partial<MyList>) {
  change((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, ...edit(l) } : l)) }));
}

/** Makes a list and returns its id. */
export function createList(name: string, songs: SavedSong[] = []): string {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  change((s) => ({ lists: [{ id, name: name.trim().slice(0, NAME_MAX), songs: songs.map(only) }, ...s.lists] }));
  return id;
}
export const renameList = (id: string, name: string) => editList(id, () => ({ name: name.trim().slice(0, NAME_MAX) }));
export const deleteList = (id: string) => change((s) => ({ lists: s.lists.filter((l) => l.id !== id) }));
export const toggleInList = (id: string, song: SavedSong) => editList(id, (l) => ({ songs: toggled(l.songs, song) }));

/** Moves a song one place up (-1) or down (1). */
export function moveSong(id: string, songId: number, by: -1 | 1) {
  editList(id, (l) => {
    const songs = [...l.songs];
    const at = songs.findIndex((s) => s.id === songId);
    const to = at + by;
    if (at < 0 || to < 0 || to >= songs.length) return {};
    [songs[at], songs[to]] = [songs[to], songs[at]];
    return { songs };
  });
}

export const toggleFavorite = (song: SavedSong) => change((s) => ({ favorites: toggled(s.favorites, song) }));

/** Takes one row out of a list. Another printing of the song, saved beside it, stays. */
export const removeFromList = (id: string, songId: number) =>
  editList(id, (l) => ({ songs: l.songs.filter((s) => s.id !== songId) }));
export const removeFavorite = (songId: number) => change((s) => ({ favorites: s.favorites.filter((f) => f.id !== songId) }));

export const clearRecent = () => change(() => ({ recent: [] }));
export const recordOpened = (song: SavedSong) =>
  change((s) => ({ recent: [only(song), ...s.recent.filter((r) => sameSong(r.id) !== sameSong(song.id))].slice(0, RECENT_MAX) }));

/** The songs of a list by its address: one of the reader's lists, "favorites" or "recent". */
export function songsOf(saved: Saved, id: string): SavedSong[] | null {
  if (id === "favorites" || id === "recent") return saved[id];
  return saved.lists.find((l) => l.id === id)?.songs ?? null;
}

// ── A list sent as a link ──────────────────────────────────────────────────

/** The address of a page that shows this list on anyone's phone, and lets them keep it. */
export function shareRoute(name: string, songs: SavedSong[]): string {
  const q = new URLSearchParams({ name, songs: songs.slice(0, LINK_MAX).map((s) => s.id).join(".") });
  return `lists/shared?${q}`;
}

export function readShared(query: URLSearchParams): { name: string; ids: number[] } {
  const ids = (query.get("songs") ?? "").split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  return { name: (query.get("name") ?? "").trim().slice(0, NAME_MAX) || "Shared list", ids: [...new Set(ids)].slice(0, LINK_MAX) };
}
