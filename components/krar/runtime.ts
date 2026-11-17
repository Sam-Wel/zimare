import { useRef, type RefObject } from "react";
import { STRING_COUNT } from "@/lib/qenet";

// Fast-changing krar state shared between the 3D scene, the touch layer and
// the DOM overlays. It lives in one mutable object behind a ref instead of
// React state because it changes every frame while strings ring; React
// state would re-render the whole section 60 times a second. It is only
// read and written inside event handlers, effects and frame callbacks.

export interface StringRing {
  pluckedAt: number; // performance.now() of the last pluck, ms
  amp: number; // starting amplitude, 0..1
  tau: number; // amplitude decay time constant, seconds
}

export interface Span {
  ax: number; // bridge end, CSS px within the stage
  ay: number;
  bx: number; // top (yoke) end
  by: number;
}

export interface Point {
  x: number;
  y: number;
}

export type Orientation = "upright" | "sideways";

// Zoom and pan, as a crop of the fitted view: zoom 1 shows the whole krar;
// cx, cy are the centre of what's shown, as fractions of the fitted view
// (0.5, 0.5 = centred). Because touches are matched against the projected
// strings, every zoom stays playable.
export interface View {
  zoom: number;
  cx: number;
  cy: number;
}

export const MAX_ZOOM = 4;
export const FIT: View = { zoom: 1, cx: 0.5, cy: 0.5 };

export interface ViewAnim {
  from: View;
  to: View;
  start: number; // performance.now(), ms
  dur: number; // ms
}

export interface KrarRuntime {
  rings: StringRing[];
  spans: Span[]; // projected playable part of each string
  pegs: Point[]; // projected peg heads
  projected: boolean; // spans/pegs are valid
  hover: number; // string under the mouse, or −1
  hoverPeg: number; // peg under the mouse, or −1
  dragPeg: number; // peg being turned, or −1
  selected: number; // string chosen for tuning, or −1
  liveOffsets: number[]; // cents, follows the peg while dragging
  targets: number[]; // qenet MIDI note per string
  stripBars: (HTMLElement | null)[]; // ring meters in the string strip
  view: View; // live zoom and pan
  viewAnim: ViewAnim | null; // a glide to a new view (Fit, zoom keys)
  orbit: { yaw: number; pitch: number }; // extra turn from Rotate mode, radians
  invalidate: () => void; // asks the 3D scene for a new frame
}

export type RuntimeRef = RefObject<KrarRuntime>;

export function createRuntime(): KrarRuntime {
  return {
    rings: Array.from({ length: STRING_COUNT }, () => ({ pluckedAt: -1e9, amp: 0, tau: 0.3 })),
    spans: Array.from({ length: STRING_COUNT }, () => ({ ax: 0, ay: 0, bx: 0, by: 0 })),
    pegs: Array.from({ length: STRING_COUNT }, () => ({ x: 0, y: 0 })),
    projected: false,
    hover: -1,
    hoverPeg: -1,
    dragPeg: -1,
    selected: -1,
    liveOffsets: Array.from({ length: STRING_COUNT }, () => 0),
    targets: Array.from({ length: STRING_COUNT }, () => 60),
    stripBars: Array.from({ length: STRING_COUNT }, () => null),
    view: { ...FIT },
    viewAnim: null,
    orbit: { yaw: 0, pitch: 0 },
    invalidate: () => {},
  };
}

// Keeps the zoom in range and what's shown inside the fitted view, so the
// krar can't be pushed off screen.
export function clampView(v: View): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom));
  const half = 0.5 / zoom;
  return {
    zoom,
    cx: Math.min(1 - half, Math.max(half, v.cx)),
    cy: Math.min(1 - half, Math.max(half, v.cy)),
  };
}

// Pinch maths: the spot that was under `from` (stage px) ends up under `to`,
// with the zoom multiplied by `scale`. A wheel or key zoom is the same with
// from = to.
export function pinchView(v0: View, from: Point, to: Point, scale: number, w: number, h: number): View {
  const ax = v0.cx + (from.x / w - 0.5) / v0.zoom;
  const ay = v0.cy + (from.y / h - 0.5) / v0.zoom;
  const zoom = Math.min(MAX_ZOOM, Math.max(1, v0.zoom * scale));
  return clampView({ zoom, cx: ax - (to.x / w - 0.5) / zoom, cy: ay - (to.y / h - 0.5) / zoom });
}

export function zoomAbout(v: View, scale: number, x: number, y: number, w: number, h: number): View {
  return pinchView(v, { x, y }, { x, y }, scale, w, h);
}

export function animateView(r: KrarRuntime, to: View, dur: number) {
  r.viewAnim = { from: { ...r.view }, to, start: performance.now(), dur };
  r.invalidate();
}

// A ref created once from an initializer (the documented lazy-ref pattern).
export function useLazyRef<T>(init: () => T): RefObject<T> {
  const ref = useRef<T | null>(null);
  if (ref.current === null) ref.current = init();
  return ref as RefObject<T>;
}

export function ringLevel(r: StringRing, now: number): number {
  const t = (now - r.pluckedAt) / 1000;
  if (t < 0) return 0;
  const level = r.amp * Math.exp(-t / r.tau);
  return level < 0.004 ? 0 : level;
}

// Shortest distance from point p to segment s, plus where along s (0..1).
export function distToSegment(px: number, py: number, s: Span): { d: number; t: number } {
  const vx = s.bx - s.ax;
  const vy = s.by - s.ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - s.ax) * vx + (py - s.ay) * vy) / len2));
  const cx = s.ax + vx * t;
  const cy = s.ay + vy * t;
  return { d: Math.hypot(px - cx, py - cy), t };
}

// Where segment p→q crosses span s, as a fraction along p→q, or null.
export function crossing(px: number, py: number, qx: number, qy: number, s: Span): number | null {
  const rx = qx - px;
  const ry = qy - py;
  const sx = s.bx - s.ax;
  const sy = s.by - s.ay;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const ux = s.ax - px;
  const uy = s.ay - py;
  const t = (ux * sy - uy * sx) / denom; // along the pointer path
  const u = (ux * ry - uy * rx) / denom; // along the string
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return t;
}
