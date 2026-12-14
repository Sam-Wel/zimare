"use client";

import { useState } from "react";
import { Clock, Heart, ListMusic, Plus } from "lucide-react";
import { goTo } from "@/lib/route";
import { createList, useSaved } from "@/lib/my-lists";
import { pictureNamed } from "@/lib/pictures";
import type { ThemeGroupKey } from "@/lib/themes";
import { Arch, Medallion } from "@/components/ornament/ornaments";
import { Ruled, SectionTitle, plainButton } from "@/components/shared/cards";
import { HashLink } from "@/components/shared/hash-link";
import { NewList } from "./new-list";
import { UnsavedNote } from "./add-to-list";

function Row({ to, name, count, icon: Icon, group, own }: { to: string; name: string; count: number; icon: typeof Heart; group: ThemeGroupKey; own?: boolean }) {
  const picture = own ? pictureNamed(name) : null;
  return (
    <li className="border-b border-border last:border-0">
      <HashLink to={to} className="flex min-h-18 items-center gap-4 py-2.5 outline-none hover:bg-foreground/4 focus-visible:bg-foreground/8">
        {picture ? (
          <Arch picture={picture} className="w-12 p-0.5" />
        ) : (
          <Medallion group={group}>
            <Icon className="size-5" />
          </Medallion>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.125rem] font-semibold font-heading">{name}</span>
          <span className="block text-sm text-muted-foreground tabular-nums">
            {count} {count === 1 ? "song" : "songs"}
          </span>
        </span>
      </HashLink>
    </li>
  );
}

/** `naming`: opened to make a new list. */
export function ListsScreen({ naming: startNaming }: { naming: boolean }) {
  const saved = useSaved();
  const [naming, setNaming] = useState(startNaming);
  const first = saved.lists.length === 0;
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10">
      <h1 className="sr-only">My lists</h1>
      <UnsavedNote />
      <Ruled>
        <ul>
          <Row to="lists/favorites" name="Favorites" count={saved.favorites.length} icon={Heart} group="feasts" />
          <Row to="lists/recent" name="Recently opened" count={saved.recent.length} icon={Clock} group="god" />
        </ul>
      </Ruled>

      <section className="mt-8">
        <SectionTitle>For special occasions</SectionTitle>
        {!first && (
          <Ruled className="mb-5">
            <ul>
              {saved.lists.map((l) => (
                <Row key={l.id} to={`lists/${l.id}`} name={l.name} count={l.songs.length} icon={ListMusic} group="other" own />
              ))}
            </ul>
          </Ruled>
        )}
        {first || naming ? (
          <div>
            <p className="mb-3">Name the occasion, then add its songs in the order you will sing them.</p>
            <NewList onCreate={(name) => goTo(`lists/${createList(name)}`)} />
          </div>
        ) : (
          <button type="button" onClick={() => setNaming(true)} className={`${plainButton} w-full`}>
            <Plus className="size-5" /> New list
          </button>
        )}
        <p className="mt-5 text-sm text-muted-foreground">
          Lists are kept in this browser, on this phone or computer only. Clearing the browser&apos;s data removes them, and Safari can do that after a week
          without a visit. Share a list to keep its link.
        </p>
      </section>
    </div>
  );
}
