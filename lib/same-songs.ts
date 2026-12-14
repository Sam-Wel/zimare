import groups from "./same-songs.json";

// The books print many songs more than once: the three share songs, and two of them repeat some in a
// later chapter. Each group holds the ids of one song's printings, the fullest first. It was made by
// comparing every song with every other, and the doubtful ones were read; songs that only share their
// words but name another saint or feast are not in one group. Nothing is left out of the database.

const place = new Map<number, { song: number; nth: number }>();
for (const g of groups) g.forEach((id, nth) => place.set(id, { song: g[0], nth }));

/** One id for all the printings of a song. */
export const sameSong = (id: number): number => place.get(id)?.song ?? id;

/** 0 for the printing to show when there is a choice, then 1, 2 … */
export const nthPrinting = (id: number): number => place.get(id)?.nth ?? 0;
