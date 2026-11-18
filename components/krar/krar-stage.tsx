"use client";

import { useEffect, useRef, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { Minimize2, Rotate3d, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STRING_COUNT } from "@/lib/qenet";
import { cn } from "@/lib/utils";
import { KrarCanvas, type Orientation } from "./krar-canvas";
import { CoachMarks, type CoachStep } from "./coach-marks";
import { TuningOverlay, type TuningOverlayHandle } from "./tuning-overlay";
import { crossing, distToSegment, pinchView, ringLevel, zoomAbout, type Point, type RuntimeRef, type View } from "./runtime";
import { stringPos } from "./geometry";
import { viewKey } from "./use-krar-state";
import { spawnRipple, spawnNote } from "./pluck-feedback";
import type { KrarEngine } from "./use-krar-engine";
import type { KrarSettings } from "./use-krar-state";

interface Track {
  // play: plucks and strums · peg: turning a peg · view: one finger of a
  // pinch · orbit: turning the krar (Rotate mode) · idle: ignored until lifted
  mode: "play" | "peg" | "view" | "orbit" | "idle";
  pointerType: string;
  x: number; // where the strum path has been played up to, stage px
  y: number;
  lx: number; // where the finger is now
  ly: number;
  t: number;
  downAt: number;
  travel: number; // px moved since it went down
  // One of two fingers that landed together: it plays nothing more until
  // they move (a pinch) or one lifts (they were taps, or a chord).
  pending: boolean;
  lastPluck: number[];
  crossed: number;
  peg: number;
  startY: number;
  startOffset: number;
  locked: boolean;
  lastAuto: number;
}

interface Pinch {
  a: number; // pointer ids
  b: number;
  d0: number; // finger distance at the start
  m0: Point; // midpoint at the start
  v0: View;
  w: number;
  h: number;
  live: boolean; // false until the two fingers move
}

const STRING_HIT = { touch: 30, pen: 20, mouse: 14 } as const;
const PEG_HIT = { touch: 30, pen: 22, mouse: 18 } as const;
// A second finger that lands this soon after the first (which hasn't
// started a strum) may be the start of a pinch, wherever the two land...
const PAIR_WINDOW_MS = 650;
// ...and it is one as soon as the fingers spread, close or move together
// this far. Fingers that only tap stay notes, so two-string chords work.
const PINCH_START_PX = 14;
// When a pinch starts, notes its fingers plucked this recently stop, as
// they would under a hand laid on the strings.
const DAMP_RECENT_MS = 1000;
const ORBIT_SPEED = 0.009; // radians per px

function hitSize(table: { touch: number; pen: number; mouse: number }, type: string) {
  return type === "touch" ? table.touch : type === "pen" ? table.pen : table.mouse;
}

// True while the browser itself is pinch-zoomed into the page. Then the
// stage lets the browser have pinches, so the page can be zoomed back out.
function subscribeViewport(cb: () => void) {
  const vv = window.visualViewport;
  vv?.addEventListener("resize", cb);
  return () => vv?.removeEventListener("resize", cb);
}
const pageZoomedNow = () => (window.visualViewport?.scale ?? 1) > 1.01;

const CHIP =
  "flex items-center justify-center gap-1 rounded-full border border-border/70 bg-background/60 text-foreground/80 shadow-lg backdrop-blur-md transition-colors outline-none hover:bg-background/85 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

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
  view,
  onViewCommit,
  onFit,
  onCloseUp,
  onExitRotate,
  focus,
  focusHint,
  onExitFocus,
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
  view: View; // the saved zoom, for the Fit button
  onViewCommit: (v: View) => void;
  onFit: () => void;
  onCloseUp: () => void;
  onExitRotate: () => void;
  focus: boolean;
  focusHint: { geez: string; label: string };
  onExitFocus: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const tracks = useRef(new Map<number, Track>());
  const pinch = useRef<Pinch | null>(null);
  const commitTimer = useRef(0);
  const pageZoomed = useSyncExternalStore(subscribeViewport, pageZoomedNow, () => false);

  // Latest props for the pointer handlers, which outlive a single render.
  const latest = useRef({
    engine,
    settings,
    noteLabel,
    onCommitOffset,
    onCoach,
    tuneMode,
    onSelect,
    rotateMode,
    onViewCommit,
    pageZoomed,
  });
  useEffect(() => {
    latest.current = {
      engine,
      settings,
      noteLabel,
      onCommitOffset,
      onCoach,
      tuneMode,
      onSelect,
      rotateMode,
      onViewCommit,
      pageZoomed,
    };
  });

  // Each orientation, in and out of focus mode, keeps its own zoom; a mirror
  // flip starts from the whole krar again.
  useEffect(() => {
    const r = rtRef.current;
    r.view = { ...latest.current.settings.views[viewKey(focus, orientation)] };
    r.viewAnim = null;
    r.invalidate();
  }, [rtRef, orientation, focus, settings.mirror]);

  // Entering focus mode puts the keyboard on the way back. (Not when the
  // page opens in focus mode: nothing should light up before a touch.)
  const focusSeen = useRef(focus);
  useEffect(() => {
    if (focus && !focusSeen.current) exitRef.current?.focus({ preventScroll: true });
    focusSeen.current = focus;
  }, [focus]);

  // Mouse wheel and trackpad zoom, plus Safari's own pinch events. The
  // page itself never zooms from a pinch on the krar.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const at = (e: { clientX: number; clientY: number }) => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height };
    };
    const commitSoon = () => {
      window.clearTimeout(commitTimer.current);
      commitTimer.current = window.setTimeout(() => latest.current.onViewCommit({ ...rtRef.current.view }), 250);
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest("[data-krar-ui]")) return;
      e.preventDefault();
      const p = at(e);
      const r = rtRef.current;
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * p.h : e.deltaY;
      // Trackpad pinches arrive as ctrl+wheel with small steps.
      const scale = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.002));
      r.viewAnim = null;
      r.view = zoomAbout(r.view, scale, p.x, p.y, p.w, p.h);
      r.invalidate();
      commitSoon();
    };

    // On iPhone and iPad the pointer handlers do the zooming; these only
    // stop the page zooming. On a Mac trackpad they are the pinch.
    let gesture: { v0: View; x: number; y: number; w: number; h: number } | null = null;
    const touching = () => [...tracks.current.values()].some((t) => t.pointerType !== "mouse");
    const onGestureStart = (e: Event) => {
      if (latest.current.pageZoomed) return;
      e.preventDefault();
      gesture = touching() ? null : { v0: { ...rtRef.current.view }, ...at(e as unknown as MouseEvent) };
    };
    const onGestureChange = (e: Event) => {
      if (latest.current.pageZoomed) return;
      e.preventDefault();
      if (!gesture || touching()) return;
      const r = rtRef.current;
      r.viewAnim = null;
      const scale = (e as unknown as { scale: number }).scale || 1;
      r.view = zoomAbout(gesture.v0, scale, gesture.x, gesture.y, gesture.w, gesture.h);
      r.invalidate();
    };
    const onGestureEnd = (e: Event) => {
      if (latest.current.pageZoomed) return;
      e.preventDefault();
      if (gesture) commitSoon();
      gesture = null;
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    el.addEventListener("gestureend", onGestureEnd);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
      el.removeEventListener("gestureend", onGestureEnd);
      window.clearTimeout(commitTimer.current);
    };
  }, [rtRef]);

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

  // `along` is where on the playable span the finger caught the string
  // (0 = bridge end): it shapes both the sound and how the string swings.
  const pluckAt = (i: number, velocity: number, x: number, y: number, along: number) => {
    latest.current.engine.pluck(i, velocity, { silentFeedback: true, pos: stringPos(along) });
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

  const otherTrack = (id: number, ok: (t: Track) => boolean) => {
    for (const [k, t] of tracks.current) if (k !== id && ok(t)) return k;
    return -1;
  };

  // Two fingers down together. In Rotate mode they pinch at once; while
  // playing they wait to see whether they move (a pinch) or not (notes).
  const startPinch = (a: number, b: number, live: boolean, now: number) => {
    const ta = tracks.current.get(a);
    const tb = tracks.current.get(b);
    const rect = stageRef.current?.getBoundingClientRect();
    if (!ta || !tb || !rect) return;
    pinch.current = {
      a,
      b,
      d0: Math.max(8, Math.hypot(ta.lx - tb.lx, ta.ly - tb.ly)),
      m0: { x: (ta.lx + tb.lx) / 2, y: (ta.ly + tb.ly) / 2 },
      v0: { ...rtRef.current.view },
      w: rect.width,
      h: rect.height,
      live: false,
    };
    if (live) goLive(now);
    else {
      ta.pending = true;
      tb.pending = true;
    }
  };

  // The two fingers moved: it's a pinch. The zoom follows them from here,
  // and the notes they plucked as they landed stop.
  const goLive = (now: number) => {
    const p = pinch.current;
    const ta = p && tracks.current.get(p.a);
    const tb = p && tracks.current.get(p.b);
    if (!p || !ta || !tb) return;
    const r = rtRef.current;
    r.viewAnim = null;
    p.live = true;
    p.d0 = Math.max(8, Math.hypot(ta.lx - tb.lx, ta.ly - tb.ly));
    p.m0 = { x: (ta.lx + tb.lx) / 2, y: (ta.ly + tb.ly) / 2 };
    p.v0 = { ...r.view };
    for (const t of [ta, tb]) {
      t.mode = "view";
      t.pending = false;
      t.lastPluck.forEach((at, i) => {
        if (now - at < DAMP_RECENT_MS) latest.current.engine.damp(i);
      });
    }
  };

  // Two fingers that landed together but never moved were playing, not
  // zooming: they carry on as ordinary fingers.
  const settlePair = () => {
    const p = pinch.current;
    if (!p || p.live) return;
    pinch.current = null;
    for (const id of [p.a, p.b]) {
      const t = tracks.current.get(id);
      if (t) t.pending = false;
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-krar-ui]")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const L = latest.current;
    L.engine.unlock();
    const { x, y } = local(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = rtRef.current;
    const track: Track = {
      mode: "play",
      pointerType: e.pointerType,
      x,
      y,
      lx: x,
      ly: y,
      t: e.timeStamp,
      downAt: e.timeStamp,
      travel: 0,
      pending: false,
      lastPluck: Array.from({ length: STRING_COUNT }, () => -1e9),
      crossed: 0,
      peg: -1,
      startY: y,
      startOffset: 0,
      locked: false,
      lastAuto: 0,
    };
    tracks.current.set(e.pointerId, track);
    const canPinch = e.pointerType !== "mouse" && !L.pageZoomed;

    // A third finger during a pinch just rests. One that joins two fingers
    // still deciding means they were playing: all three play on.
    if (pinch.current?.live) {
      track.mode = "idle";
      return;
    }
    settlePair();

    // Rotate mode: one finger turns the krar, a second one pinches.
    if (L.rotateMode) {
      const other = canPinch ? otherTrack(e.pointerId, (t) => t.mode === "orbit") : -1;
      if (other >= 0) startPinch(other, e.pointerId, true, e.timeStamp);
      else track.mode = "orbit";
      return;
    }

    const peg = nearestPeg(x, y, hitSize(PEG_HIT, e.pointerType));
    if (peg >= 0) {
      track.mode = "peg";
      track.peg = peg;
      track.startOffset = r.liveOffsets[peg];
      track.locked = Math.abs(track.startOffset) <= 3;
      r.dragPeg = peg;
      r.selected = peg;
      L.onSelect(peg);
      L.engine.ensureRinging(peg);
      showTuning(peg);
      L.onCoach("peg");
      r.invalidate();
      return;
    }

    // On a string: it sounds at once, whatever this finger turns out to be.
    const hit = nearestString(x, y, hitSize(STRING_HIT, e.pointerType));
    if (hit.i >= 0) {
      const velocity = e.pointerType === "pen" && e.pressure > 0 ? 0.35 + 0.65 * e.pressure : 0.72;
      if (L.tuneMode) {
        r.selected = hit.i;
        L.onSelect(hit.i);
        showTuning(hit.i);
      }
      pluckAt(hit.i, velocity, x, y, hit.t);
      track.lastPluck[hit.i] = e.timeStamp;
      L.onCoach("tap");
    }

    // A second finger landing just after the first, anywhere on the krar,
    // may be the start of a pinch.
    if (canPinch && tracks.current.size === 2) {
      const other = otherTrack(
        e.pointerId,
        (t) =>
          t.mode === "play" &&
          t.pointerType !== "mouse" &&
          t.crossed === 0 &&
          t.travel < 40 &&
          e.timeStamp - t.downAt < PAIR_WINDOW_MS
      );
      if (other >= 0) startPinch(other, e.pointerId, false, e.timeStamp);
    }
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

  const movePinch = () => {
    const p = pinch.current;
    const ta = p && tracks.current.get(p.a);
    const tb = p && tracks.current.get(p.b);
    if (!p?.live || !ta || !tb) return;
    const r = rtRef.current;
    const scale = Math.hypot(ta.lx - tb.lx, ta.ly - tb.ly) / p.d0;
    r.view = pinchView(p.v0, p.m0, { x: (ta.lx + tb.lx) / 2, y: (ta.ly + tb.ly) / 2 }, scale, p.w, p.h);
    r.invalidate();
  };

  // Two fingers still deciding: have they moved enough to be a pinch?
  const pairMoved = () => {
    const p = pinch.current;
    const ta = p && tracks.current.get(p.a);
    const tb = p && tracks.current.get(p.b);
    if (!p || !ta || !tb) return false;
    const spread = Math.abs(Math.hypot(ta.lx - tb.lx, ta.ly - tb.ly) - p.d0);
    const shift = Math.hypot((ta.lx + tb.lx) / 2 - p.m0.x, (ta.ly + tb.ly) / 2 - p.m0.y);
    return spread >= PINCH_START_PX || shift >= PINCH_START_PX;
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const track = tracks.current.get(e.pointerId);
    const r = rtRef.current;

    if (!track) {
      if (e.pointerType !== "mouse" || latest.current.rotateMode) return;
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

    if (track.mode === "idle") return;
    const here = local(e);
    track.lx = here.x;
    track.ly = here.y;

    if (track.mode === "view") {
      movePinch();
      return;
    }

    // Plays nothing while it might be a pinch. If it turns out not to be,
    // the next move plays the strings crossed since (x, y) stayed put.
    if (track.pending) {
      if (pairMoved()) {
        goLive(e.timeStamp);
        movePinch();
      }
      return;
    }

    if (track.mode === "orbit") {
      r.orbit.yaw -= (here.x - track.x) * ORBIT_SPEED;
      r.orbit.pitch = Math.max(-1.2, Math.min(1.2, r.orbit.pitch + (here.y - track.y) * ORBIT_SPEED));
      track.x = here.x;
      track.y = here.y;
      r.invalidate();
      return;
    }

    if (track.mode === "peg") {
      movePeg(track, here.y, e.shiftKey);
      return;
    }

    // Strum: every string the finger's path crosses, in the order crossed.
    const native = e.nativeEvent;
    const points = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    const path = points.length ? points : [native];
    for (const p of path) {
      const { x, y } = local(p);
      const step = Math.hypot(x - track.x, y - track.y);
      const dt = Math.max(1, p.timeStamp - track.t);
      const speed = step / dt; // px per ms
      const velocity = Math.min(1, Math.max(0.35, 0.36 + 0.24 * speed));
      const hits: { i: number; t: number; u: number }[] = [];
      for (let i = 0; i < STRING_COUNT; i++) {
        const c = crossing(track.x, track.y, x, y, r.spans[i]);
        if (c) hits.push({ i, ...c });
      }
      hits.sort((a, b) => a.t - b.t);
      for (const h of hits) {
        if (p.timeStamp - track.lastPluck[h.i] < 70) continue;
        track.lastPluck[h.i] = p.timeStamp;
        track.crossed++;
        pluckAt(h.i, velocity, track.x + (x - track.x) * h.t, track.y + (y - track.y) * h.t, h.u);
      }
      track.travel += step;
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

    const p = pinch.current;
    if (p && (e.pointerId === p.a || e.pointerId === p.b)) {
      pinch.current = null;
      const rest = tracks.current.get(e.pointerId === p.a ? p.b : p.a);
      if (!p.live) {
        // They never moved: taps, or a chord. The other finger plays on.
        if (rest) rest.pending = false;
        return;
      }
      // The finger still down rests until it lifts, so it can't strum.
      if (rest) rest.mode = "idle";
      window.clearTimeout(commitTimer.current);
      latest.current.onViewCommit({ ...rtRef.current.view });
      return;
    }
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

  const zoomed = view.zoom > 1.01;

  return (
    <div
      ref={stageRef}
      className={cn("krar-stage relative h-full w-full overflow-hidden", rotateMode && "cursor-grab active:cursor-grabbing")}
      style={{ touchAction: pageZoomed ? "manipulation" : "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onLostPointerCapture={endPointer}
      onPointerLeave={onPointerLeave}
      onContextMenu={(e) => e.preventDefault()}
      role="application"
      aria-roledescription="krar"
      aria-label="Krar. Tap or swipe the strings to play, drag a peg to tune, pinch or drag with two fingers to zoom and move. Keys 1 to 6 pluck, Space strums, C zooms in close."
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

      {(zoomed || focus || !rotateMode) && (
        <div
          data-krar-ui
          className="absolute z-30 flex items-center gap-2"
          style={{
            top: "max(0.625rem, env(safe-area-inset-top))",
            right: "max(0.625rem, env(safe-area-inset-right))",
          }}
        >
          {zoomed ? (
            <button
              type="button"
              onClick={onFit}
              aria-label="Zoom out to the whole krar"
              title="Fit the whole krar (0)"
              className={cn(CHIP, "h-11 px-3.5 text-xs font-medium")}
            >
              <ZoomOut className="size-4" /> Fit
            </button>
          ) : (
            !rotateMode && (
              <button
                type="button"
                onClick={onCloseUp}
                aria-label="Zoom in close to the strings"
                title="Close-up of the strings (C)"
                className={cn(CHIP, "h-11 px-3.5 text-xs font-medium")}
              >
                <ZoomIn className="size-4" /> Close up
              </button>
            )
          )}
          {focus && (
            <button
              ref={exitRef}
              type="button"
              onClick={onExitFocus}
              aria-label="Show the controls"
              title="Show the controls (Esc)"
              className={cn(CHIP, "size-11")}
            >
              <Minimize2 className="size-[1.1rem]" />
            </button>
          )}
        </div>
      )}

      {focus && (
        <div className="krar-hint pointer-events-none absolute inset-x-0 z-20 flex justify-center px-4" style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <div className="rounded-2xl border border-border bg-background/80 px-4 py-2 text-center shadow-xl backdrop-blur-md">
            <div className="text-sm text-foreground">
              <span className="font-heading text-primary">{focusHint.geez}</span> {focusHint.label}
            </div>
            <div className="mt-0.5 flex items-center justify-center gap-1 text-xs text-muted-foreground">
              <span className="pointer-coarse:hidden">Scroll to zoom</span>
              <span className="hidden pointer-coarse:inline">Pinch anywhere to zoom</span> ·{" "}
              <Minimize2 className="size-3" aria-hidden="true" /> shows the controls
            </div>
          </div>
        </div>
      )}

      {rotateMode && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <div
            data-krar-ui
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-background/85 py-1 pl-3 pr-1 text-xs text-muted-foreground shadow-lg backdrop-blur"
          >
            <Rotate3d className="size-3.5 shrink-0 text-primary" />
            <span>Drag to turn · pinch or scroll to zoom</span>
            <Button size="sm" className="rounded-full px-3" onClick={onExitRotate}>
              Done
            </Button>
          </div>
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
