"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { KrarSynth, t60For } from "@/lib/krar-synth";
import { ARPEGGIO_ORDER, STRING_COUNT, krarTargets, midiToFreq } from "@/lib/qenet";
import { useLazyRef, type RuntimeRef } from "./runtime";
import type { KrarSettings } from "./use-krar-state";

export interface PluckOpts {
  delay?: number; // seconds
  silentFeedback?: boolean;
}

export interface KrarEngine {
  unlock: () => void;
  pluck: (i: number, velocity: number, opts?: PluckOpts) => void;
  strum: (velocity?: number) => void;
  arpeggio: () => void;
  freqOf: (i: number) => number;
  setLive: (i: number, cents: number) => void;
  ensureRinging: (i: number) => void;
  isRinging: (i: number) => boolean;
  tick: () => void;
  displayOrder: number[];
}

function haptic(on: boolean, ms = 6) {
  if (!on) return;
  try {
    if ("vibrate" in navigator) navigator.vibrate(ms);
  } catch {
    // not supported
  }
}

export function useKrarEngine(
  settings: KrarSettings,
  rtRef: RuntimeRef,
  onPlucked: (i: number, delay: number) => void
): KrarEngine {
  const synthRef = useLazyRef(() => new KrarSynth(STRING_COUNT));
  const settingsRef = useRef(settings);
  const onPluckedRef = useRef(onPlucked);
  useLayoutEffect(() => {
    settingsRef.current = settings;
    onPluckedRef.current = onPlucked;
  });

  useEffect(() => {
    const synth = synthRef.current;
    return () => synth.dispose();
  }, [synthRef]);

  const targets = useMemo(
    () => krarTargets(settings.qenet, settings.tonic, settings.voice),
    [settings.qenet, settings.tonic, settings.voice]
  );

  // Keep the runtime (read every frame) in step with the saved tuning, and
  // let the synth prepare the new sounds in idle time.
  useEffect(() => {
    const r = rtRef.current;
    const synth = synthRef.current;
    r.targets = targets;
    for (let i = 0; i < STRING_COUNT; i++) {
      if (r.dragPeg !== i) r.liveOffsets[i] = settings.offsets[i];
    }
    synth.setTargets(targets.map((m, i) => midiToFreq(m + settings.offsets[i] / 100)));
    for (let i = 0; i < STRING_COUNT; i++) {
      synth.bend(i, midiToFreq(targets[i] + r.liveOffsets[i] / 100));
    }
    r.invalidate();
  }, [targets, settings.offsets, rtRef, synthRef]);

  useEffect(() => synthRef.current.setVolume(settings.volume), [synthRef, settings.volume]);
  useEffect(() => synthRef.current.setWarmth(settings.warmth), [synthRef, settings.warmth]);

  // Physical left→right order on screen (the mirror flips it).
  const displayOrder = useMemo(() => {
    const order = Array.from({ length: STRING_COUNT }, (_, i) => i);
    return settings.mirror ? order.reverse() : order;
  }, [settings.mirror]);

  const freqOf = useCallback(
    (i: number) => midiToFreq(rtRef.current.targets[i] + rtRef.current.liveOffsets[i] / 100),
    [rtRef]
  );

  const unlock = useCallback(() => synthRef.current.unlock(), [synthRef]);

  const pluck = useCallback(
    (i: number, velocity: number, opts: PluckOpts = {}) => {
      const synth = synthRef.current;
      const r = rtRef.current;
      synth.unlock();
      const freq = freqOf(i);
      const pos = settingsRef.current.mirror ? STRING_COUNT - 1 - i : i;
      const pan = (pos / (STRING_COUNT - 1) - 0.5) * 0.5;
      const delay = opts.delay ?? 0;
      synth.pluck(i, freq, velocity, { delay, pan });
      // The glow follows how long the note is clearly heard, not its −60 dB
      // tail, which would make a still-ringing string look dead.
      r.rings[i] = {
        pluckedAt: performance.now() + delay * 1000,
        amp: 0.35 + 0.65 * velocity,
        tau: t60For(freq) / 3.2,
      };
      r.invalidate();
      if (delay === 0) haptic(settingsRef.current.haptics);
      if (!opts.silentFeedback) onPluckedRef.current(i, delay);
    },
    [synthRef, rtRef, freqOf]
  );

  const strum = useCallback(
    (velocity = 0.8) => {
      displayOrder.forEach((i, k) => pluck(i, velocity, { delay: k * 0.028 }));
    },
    [displayOrder, pluck]
  );

  // Tonic first, then up the scale to the octave: lets you hear a qenet.
  const arpeggio = useCallback(() => {
    ARPEGGIO_ORDER.forEach((i, k) => pluck(i, 0.62, { delay: 0.06 + k * 0.17 }));
  }, [pluck]);

  const setLive = useCallback(
    (i: number, cents: number) => {
      rtRef.current.liveOffsets[i] = cents;
      synthRef.current.bend(i, freqOf(i));
      rtRef.current.invalidate();
    },
    [rtRef, synthRef, freqOf]
  );

  const isRinging = useCallback((i: number) => synthRef.current.isRinging(i), [synthRef]);

  const ensureRinging = useCallback(
    (i: number) => {
      if (!synthRef.current.isRinging(i)) pluck(i, 0.55, { silentFeedback: true });
    },
    [synthRef, pluck]
  );

  const tick = useCallback(() => {
    synthRef.current.tick();
    haptic(settingsRef.current.haptics, 12);
  }, [synthRef]);

  return { unlock, pluck, strum, arpeggio, freqOf, setLive, ensureRinging, isRinging, tick, displayOrder };
}
