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
    invalidate: () => {},
  };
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
