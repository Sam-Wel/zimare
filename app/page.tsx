"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { parseHash, useHash } from "@/lib/route";
import { useSaved } from "@/lib/my-lists";
import { useApplyTheme } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Header } from "@/components/layout/header";
import { TabBar } from "@/components/layout/tab-bar";
import { MIC_SECTIONS, PAGES, type SectionId } from "@/components/layout/nav-sections";
import { HomeScreen } from "@/components/home/home-screen";
import { InstrumentsScreen } from "@/components/home/instruments-screen";
import { ThemesScreen } from "@/components/home/themes-screen";
import { ListPage } from "@/components/lists/list-page";
import { ListsScreen } from "@/components/lists/lists-screen";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { MicBar } from "@/components/audio/mic-bar";
import { Tuner } from "@/components/tuner/tuner";
import { KeyDetector } from "@/components/key-detector/key-detector";
import { PlaylistGrid } from "@/components/playlist/playlist-grid";
import { MezmurSection } from "@/components/mezmur/mezmur-section";
import { KrarSkeleton } from "@/components/krar/krar-skeleton";

// The 3D krar (three.js) is loaded only when its section is opened, and
// only in the browser, so the other sections stay light.
const KrarSection = dynamic(() => import("@/components/krar/krar-section"), {
  ssr: false,
  loading: () => <KrarSkeleton />,
});

// The open page lives in the URL hash (#krar), so pages can be linked to and the back button moves
// between them. Mezmur keeps its filters and the open song there too (#mezmur/ephrata/166), and a
// list its id (#lists/favorites).
export default function App() {
  const hash = useHash();
  const { section: id, path, query } = useMemo(() => parseHash(hash), [hash]);
  const section: SectionId = id in PAGES ? (id as SectionId) : "home";
  useApplyTheme();

  const isKrar = section === "krar";
  const inSong = section === "mezmur" && path.length > 0;
  const inList = section === "lists" && path.length > 0;
  const { lists } = useSaved();
  const filling = section === "mezmur" && lists.some((l) => l.id === query.get("to")); // not a list deleted since
  const plain = MIC_SECTIONS.has(section) || section === "playlist"; // pages that bring no margins
  const page = inList ? `lists/${path[0]}` : section;
  // The krar and a song page use the whole screen of a phone; filling a list has its own bar.
  const tabs = !isKrar && !inSong && !filling;

  return (
    <>
      <Header section={section} back={inList ? "lists" : (PAGES[section].under ?? null)} hideOnPhone={inSong || section === "home"} />
      {MIC_SECTIONS.has(section) && <MicBar />}

      <main className={cn("w-full flex-1", isKrar && "dark bg-background px-3 pt-3 text-foreground sm:px-4", plain && "mx-auto max-w-3xl px-4 py-4", tabs && "max-md:pb-(--tabs-h)")}>
        {/*
          key={page} forces a full remount on every section switch,
          which replays the initial->animate transition below — the same
          entry-animation effect AnimatePresence would give us, without its
          exit-animation bookkeeping (which, combined with Turbopack + React
          19 here, was leaving previous sections stuck in the DOM instead of
          unmounting — verified via headless DOM inspection, not a visual
          guess). A plain remount is simpler and gives up nothing since we
          never actually need an *exit* animation, just an entrance one.
        */}
        <motion.div
          key={page}
          // No entrance move for the krar: its focus mode is a fixed,
          // full-screen layer, which a moving parent would drag along. The
          // same goes for the filter button at the foot of the mezmur list. Home
          // is joined to the header above it.
          initial={isKrar || section === "mezmur" || section === "home" ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {section === "home" && <HomeScreen />}
          {section === "themes" && <ThemesScreen />}
          {section === "mezmur" && <MezmurSection />}
          {section === "lists" && (path[0] ? <ListPage id={path[0]} query={query} /> : <ListsScreen naming={query.has("new")} />)}
          {section === "instruments" && <InstrumentsScreen />}
          {section === "settings" && <SettingsScreen />}
          {section === "tuner" && <Tuner />}
          {section === "key" && <KeyDetector />}
          {isKrar && (
            <div className="mx-auto max-w-6xl">
              <KrarSection />
            </div>
          )}
          {section === "playlist" && (
            <div className="flex flex-col gap-4">
              <p className="text-[0.9375rem] text-muted-foreground">Mezmur, browsed by musical key. Tap a key to play its playlist.</p>
              <PlaylistGrid />
            </div>
          )}
        </motion.div>
      </main>

      {tabs && <TabBar section={section} />}
    </>
  );
}
