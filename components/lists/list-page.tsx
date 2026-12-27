"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Share, Trash2, X } from "lucide-react";
import { BOOKS } from "@/lib/constants";
import { useIsAdmin } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { goTo } from "@/lib/route";
import { useSongs, type Song } from "@/lib/song-index";
import {
  LINK_MAX, NAME_MAX, clearRecent, createList, deleteList, moveSong, readShared, renameList, shareRoute, removeFavorite, removeFromList, songsOf, useSaved,
  type SavedSong,
} from "@/lib/my-lists";
import { pictureNamed, pictureOf } from "@/lib/pictures";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Arch } from "@/components/ornament/ornaments";
import { Ruled, plainButton, primaryButton } from "@/components/shared/cards";
import { HashLink } from "@/components/shared/hash-link";
import { UnsavedNote } from "./add-to-list";

const songWord = (n: number) => `${n} ${n === 1 ? "song" : "songs"}`;

function useSongsById() {
  const { songs, failed, retry } = useSongs();
  const byId = useMemo(() => songs && new Map(songs.map((s) => [s.id, s])), [songs]);
  return { byId, failed, retry };
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 cursor-pointer place-items-center rounded-lg text-primary outline-none hover:bg-foreground/6 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-25"
    >
      {children}
    </button>
  );
}

