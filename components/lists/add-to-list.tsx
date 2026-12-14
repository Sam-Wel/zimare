"use client";

import { useState } from "react";
import { Check, Heart, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { createList, hasSong, toggleFavorite, toggleInList, useListsUnsaved, useSaved, type SavedSong } from "@/lib/my-lists";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Ruled } from "@/components/shared/cards";
import { NewList } from "./new-list";

export function UnsavedNote() {
  const unsaved = useListsUnsaved();
  if (!unsaved) return null;
  return (
    <p role="status" className="mb-4 rounded-lg bg-destructive/12 px-4 py-3 text-[0.9375rem]">
      This browser isn&apos;t letting the app save, so your lists will be lost when you close the page. Private browsing can cause this.
    </p>
  );
}

function Row({ name, count, on, icon, onClick }: { name: string; count: number; on: boolean; icon?: React.ReactNode; onClick: () => void }) {
  return (
    <li className="border-b border-border last:border-0">
      <button type="button" aria-pressed={on} onClick={onClick} className="flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left outline-none hover:bg-foreground/4 focus-visible:bg-foreground/8">
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.0625rem] font-semibold font-heading">{name}</span>
          <span className="block text-[0.8125rem] text-muted-foreground tabular-nums">
            {count} {count === 1 ? "song" : "songs"}
          </span>
        </span>
        <span className={cn("grid size-7 place-items-center rounded-md border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
          {on && <Check className="size-4.5" strokeWidth={3} />}
        </span>
      </button>
    </li>
  );
}

/** Puts one song in any of the reader's lists, or in a new one. */
export function AddToList({ song, onClose }: { song: SavedSong | null; onClose: () => void }) {
  const saved = useSaved();
  const [naming, setNaming] = useState(false);
  // the sheet keeps its song while it slides away
  const [last, setLast] = useState(song);
  if (song && song !== last) {
    setLast(song);
    setNaming(false);
  }
  return (
    <Sheet open={song !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="max-h-[86dvh] gap-0 rounded-t-xl text-base sm:mx-auto sm:max-w-md data-[side=bottom]:sm:bottom-6 sm:rounded-xl">
        <SheetHeader className="px-5 pt-5 pr-14 pb-3">
          <SheetTitle className="font-heading text-xl font-bold">Add to a list</SheetTitle>
          <p className="truncate font-heading text-[0.9375rem] text-muted-foreground">{last?.title}</p>
        </SheetHeader>
        {last && (
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <UnsavedNote />
            <Ruled>
              <ul>
                <Row
                  name="Favorites"
                  count={saved.favorites.length}
                  on={hasSong(saved.favorites, last.id)}
                  onClick={() => toggleFavorite(last)}
                  icon={<Heart className="size-5 text-rubric-text" fill="currentColor" />}
                />
                {saved.lists.map((l) => (
                  <Row key={l.id} name={l.name} count={l.songs.length} on={hasSong(l.songs, last.id)} onClick={() => toggleInList(l.id, last)} />
                ))}
              </ul>
            </Ruled>
            <div className="mt-4">
              {naming || saved.lists.length === 0 ? (
                <>
                  <h3 className="mb-2 font-heading text-lg font-bold">New list</h3>
                  <NewList
                    button="Create and add this song"
                    onCreate={(name) => {
                      createList(name, [last]);
                      setNaming(false);
                    }}
                  />
                </>
              ) : (
                <button type="button" onClick={() => setNaming(true)} className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Plus className="size-5" /> New list
                </button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
