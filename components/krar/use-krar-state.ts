"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_QENET, QENETS, STRING_COUNT, type QenetId, type Voice } from "@/lib/qenet";
import { FIT, MAX_ZOOM, clampView, type Orientation, type View } from "./runtime";

export type LabelMode = "note" | "number";

export interface KrarSettings {
  qenet: QenetId;
  tonic: number; // pitch class of the tonic, 0 = C
  voice: Voice;
  offsets: number[]; // cents each string is off its qenet note
  volume: number;
  warmth: number;
  haptics: boolean;
  labels: LabelMode;
  mirror: boolean;
  preview: boolean; // play an arpeggio when the qenet or key changes
  assist: boolean; // snap to the qenet note when close ("Help me tune")
  coachDone: boolean;
  focus: boolean; // only the krar on screen, every bar hidden
  views: Record<ViewKey, View>; // zoom, per orientation, in and out of focus mode
}

const STORAGE_KEY = "zimare.krar.v1";

const zeroOffsets = () => Array.from({ length: STRING_COUNT }, () => 0);

// Focus mode keeps its own zoom: zoomed in to play there, the whole krar
// (pegs and all) is still there to tune with when the controls come back.
export type ViewKey = Orientation | `focus-${Orientation}`;
const VIEW_KEYS: ViewKey[] = ["upright", "sideways", "focus-upright", "focus-sideways"];
export const viewKey = (focus: boolean, orientation: Orientation): ViewKey =>
  focus ? `focus-${orientation}` : orientation;
export const FIT_VIEWS: Record<ViewKey, View> = {
  upright: FIT,
  sideways: FIT,
  "focus-upright": FIT,
  "focus-sideways": FIT,
};

export const DEFAULT_SETTINGS: KrarSettings = {
  qenet: DEFAULT_QENET,
  tonic: 0,
  voice: 0,
  offsets: zeroOffsets(),
  volume: 0.85,
  warmth: 0.6,
  haptics: true,
  labels: "note",
  mirror: false,
  preview: true,
  assist: true,
  coachDone: false,
  focus: false,
  views: FIT_VIEWS,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function num(v: unknown, lo: number, hi: number, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function view(v: unknown): View {
  if (!v || typeof v !== "object") return FIT;
  const o = v as Partial<Record<keyof View, unknown>>;
  return clampView({ zoom: num(o.zoom, 1, MAX_ZOOM, 1), cx: num(o.cx, 0, 1, 0.5), cy: num(o.cy, 0, 1, 0.5) });
}

// Reads saved settings, keeping only values that still make sense, so an
// old or hand-edited entry can never break the instrument.
function load(): KrarSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<Record<keyof KrarSettings, unknown>>;
    const d = DEFAULT_SETTINGS;
    const qenet = QENETS.some((q) => q.id === p.qenet) ? (p.qenet as QenetId) : d.qenet;
    const voice = p.voice === -1 || p.voice === 0 || p.voice === 1 ? p.voice : d.voice;
    const offsets =
      Array.isArray(p.offsets) && p.offsets.length === STRING_COUNT
        ? p.offsets.map((o) => num(o, -1200, 1200, 0))
        : zeroOffsets();
    return {
      qenet,
      tonic: Math.round(num(p.tonic, 0, 11, d.tonic)),
      voice,
      offsets,
      volume: num(p.volume, 0, 1, d.volume),
      warmth: num(p.warmth, 0, 1, d.warmth),
      haptics: bool(p.haptics, d.haptics),
      labels: p.labels === "number" ? "number" : "note",
      mirror: bool(p.mirror, d.mirror),
      preview: bool(p.preview, d.preview),
      assist: bool(p.assist, d.assist),
      coachDone: bool(p.coachDone, d.coachDone),
      focus: bool(p.focus, d.focus),
      views: Object.fromEntries(
        VIEW_KEYS.map((k) => [k, view((p.views as Record<string, unknown> | undefined)?.[k])])
      ) as Record<ViewKey, View>,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useKrarState() {
  const [settings, setSettings] = useState<KrarSettings>(load);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // private mode or storage full: settings just won't persist
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [settings]);

  const update = useCallback((patch: Partial<KrarSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  // Retuning to a new qenet, key or voice tunes every string fresh, as a
  // player does on a real krar.
  const setQenet = useCallback((qenet: QenetId) => {
    setSettings((s) => ({ ...s, qenet, offsets: zeroOffsets() }));
  }, []);
  const setTonic = useCallback((tonic: number) => {
    setSettings((s) => ({ ...s, tonic, offsets: zeroOffsets() }));
  }, []);
  const setVoice = useCallback((voice: Voice) => {
    setSettings((s) => ({ ...s, voice, offsets: zeroOffsets() }));
  }, []);
  const setOffset = useCallback((i: number, cents: number) => {
    setSettings((s) => {
      const offsets = s.offsets.slice();
      offsets[i] = clamp(Math.round(cents * 10) / 10, -1200, 1200);
      return { ...s, offsets };
    });
  }, []);
  const resetOffsets = useCallback(() => {
    setSettings((s) => ({ ...s, offsets: zeroOffsets() }));
  }, []);
  const setView = useCallback((key: ViewKey, v: View) => {
    setSettings((s) => ({ ...s, views: { ...s.views, [key]: clampView(v) } }));
  }, []);

  return { settings, update, setQenet, setTonic, setVoice, setOffset, resetOffsets, setView };
}