function Rows({ songs, byId, listId, edit }: {
  songs: SavedSong[];
  byId: Map<number, Song> | null;
  listId: string | null; // so that Next and Previous follow the list
  edit?: { onMove?: (id: number, by: -1 | 1) => void; onRemove: (song: SavedSong) => void };
}) {
  const admin = useIsAdmin();
  return (
    <Ruled>
      <ol>
        {songs.map((saved, i) => {
          const song = byId?.get(saved.id);
          const gone = byId !== null && !song;
          const picture = song && pictureOf(song);
          const title = song?.title ?? saved.title;
          const about = song ? [admin && song.book && (BOOKS[song.book] ?? song.book), admin && song.number, song.singer].filter(Boolean).join(" · ") : gone ? "No longer in the app" : " ";
          const words = (
            <>
              <span className="w-7 shrink-0 font-heading text-lg font-bold text-rubric-text tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className={`block font-heading text-[1.0625rem] leading-snug font-semibold ${gone ? "text-muted-foreground line-through" : ""}`}>{title}</span>
                <span className="block truncate text-[0.8125rem] text-muted-foreground">{about}</span>
              </span>
              {picture && !edit && <Arch picture={picture} className="w-11 p-0.5" />}
            </>
          );
          const row = "flex min-h-16 min-w-0 flex-1 items-center gap-2 py-2.5";
          return (
            <li key={saved.id} className="flex items-center border-b border-border last:border-0">
              {song && !edit ? (
                <HashLink to={`mezmur/${song.key}${listId ? `?list=${listId}` : ""}`} className={`${row} outline-none hover:bg-foreground/4 focus-visible:bg-foreground/8`}>
                  {words}
                </HashLink>
              ) : (
                <div className={row}>{words}</div>
              )}
              {edit && (
                <div className="flex shrink-0">
                  {edit.onMove && (
                    <>
                      <IconButton label={`Move ${title} up`} disabled={i === 0} onClick={() => edit.onMove!(saved.id, -1)}>
                        <ArrowUp className="size-5" />
                      </IconButton>
                      <IconButton label={`Move ${title} down`} disabled={i === songs.length - 1} onClick={() => edit.onMove!(saved.id, 1)}>
                        <ArrowDown className="size-5" />
                      </IconButton>
                    </>
                  )}
                  <IconButton label={`Remove ${title}`} onClick={() => edit.onRemove(saved)}>
                    <X className="size-5 text-rubric-text" />
                  </IconButton>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Ruled>
  );
}

function Heading({ name, count }: { name: string; count: number }) {
  const picture = pictureNamed(name);
  return (
    <div className="flex items-center gap-4 pb-5">
      {picture && <Arch picture={picture} eager className="w-20 sm:w-24" />}
      <div className="min-w-0">
        <h1 className="text-[1.875rem] leading-tight font-bold wrap-anywhere font-heading">{name}</h1>
        <p className="mt-1 text-[0.9375rem] text-muted-foreground tabular-nums">{songWord(count)}</p>
      </div>
    </div>
  );
}

function Missing({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-muted-foreground">{children}</p>
      <HashLink to="lists" replace className={`${primaryButton} mt-6`}>
        My lists
      </HashLink>
    </div>
  );
}

function ShareButton({ name, songs }: { name: string; songs: SavedSong[] }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `${window.location.origin}${window.location.pathname}#${shareRoute(name, songs)}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) await navigator.share({ title: name, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") console.error(err); // AbortError: the reader closed the share sheet
    }
  }
  return (
    <>
      <button type="button" onClick={share} disabled={songs.length === 0} className={cn(plainButton, "px-4")}>
        {copied ? <Check className="size-5" /> : <Share className="size-5" />}
        <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
      </button>
      {songs.length > LINK_MAX && <p className="order-last w-full text-sm text-muted-foreground">A link can hold {LINK_MAX} songs, so it leaves out the last {songs.length - LINK_MAX}.</p>}
    </>
  );
}

/** One of the reader's own lists. */
function OwnList({ id }: { id: string }) {
  const saved = useSaved();
  const { byId } = useSongsById();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const list = saved.lists.find((l) => l.id === id);
  if (!list) return <Missing title="This list isn’t here">It may have been deleted, or made in another browser.</Missing>;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10">
      <UnsavedNote />
      {editing ? (
        <div className="pb-4">
          <label htmlFor="list-name" className="mb-1.5 block text-[0.9375rem] font-medium text-muted-foreground">
            Name
          </label>
          <input
            id="list-name"
            defaultValue={list.name}
            maxLength={NAME_MAX}
            onChange={(e) => e.target.value.trim() && renameList(id, e.target.value)}
            className="h-13 w-full rounded-lg border border-input bg-card px-4 font-heading text-xl font-semibold outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
          />
        </div>
      ) : (
        <Heading name={list.name} count={list.songs.length} />
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {editing ? (
          <>
            <button type="button" onClick={() => setEditing(false)} className={primaryButton}>
              <Check className="size-5" /> Done
            </button>
            <button type="button" onClick={() => setAsking(true)} className={cn(plainButton, "text-rubric-text")}>
              <Trash2 className="size-5" /> Delete list
            </button>
          </>
        ) : (
          <>
            <HashLink to={`mezmur?to=${id}`} className={cn(primaryButton, "px-4 sm:px-6")}>
              <Plus className="size-5" /> Add songs
            </HashLink>
            <ShareButton name={list.name} songs={list.songs} />
            <button type="button" onClick={() => setEditing(true)} className={cn(plainButton, "px-4")}>
              <Pencil className="size-4.5" /> Edit
            </button>
          </>
        )}
      </div>

      {list.songs.length === 0 ? (
        <p className="border-y border-border py-8 text-muted-foreground">No songs yet. Tap “Add songs” to search all the books.</p>
      ) : (
        <Rows
          songs={list.songs}
          byId={byId}
          listId={id}
          edit={editing ? { onMove: (songId, by) => moveSong(id, songId, by), onRemove: (s) => removeFromList(id, s.id) } : undefined}
        />
      )}

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{list.name}”?</AlertDialogTitle>
            <AlertDialogDescription>The list goes away for good. The songs stay in the app.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                goTo("lists", { replace: true });
                deleteList(id);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function KeptSongs({ id }: { id: "favorites" | "recent" }) {
  const saved = useSaved();
  const { byId } = useSongsById();
  const [editing, setEditing] = useState(false);
  const songs = songsOf(saved, id)!;
  const favorites = id === "favorites";
  const name = favorites ? "Favorites" : "Recently opened";
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10">
      <UnsavedNote />
      <Heading name={name} count={songs.length} />
      {songs.length === 0 ? (
        <p className="border-y border-border py-8 text-muted-foreground">
          {favorites ? "Tap the heart on a song to keep it here." : "Songs you open will show up here."}
        </p>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {favorites ? (
              <>
                <ShareButton name={name} songs={songs} />
                <button type="button" onClick={() => setEditing((e) => !e)} className={plainButton}>
                  {editing ? <Check className="size-5" /> : <Pencil className="size-4.5" />} {editing ? "Done" : "Edit"}
                </button>
              </>
            ) : (
              <button type="button" onClick={clearRecent} className={plainButton}>
                <Trash2 className="size-5" /> Clear
              </button>
            )}
          </div>
          <Rows songs={songs} byId={byId} listId={id} edit={favorites && editing ? { onRemove: (s) => removeFavorite(s.id) } : undefined} />
        </>
      )}
    </div>
  );
}

/** A list someone sent as a link. */
function SharedList({ query }: { query: URLSearchParams }) {
  const { byId, failed, retry } = useSongsById();
  const { name, ids } = useMemo(() => readShared(query), [query]);
  if (failed) {
    return (
      <div className="px-4 py-16 text-center">
        <p>The songs could not be loaded. Check your connection.</p>
        <button type="button" onClick={retry} className={`${primaryButton} mt-5`}>
          Try again
        </button>
      </div>
    );
  }
  if (!byId) return <p className="py-16 text-center text-muted-foreground">Opening the list…</p>;
  const songs = ids.flatMap((id) => byId.get(id) ?? []);
  const lost = ids.length - songs.length;
  if (songs.length === 0) return <Missing title="This list is empty">The link may be cut short. Ask for it again.</Missing>;
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10">
      <Heading name={name} count={songs.length} />
      <button type="button" onClick={() => goTo(`lists/${createList(name, songs)}`, { replace: true })} className={`${primaryButton} mb-5`}>
        <Plus className="size-5" /> Save to my lists
      </button>
      {lost > 0 && <p className="mb-4 text-[0.9375rem] text-muted-foreground">{songWord(lost)} in this link {lost === 1 ? "is" : "are"} no longer in the app.</p>}
      <Rows songs={songs} byId={byId} listId={null} />
    </div>
  );
}

export function ListPage({ id, query }: { id: string; query: URLSearchParams }) {
  if (id === "shared") return <SharedList query={query} />;
  if (id === "favorites" || id === "recent") return <KeptSongs key={id} id={id} />;
  return <OwnList key={id} id={id} />;
}
