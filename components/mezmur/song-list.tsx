"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ListPlus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { BOOKS } from "@/lib/constants";
import { useIsAdmin } from "@/lib/admin";
import { foldGeez } from "@/lib/geez";
import { pigmentOf, themeLabel } from "@/lib/themes";
import type { Song } from "@/lib/song-index";
import { Medallion } from "@/components/ornament/ornaments";
import { Ruled, plainButton } from "@/components/shared/cards";

const STEP = 40;

export const songGroup = (song: Song) => (song.topics.length ? pigmentOf(song.topics[0]) : null);

// What the button at the end of a row does: ask which list the song goes to, or, while the reader is
// filling one list, put the song in it or take it out.
export type RowAction = { kind: "ask"; onAsk: (song: Song) => void } | { kind: "fill"; has: (id: number) => boolean; onToggle: (song: Song) => void };

function ActionButton({ song, action }: { song: Song; action: RowAction }) {
  const fill = action.kind === "fill";
  const on = fill && action.has(song.id);
  return (
    <button
      type="button"
      aria-label={fill ? `${on ? "Remove" : "Add"} ${song.title}` : `Add ${song.title} to a list`}
      aria-pressed={fill ? on : undefined}
      onClick={() => (fill ? action.onToggle(song) : action.onAsk(song))}
      className={cn(
        "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        on ? "bg-primary text-primary-foreground" : fill ? "border border-input text-primary" : "text-muted-foreground hover:bg-foreground/6 hover:text-foreground"
      )}
    >
      {on ? <Check className="size-5.5" strokeWidth={2.6} /> : fill ? <Plus className="size-5.5" /> : <ListPlus className="size-5.5" />}
    </button>
  );
}

function Row({ song, href, onOpen, action }: { song: Song; href: string; onOpen: () => void; action: RowAction }) {
  const admin = useIsAdmin();
  const line = foldGeez(song.first_line);
  const title = foldGeez(song.title);
  // The first line helps tell songs with one title apart; left out when it only says the title again.
  const showLine = line !== title;
  return (
    <li className="flex items-center border-b border-border last:border-0 [contain-intrinsic-size:auto_92px] [content-visibility:auto]">
      <a
        href={href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          onOpen();
        }}
        className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pr-2 outline-none hover:bg-foreground/4 focus-visible:bg-foreground/8 sm:gap-4"
      >
        <Medallion group={songGroup(song)}>{song.number ?? "–"}</Medallion>
        <span className="min-w-0 flex-1">
          <span className="block font-heading text-[1.1875rem] leading-snug font-semibold">
            {song.title}
          </span>
          {showLine && (
            <span className="mt-0.5 block truncate font-heading text-[0.9375rem] text-foreground/70">{song.first_line}</span>
          )}
          <span className="mt-1 block truncate text-[0.8125rem] text-muted-foreground">
            {[admin && song.book && (BOOKS[song.book] ?? song.book), song.singer].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="hidden max-w-[34%] shrink-0 flex-col items-end gap-0.5 text-right sm:flex">
          {song.topics.slice(0, 2).map((t) => (
            <span key={t} data-group={pigmentOf(t)} className="pigment font-heading text-[0.875rem] text-pigment-text">
              {themeLabel(t)}
            </span>
          ))}
        </span>
      </a>
      <ActionButton song={song} action={action} />
    </li>
  );
}

/** The songs, a screenful at a time; more appear as the end comes near. `key` it by the filters. */
export function SongList({
  songs,
  inWords,
  hrefOf,
  onOpen,
  action,
}: {
  songs: Song[];
  inWords: number;
  hrefOf: (song: Song) => string;
  onOpen: (song: Song) => void;
  action: RowAction;
}) {
  const [shown, setShown] = useState(STEP);
  const end = useRef<HTMLDivElement>(null);
  const more = shown < songs.length;

  useEffect(() => {
    if (!more || !end.current) return;
    const watch = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setShown((n) => n + STEP),
      { rootMargin: "900px" }
    );
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [more, shown]);

  const firstInWords = songs.length - inWords;
  const part = (from: number, to: number) =>
    songs.slice(from, Math.min(to, shown)).map((s) => <Row key={s.id} song={s} href={hrefOf(s)} onOpen={() => onOpen(s)} action={action} />);

  return (
    <>
      {firstInWords > 0 && (
        <Ruled>
          <ul>{part(0, firstInWords)}</ul>
        </Ruled>
      )}
      {inWords > 0 && shown > firstInWords && (
        <>
          <h2 className="mt-7 mb-2.5 font-heading text-lg font-bold">
            Found in the words <span className="font-normal text-muted-foreground tabular-nums">{inWords}</span>
          </h2>
          <Ruled>
            <ul>{part(firstInWords, songs.length)}</ul>
          </Ruled>
        </>
      )}
      <div ref={end} />
      {more && (
        <button
          type="button"
          onClick={() => setShown((n) => n + STEP)}
          className={`${plainButton} mx-auto my-6 flex`}
        >
          Show more
        </button>
      )}
    </>
  );
}
