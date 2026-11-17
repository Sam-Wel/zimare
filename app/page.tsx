"use client";

import { useCallback, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Header } from "@/components/layout/header";
import { OrnamentDivider } from "@/components/layout/ornament-divider";
import { MIC_SECTIONS, NAV_SECTIONS, type SectionId } from "@/components/layout/nav-sections";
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

// The open section lives in the URL hash (#krar), so sections can be
// linked to and the back button moves between them.
function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

function sectionFromHash(hash: string): SectionId {
  const id = hash.replace(/^#/, "");
  return NAV_SECTIONS.some((s) => s.id === id) ? (id as SectionId) : "tuner";
}

export default function Home() {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => ""
  );
  const activeSection = sectionFromHash(hash);
  const setActiveSection = useCallback((id: SectionId) => {
    window.location.hash = id;
  }, []);
  const isKrar = activeSection === "krar";

  return (
    <>
      <Header activeSection={activeSection} onSectionChange={setActiveSection} />
      {MIC_SECTIONS.has(activeSection) && <MicBar />}

      <main
        className={cn(
          "mx-auto w-full flex-1",
          isKrar ? "max-w-6xl px-3 pt-3 sm:px-4" : "max-w-3xl px-4 py-8"
        )}
      >
        {/*
          key={activeSection} forces a full remount on every section switch,
          which replays the initial->animate transition below — the same
          entry-animation effect AnimatePresence would give us, without its
          exit-animation bookkeeping (which, combined with Turbopack + React
          19 here, was leaving previous sections stuck in the DOM instead of
          unmounting — verified via headless DOM inspection, not a visual
          guess). A plain remount is simpler and gives up nothing since we
          never actually need an *exit* animation, just an entrance one.
        */}
        <motion.div
          key={activeSection}
          // No entrance move for the krar: its focus mode is a fixed,
          // full-screen layer, which a moving parent would drag along.
          initial={isKrar ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {activeSection === "tuner" && <Tuner />}
          {activeSection === "key" && <KeyDetector />}
          {isKrar && <KrarSection />}
          {activeSection === "playlist" && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Mezmur, browsed by musical key. Tap a key to play its playlist.
              </p>
              <PlaylistGrid />
            </div>
          )}
          {activeSection === "mezmur" && <MezmurSection />}
        </motion.div>
      </main>

      {/* The krar fills the screen like an instrument; no footer under it. */}
      {!isKrar && (
        <footer className="mt-auto">
          <OrnamentDivider />
          <p className="py-4 text-center font-heading text-sm text-muted-foreground">
            ዝማሬ · Zimare
          </p>
        </footer>
      )}
    </>
  );
}
