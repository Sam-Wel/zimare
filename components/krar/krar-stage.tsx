"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { Rotate3d } from "lucide-react";
import { STRING_COUNT } from "@/lib/qenet";
import { cn } from "@/lib/utils";
import { KrarCanvas, type Orientation } from "./krar-canvas";
import { CoachMarks, type CoachStep } from "./coach-marks";
import { TuningOverlay, type TuningOverlayHandle } from "./tuning-overlay";
import { crossing, distToSegment, ringLevel, type RuntimeRef } from "./runtime";
import { spawnRipple, spawnNote } from "./pluck-feedback";
import type { KrarEngine } from "./use-krar-engine";
import type { KrarSettings } from "./use-krar-state";

interface Track {
  mode: "play" | "peg";
  x: number;
  y: number;
  t: number;
  lastPluck: number[];
  crossed: number;
  peg: number;
  startY: number;
  startOffset: number;
  locked: boolean;
  lastAuto: number;
}

const STRING_HIT = { touch: 30, pen: 20, mouse: 14 } as const;
const PEG_HIT = { touch: 30, pen: 22, mouse: 18 } as const;

function hitSize(table: { touch: number; pen: number; mouse: number }, type: string) {
  return type === "touch" ? table.touch : type === "pen" ? table.pen : table.mouse;
}

