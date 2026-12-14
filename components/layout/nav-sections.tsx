import { BookOpenText, Church, Guitar, Headphones, KeyRound, ListMusic, Music2, type LucideIcon } from "lucide-react";

export type SectionId =
  | "home" | "mezmur" | "lists" | "instruments"
  | "settings" | "themes" | "tuner" | "key" | "krar" | "playlist";

// The bar at the foot of a phone, and the links in the header of a wider screen.
export const TABS: readonly { id: SectionId; label: string; icon: LucideIcon }[] = [
  { id: "home", label: "Home", icon: Church },
  { id: "mezmur", label: "Songs", icon: BookOpenText },
  { id: "lists", label: "My lists", icon: ListMusic },
  { id: "instruments", label: "Instruments", icon: Guitar },
];

// Every page: its title, and the tab it belongs to when it isn't one itself.
export const PAGES: Record<SectionId, { title: string; under?: SectionId }> = {
  home: { title: "Home" },
  mezmur: { title: "Songs" },
  lists: { title: "My lists" },
  instruments: { title: "Instruments" },
  settings: { title: "Settings", under: "home" },
  themes: { title: "All themes", under: "home" },
  tuner: { title: "Tuner", under: "instruments" },
  key: { title: "Key Detector", under: "instruments" },
  krar: { title: "Krar", under: "instruments" },
  playlist: { title: "Mezmur Playlist", under: "instruments" },
};

export const INSTRUMENTS = [
  { id: "krar", label: "Krar", note: "Play and tune the 3D krar", icon: Guitar, group: "feasts" },
  { id: "tuner", label: "Tuner", note: "Tune with your microphone", icon: Music2, group: "god" },
  { id: "key", label: "Key Detector", note: "Find the key of a song", icon: KeyRound, group: "saints" },
  { id: "playlist", label: "Mezmur Playlist", note: "Listen, sorted by key", icon: Headphones, group: "mary" },
] as const;

// Sections that need microphone access — the mic bar only shows for these.
export const MIC_SECTIONS = new Set<SectionId>(["tuner", "key"]);
