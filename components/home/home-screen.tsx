"use client";

import { flushSync } from "react-dom";
import { Clock, Heart, ListMusic, Plus, Search, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { goTo } from "@/lib/route";
import { BOOKS } from "@/lib/constants";
import { useIsAdmin } from "@/lib/admin";
import { BOOK_ORDER, countSongs, tally, useSongs } from "@/lib/song-index";
import { useSaved } from "@/lib/my-lists";
import { HOME_THEMES, PICTURES } from "@/lib/pictures";
import { themeLabel } from "@/lib/themes";
import { barButton } from "@/components/layout/header";
import { Arch, Cross, Fringe, HaragBand } from "@/components/ornament/ornaments";
import { SectionTitle, textLink } from "@/components/shared/cards";
import { HashLink } from "@/components/shared/hash-link";

const number = (n: number) => n.toLocaleString("en");

function openSearch() {
  // Drawn at once, so the box is there to take the cursor and the phone raises its keyboard.
  flushSync(() => goTo("mezmur"));
  document.getElementById("mezmur-search")?.focus();
}

function Canopy({ total }: { total: number | null }) {
  return (
    <header>
      <div className="bg-canopy text-ivory">
        <div className="mx-auto max-w-6xl px-4 pt-3 pb-6 md:pt-8 md:pb-10 lg:px-6">
          <div className="flex items-start justify-between md:justify-center">
            <div className="md:text-center">
              <h1 className="font-heading text-[2.75rem] leading-tight font-bold md:text-6xl">ዝማሬ</h1>
              <p className="text-[0.9375rem] text-ivory/85 md:mt-1 md:text-lg">{total ? `${number(total)} mezmur` : "Mezmur"}</p>
            </div>
            <HashLink to="settings" aria-label="Settings" className={cn(barButton, "-mr-2 md:hidden")}>
              <Settings className="size-5.5" />
            </HashLink>
          </div>
          <button
            type="button"
            onClick={openSearch}
            className="mx-auto mt-5 flex h-13 w-full max-w-xl cursor-text items-center gap-3 rounded-lg bg-card px-4 text-left text-base text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-gold"
          >
            <Search className="size-5 text-primary" /> Title, words or number
          </button>
        </div>
      </div>
      <HaragBand />
      <Fringe />
    </header>
  );
}

function Yours() {
  const saved = useSaved();
  const chip = "flex min-h-12 max-w-full items-center gap-2 rounded-lg border border-input bg-card px-3.5 text-[0.9375rem] font-medium outline-none hover:border-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50";
  const count = (n: number) => <span className="text-muted-foreground tabular-nums">{n}</span>;
  return (
    <section className="mt-6">
      <SectionTitle>Your songs</SectionTitle>
      <div className="flex flex-wrap gap-2.5">
        <HashLink to="lists/favorites" className={chip}>
          <Heart className="size-4.5 shrink-0 text-primary" /> Favorites {count(saved.favorites.length)}
        </HashLink>
        <HashLink to="lists/recent" className={chip}>
          <Clock className="size-4.5 shrink-0 text-primary" /> Recent {count(saved.recent.length)}
        </HashLink>
        {saved.lists.slice(0, 6).map((l) => (
          <HashLink key={l.id} to={`lists/${l.id}`} className={chip}>
            <ListMusic className="size-4.5 shrink-0 text-primary" /> <span className="truncate font-heading">{l.name}</span> {count(l.songs.length)}
          </HashLink>
        ))}
        <HashLink to="lists?new" className={cn(chip, "border-dashed bg-transparent")}>
          <Plus className="size-4.5 shrink-0 text-primary" /> List for an occasion
        </HashLink>
      </div>
    </section>
  );
}

const COVERS: Record<string, string> = { hymn_book: "feasts", orthodox_mezmurat: "saints", ephrata: "mary", sudan: "feasts", ethiopia_tigrinya: "saints", cairo: "mary", cairo_2: "god" };

export function HomeScreen() {
  const { songs } = useSongs();
  const admin = useIsAdmin();
  const perTheme = tally(songs ?? [], (s) => s.topics);
  const perBook = tally(songs ?? [], (s) => (s.book ? [s.book] : []));
  const count = (n: number | undefined) => <span className="block min-h-5 text-sm text-muted-foreground tabular-nums">{songs && `${number(n ?? 0)} songs`}</span>;

  return (
    <>
      <Canopy total={songs && countSongs(songs)} />
      <div className="mx-auto max-w-6xl px-4 pb-12 lg:px-6">
        <Yours />

        <section className="mt-9">
          <SectionTitle
            action={
              <HashLink to="themes" className={textLink}>
                All themes
              </HashLink>
            }
          >
            Themes
          </SectionTitle>
          <div className="grid grid-cols-3 gap-x-3.5 gap-y-5 sm:grid-cols-4 lg:grid-cols-6 lg:gap-x-6 lg:gap-y-7">
            {HOME_THEMES.map((theme, i) => (
              <HashLink key={theme} to={`mezmur?theme=${encodeURIComponent(theme)}`} className="group text-center outline-none">
                <Arch picture={PICTURES[theme]} eager={i < 6} className="transition-colors group-hover:bg-gold group-focus-visible:ring-3 group-focus-visible:ring-ring" />
                <span className="mt-2 block font-heading text-[1.0625rem] leading-tight font-bold">{themeLabel(theme)}</span>
                {count(perTheme.get(theme))}
              </HashLink>
            ))}
          </div>
        </section>

        {admin && (
        <section className="mt-10">
          <SectionTitle
            action={
              <HashLink to="mezmur" className={textLink}>
                All songs
              </HashLink>
            }
          >
            Books
          </SectionTitle>
          <div className="grid grid-cols-3 gap-3.5 sm:max-w-xl sm:gap-6">
            {BOOK_ORDER.map((b) => (
              <HashLink key={b} to={`mezmur?book=${b}&sort=book`} className="group outline-none">
                {/* a cover of tooled leather: spine, ruled frame, cross */}
                <span
                  data-group={COVERS[b]}
                  className="pigment relative grid aspect-3/4 place-items-center rounded-l-sm rounded-r-lg bg-pigment bg-linear-to-r from-black/35 from-0% via-black/35 via-7% to-transparent to-7% shadow-md shadow-black/25 group-focus-visible:ring-3 group-focus-visible:ring-ring"
                >
                  <span className="absolute inset-y-2.5 right-2.5 left-[calc(7%+0.625rem)] rounded-xs border border-gold outline-1 outline-offset-3 outline-gold/50" />
                  <Cross className="ml-[7%] w-[38%] text-gold" />
                </span>
                <span className="mt-2 block text-[0.9375rem] leading-tight font-semibold">{BOOKS[b]}</span>
                {count(perBook.get(b))}
              </HashLink>
            ))}
          </div>
        </section>
        )}
      </div>
    </>
  );
}