export function KrarStage({
  rtRef,
  engine,
  settings,
  orientation,
  rotateMode,
  reducedMotion,
  feedbackRef,
  overlayRef,
  noteLabel,
  onCommitOffset,
  coachStep,
  layoutKey,
  onCoach,
  onCoachNext,
  onCoachSkip,
  tuneMode,
  onSelect,
}: {
  rtRef: RuntimeRef;
  engine: KrarEngine;
  settings: KrarSettings;
  orientation: Orientation;
  rotateMode: boolean;
  reducedMotion: boolean;
  feedbackRef: RefObject<HTMLDivElement | null>;
  overlayRef: RefObject<TuningOverlayHandle | null>;
  noteLabel: (i: number) => { text: string; tonic: boolean };
  onCommitOffset: (i: number, cents: number) => void;
  coachStep: CoachStep | null;
  layoutKey: string;
  onCoach: (event: "tap" | "strum" | "peg") => void;
  onCoachNext: () => void;
  onCoachSkip: () => void;
  tuneMode: boolean;
  onSelect: (i: number) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const tracks = useRef(new Map<number, Track>());

  // Latest props for the pointer handlers, which outlive a single render.
  const latest = useRef({ engine, settings, noteLabel, onCommitOffset, onCoach, tuneMode, onSelect, rotateMode });
  useEffect(() => {
    latest.current = { engine, settings, noteLabel, onCommitOffset, onCoach, tuneMode, onSelect, rotateMode };
  });

  const local = (e: { clientX: number; clientY: number }) => {
    const rect = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const nearestString = (x: number, y: number, max: number) => {
    const r = rtRef.current;
    let best = -1;
    let bestD = max;
    let bestT = 0;
    for (let i = 0; i < STRING_COUNT; i++) {
      const { d, t } = distToSegment(x, y, r.spans[i]);
      if (d < bestD) {
        bestD = d;
        best = i;
        bestT = t;
      }
    }
    return { i: best, t: bestT };
  };

  const nearestPeg = (x: number, y: number, max: number) => {
    const r = rtRef.current;
    let best = -1;
    let bestD = max;
    for (let i = 0; i < STRING_COUNT; i++) {
      const d = Math.hypot(x - r.pegs[i].x, y - r.pegs[i].y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  const feedback = (i: number, x: number, y: number) => {
    const box = feedbackRef.current;
    if (!box) return;
    spawnRipple(box, x, y);
    const label = latest.current.noteLabel(i);
    spawnNote(box, x, y - 26, label.text, label.tonic);
  };

  const pluckAt = (i: number, velocity: number, x: number, y: number) => {
    latest.current.engine.pluck(i, velocity, { silentFeedback: true });
    feedback(i, x, y);
  };

  const showTuning = (i: number) => {
    const { settings: s, noteLabel: label } = latest.current;
    overlayRef.current?.show({
      string: i + 1,
      note: label(i).text,
      cents: rtRef.current.liveOffsets[i],
      blind: !s.assist,
    });
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (latest.current.rotateMode) return;
    if ((e.target as HTMLElement).closest("[data-krar-ui]")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const { engine: eng } = latest.current;
    eng.unlock();
    const { x, y } = local(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = rtRef.current;
    const track: Track = {
      mode: "play",
      x,
      y,
      t: e.timeStamp,
      lastPluck: Array.from({ length: STRING_COUNT }, () => -1e9),
      crossed: 0,
      peg: -1,
      startY: y,
      startOffset: 0,
      locked: false,
      lastAuto: 0,
    };

    const peg = nearestPeg(x, y, hitSize(PEG_HIT, e.pointerType));
    if (peg >= 0) {
      track.mode = "peg";
      track.peg = peg;
      track.startOffset = r.liveOffsets[peg];
      track.locked = Math.abs(track.startOffset) <= 3;
      r.dragPeg = peg;
      r.selected = peg;
      latest.current.onSelect(peg);
      eng.ensureRinging(peg);
      showTuning(peg);
      latest.current.onCoach("peg");
      r.invalidate();
      tracks.current.set(e.pointerId, track);
      return;
    }

    const hit = nearestString(x, y, hitSize(STRING_HIT, e.pointerType));
    if (hit.i >= 0) {
      const velocity = e.pointerType === "pen" && e.pressure > 0 ? 0.35 + 0.65 * e.pressure : 0.72;
      if (latest.current.tuneMode) {
        r.selected = hit.i;
        latest.current.onSelect(hit.i);
        showTuning(hit.i);
      }
      pluckAt(hit.i, velocity, x, y);
      track.lastPluck[hit.i] = e.timeStamp;
      latest.current.onCoach("tap");
    }
    tracks.current.set(e.pointerId, track);
  };

  const movePeg = (track: Track, y: number, fine: boolean) => {
    const { engine: eng, settings: s } = latest.current;
    const r = rtRef.current;
    const i = track.peg;
    const cents = Math.max(-1200, Math.min(1200, track.startOffset + (track.startY - y) * (fine ? 0.1 : 0.5)));
    eng.setLive(i, cents);
    overlayRef.current?.update(cents);

    // The lock: a soft click as the string comes into tune.
    if (!track.locked && Math.abs(cents) <= 3) {
      track.locked = true;
      if (s.assist) eng.tick();
    } else if (track.locked && Math.abs(cents) > 6) {
      track.locked = false;
    }

    // Keep the string sounding while it's being tuned.
    const now = performance.now();
    if (ringLevel(r.rings[i], now) < 0.12 && now - track.lastAuto > 900) {
      track.lastAuto = now;
      eng.pluck(i, 0.5, { silentFeedback: true });
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (latest.current.rotateMode) return;
    const track = tracks.current.get(e.pointerId);
    const r = rtRef.current;

    if (!track) {
      if (e.pointerType !== "mouse") return;
      const { x, y } = local(e);
      const peg = nearestPeg(x, y, PEG_HIT.mouse);
      const str = peg >= 0 ? -1 : nearestString(x, y, STRING_HIT.mouse).i;
      if (peg !== r.hoverPeg || str !== r.hover) {
        r.hoverPeg = peg;
        r.hover = str;
        r.invalidate();
      }
      if (stageRef.current) stageRef.current.style.cursor = peg >= 0 ? "ns-resize" : str >= 0 ? "pointer" : "default";
      return;
    }

    if (track.mode === "peg") {
      movePeg(track, local(e).y, e.shiftKey);
      return;
    }

    // Strum: every string the finger's path crosses, in the order crossed.
    const native = e.nativeEvent;
    const points = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    const path = points.length ? points : [native];
    for (const p of path) {
      const { x, y } = local(p);
      const dt = Math.max(1, p.timeStamp - track.t);
      const speed = Math.hypot(x - track.x, y - track.y) / dt; // px per ms
      const velocity = Math.min(1, Math.max(0.35, 0.36 + 0.24 * speed));
      const hits: { i: number; t: number }[] = [];
      for (let i = 0; i < STRING_COUNT; i++) {
        const t = crossing(track.x, track.y, x, y, r.spans[i]);
        if (t !== null) hits.push({ i, t });
      }
      hits.sort((a, b) => a.t - b.t);
      for (const h of hits) {
        if (p.timeStamp - track.lastPluck[h.i] < 70) continue;
        track.lastPluck[h.i] = p.timeStamp;
        track.crossed++;
        pluckAt(h.i, velocity, track.x + (x - track.x) * h.t, track.y + (y - track.y) * h.t);
      }
      track.x = x;
      track.y = y;
      track.t = p.timeStamp;
    }
    if (track.crossed >= 3) latest.current.onCoach("strum");
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const track = tracks.current.get(e.pointerId);
    if (!track) return;
    tracks.current.delete(e.pointerId);
    if (track.mode !== "peg") return;

    const { engine: eng, settings: s, onCommitOffset: commit, tuneMode: tm } = latest.current;
    const r = rtRef.current;
    const i = track.peg;
    let cents = r.liveOffsets[i];
    if (s.assist && Math.abs(cents) <= 4 && cents !== 0) {
      cents = 0;
      eng.setLive(i, 0);
      if (!track.locked) eng.tick();
    }
    r.dragPeg = -1;
    commit(i, cents);
    overlayRef.current?.update(cents);
    if (!s.assist) overlayRef.current?.reveal();
    if (!tm) {
      overlayRef.current?.hide(1600);
      r.selected = -1;
    }
    r.invalidate();
  };

  const onPointerLeave = () => {
    const r = rtRef.current;
    if (r.hover !== -1 || r.hoverPeg !== -1) {
      r.hover = -1;
      r.hoverPeg = -1;
      r.invalidate();
    }
  };

  return (
    <div
      ref={stageRef}
      className={cn("krar-stage relative h-full w-full overflow-hidden", rotateMode && "cursor-grab active:cursor-grabbing")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onLostPointerCapture={endPointer}
      onPointerLeave={onPointerLeave}
      onContextMenu={(e) => e.preventDefault()}
      role="application"
      aria-roledescription="krar"
      aria-label="Krar. Tap or swipe the strings to play, drag a peg to tune. Keys 1 to 6 pluck, Space strums."
    >
      <div className="absolute inset-0">
        <KrarCanvas
          rtRef={rtRef}
          orientation={orientation}
          mirror={settings.mirror}
          rotateMode={rotateMode}
          reducedMotion={reducedMotion}
        />
      </div>
      <div ref={feedbackRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
      <TuningOverlay ref={overlayRef} placement={orientation === "upright" ? "bottom" : "top"} />

      {rotateMode && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <span className="flex items-center gap-1.5 rounded-full border border-border bg-background/85 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
            <Rotate3d className="size-3.5 text-primary" /> Drag to turn the krar · pinch or scroll to zoom
          </span>
        </div>
      )}

      {coachStep !== null && !rotateMode && (
        <div data-krar-ui>
          <CoachMarks rtRef={rtRef} step={coachStep} layoutKey={layoutKey} onNext={onCoachNext} onSkip={onCoachSkip} />
        </div>
      )}
    </div>
  );
}
