"use client";

import { ArrowLeft, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { goBack } from "@/lib/route";
import { HashLink } from "@/components/shared/hash-link";
import { PAGES, TABS, type SectionId } from "./nav-sections";

export const barButton =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-gold/70 disabled:cursor-default disabled:opacity-40";

/**
 * The wine-coloured bar at the top. On a phone: the way back and the page's title; on a wider screen:
 * the links that a phone has at its foot. `back` is the page above this one, when there is one.
 */
export function Header({ section, back, hideOnPhone }: { section: SectionId; back: string | null; hideOnPhone: boolean }) {
  const tab = PAGES[section].under ?? section;
  return (
    <header className={cn("sticky top-0 z-30 h-(--header-h) bg-canopy text-ivory", section !== "home" && "border-b-2 border-gold", hideOnPhone && "max-md:hidden")}>
      <div className="mx-auto flex h-full max-w-6xl items-center gap-1 px-2 md:gap-3 md:px-4 lg:px-6">
        {back && (
          <button type="button" aria-label="Back" onClick={() => goBack(back)} className={cn(barButton, "md:-ml-2")}>
            <ArrowLeft className="size-5.5" />
          </button>
        )}
        <p className={cn("truncate font-heading text-xl font-bold md:hidden", !back && "pl-2")}>{PAGES[section].title}</p>
        <HashLink to="home" className="hidden items-baseline gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-gold/70 md:flex">
          <span className="font-heading text-2xl font-bold">ዝማሬ</span>
          <span className="text-sm font-medium text-ivory/75">Zimare</span>
        </HashLink>
        <nav aria-label="Main" className="ml-auto hidden h-full items-center gap-1 md:flex">
          {TABS.map((t) => (
            <HashLink
              key={t.id}
              to={t.id}
              aria-current={t.id === tab && section !== "settings" ? "page" : undefined}
              className="flex h-full items-center border-y-3 border-transparent px-3.5 text-[0.9375rem] font-medium text-ivory/85 outline-none hover:text-ivory focus-visible:bg-white/10 aria-[current=page]:border-b-gold aria-[current=page]:text-ivory"
            >
              {t.label}
            </HashLink>
          ))}
          <HashLink to="settings" aria-label="Settings" title="Settings" className={cn(barButton, section === "settings" && "text-gold")}>
            <Settings className="size-5" />
          </HashLink>
        </nav>
      </div>
    </header>
  );
}
