import { STRING_COUNT } from "@/lib/qenet";

// Krar dimensions in metres, modelled on the drawing and on real krars
// (bowl about 32 cm across, strings about 39 cm from bridge to yoke).
// The skin faces +z (towards the player); y is up.

export const BOWL_R = 0.16;
export const BOWL_OVAL = 1.04; // the bowl is a little taller than wide
export const BOWL_DEPTH = 0.115;
export const SKIN_DOME = 0.006;

export const BRIDGE_Y = 0.046;
export const BRIDGE_W = 0.078;
export const BRIDGE_H = 0.012;
export const BRIDGE_TOP_Z = SKIN_DOME + 0.017;

export const TAIL_Y = -BOWL_R * BOWL_OVAL - 0.004;

export const YOKE_Y = 0.535;
export const YOKE_HALF = 0.215;
export const YOKE_R = 0.016;
export const FRAME_Z = -0.012; // arms and yoke sit just behind the strings

export const ARM_BOTTOM_X = 0.088;
export const ARM_BOTTOM_Y = 0.118;
export const ARM_TOP_X = 0.178;

export const BLOCK_W = 0.19;
export const BLOCK_H = 0.022;
export const BLOCK_Y = YOKE_Y + YOKE_R + BLOCK_H / 2 - 0.004;

export const PEG_SPREAD = 0.075; // half the span of the six pegs and string tops
export const BRIDGE_SPREAD = 0.031;

// Strings are numbered 1→6 left to right as you face the krar.
export function stringX(i: number, spread: number): number {
  return -spread + (2 * spread * i) / (STRING_COUNT - 1);
}

export interface StringAnchors {
  tail: [number, number, number];
  bridge: [number, number, number];
  top: [number, number, number];
}

export function stringAnchors(i: number): StringAnchors {
  return {
    tail: [0, TAIL_Y + 0.012, 0.016],
    bridge: [stringX(i, BRIDGE_SPREAD), BRIDGE_Y + BRIDGE_H / 2, BRIDGE_TOP_Z],
    top: [stringX(i, PEG_SPREAD), YOKE_Y - YOKE_R * 0.7, FRAME_Z + YOKE_R + 0.008],
  };
}

export function pegHead(i: number): [number, number, number] {
  return [stringX(i, PEG_SPREAD), BLOCK_Y + BLOCK_H / 2 + 0.024, FRAME_Z];
}

// Bounding box of the whole instrument (pegs included), for framing.
export const BOUNDS = {
  minX: -YOKE_HALF - 0.02,
  maxX: YOKE_HALF + 0.02,
  minY: TAIL_Y - 0.02,
  maxY: BLOCK_Y + BLOCK_H / 2 + 0.045,
};
export const CENTER_Y = (BOUNDS.minY + BOUNDS.maxY) / 2;
export const WIDTH = BOUNDS.maxX - BOUNDS.minX;
export const HEIGHT = BOUNDS.maxY - BOUNDS.minY;

// The part of a string you can pluck: between the bridge and the yoke,
// minus a little at each end.
export const PLAY_FROM = 0.04;
export const PLAY_TO = 0.97;

// Where a point on the playable span (0..1) sits along the whole vibrating
// string: 0 = bridge … 1 = yoke.
export const stringPos = (t: number) => PLAY_FROM + (PLAY_TO - PLAY_FROM) * t;

// The skin is a shallow dome: its height above the rim at (x, y).
const SKIN_SPHERE_R = (BOWL_R * BOWL_R + SKIN_DOME * SKIN_DOME) / (2 * SKIN_DOME);
export function skinZ(x: number, y: number): number {
  return SKIN_DOME - (x * x + (y / BOWL_OVAL) ** 2) / (2 * SKIN_SPHERE_R);
}
export function onSkin(x: number, y: number, margin = 0.007): boolean {
  return Math.hypot(x, y / BOWL_OVAL) < BOWL_R - margin;
}
