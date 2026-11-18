"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { STRING_COUNT } from "@/lib/qenet";
import { ringLevel, type RuntimeRef, type StringRing } from "./runtime";
import { onSkin, skinZ, stringAnchors } from "./geometry";

// Each string is drawn in four layers, so it still looks like a string
// when you're right up close:
//  · shadow: the soft line it throws on the skin, so it floats above it
//  · body:   the nylon cord itself
//  · core:   the light along its rounded top, so it reads as round, not flat
//  · blur:   while it rings, the soft spindle a vibrating string makes,
//            pointed where it was plucked and rounding out as it sings on

const SAMPLES = 40; // points along the vibrating length, for the blur
const BODY = new THREE.Color("#b5a68c");
const BODY_HOT = new THREE.Color("#e6d8bd"); // hovered, selected or tuning
const CORE = new THREE.Color("#fff7e6");
const GOLD = new THREE.Color("#f0c363");
const BLUR = new THREE.Color("#fbe3b0");
// Furthest a hard pluck swings the string, metres either side. Real nylon
// moves a few millimetres; this is a touch more so it reads on a phone.
const SWING = 0.006;
// How fast the plucked shape (a sharp bend at the finger) relaxes into the
// rounded swing of the whole string, seconds.
const SETTLE = 0.2;
// The blur ribbon, across the string: offsets (in swings) and how opaque
// each is. Bright towards the edges, because a swinging string spends
// most of its time near the ends of its swing; feathered outside them.
const ACROSS = [-1, -0.78, 0, 0.78, 1];
const ACROSS_ALPHA = [0, 1, 0.38, 1, 0];
const COLS = ACROSS.length;
// The key spotlight, in world space: the shadows fall away from it.
const KEY_LIGHT = new THREE.Vector3(0.9, 1.5, 1.9);
// A string's shadow on the skin: half its width (metres) and its darkness.
const SHADOW_HALF = 0.0018;
const SHADOW_OPACITY = 0.3;

interface StringObj {
  body: Line2;
  bodyMat: LineMaterial;
  core: Line2;
  coreMat: LineMaterial;
  shadow: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  blur: THREE.Mesh;
  blurPos: THREE.BufferAttribute;
  blurMat: THREE.MeshBasicMaterial;
  bridge: THREE.Vector3;
  top: THREE.Vector3;
  tail: THREE.Vector3;
  perp: THREE.Vector3; // the way it swings: across the string, in the face of the krar
  phase: number;
}

function lineMaterial(color: THREE.Color) {
  return new LineMaterial({
    color: color.getHex(),
    linewidth: 2,
    worldUnits: false,
    transparent: true,
    depthWrite: false,
  });
}

function makeLine(points: number[], material: LineMaterial, order: number): Line2 {
  const geometry = new LineGeometry();
  geometry.setPositions(points);
  const line = new Line2(geometry, material);
  line.frustumCulled = false;
  line.renderOrder = order;
  return line;
}

function makeString(i: number): StringObj {
  const a = stringAnchors(i);
  const tail = new THREE.Vector3(...a.tail);
  const bridge = new THREE.Vector3(...a.bridge);
  const top = new THREE.Vector3(...a.top);
  const dir = top.clone().sub(bridge).normalize();
  const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1)).normalize();
  const path = [tail.x, tail.y, tail.z, bridge.x, bridge.y, bridge.z, top.x, top.y, top.z];

  const bodyMat = lineMaterial(BODY);
  const coreMat = lineMaterial(CORE);
  // Built once the light is known (followLight).
  const shadowMat = new THREE.MeshBasicMaterial({
    color: "#000000",
    vertexColors: true,
    transparent: true,
    opacity: SHADOW_OPACITY,
    depthWrite: false,
    side: THREE.DoubleSide,
    // It lies on the skin: nudged forward so the skin can't hide it.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shadow = new THREE.Mesh(new THREE.BufferGeometry(), shadowMat);
  shadow.frustumCulled = false;
  shadow.visible = false;
  shadow.renderOrder = 1;

  // The blur: a ribbon along the vibrating length, COLS vertices across.
  const n = SAMPLES + 1;
  const blurPos = new THREE.BufferAttribute(new Float32Array(n * COLS * 3), 3);
  blurPos.setUsage(THREE.DynamicDrawUsage);
  const alpha = new Float32Array(n * COLS * 4);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < COLS; j++) {
      const o = (k * COLS + j) * 4;
      alpha[o] = 1;
      alpha[o + 1] = 1;
      alpha[o + 2] = 1;
      alpha[o + 3] = ACROSS_ALPHA[j];
    }
  }
  const index: number[] = [];
  for (let k = 0; k < SAMPLES; k++) {
    for (let j = 0; j < COLS - 1; j++) {
      const v = k * COLS + j;
      index.push(v, v + COLS, v + 1, v + 1, v + COLS, v + COLS + 1);
    }
  }
  const blurGeo = new THREE.BufferGeometry();
  blurGeo.setAttribute("position", blurPos);
  blurGeo.setAttribute("color", new THREE.BufferAttribute(alpha, 4));
  blurGeo.setIndex(index);
  const blurMat = new THREE.MeshBasicMaterial({
    color: BLUR,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide, // the left-handed mirror turns it round
  });
  const blur = new THREE.Mesh(blurGeo, blurMat);
  blur.frustumCulled = false;
  blur.visible = false;
  blur.renderOrder = 4;

  return {
    shadow,
    shadowMat,
    body: makeLine(path, bodyMat, 2),
    bodyMat,
    core: makeLine(path, coreMat, 3),
    coreMat,
    blur,
    blurPos,
    blurMat,
    bridge,
    top,
    tail,
    perp,
    phase: i * 1.9,
  };
}

const P = new THREE.Vector3();
const D = new THREE.Vector3();
const S = new THREE.Vector3();

// Where the string's shadow falls on the domed skin, for a light at
// `light` (model space). Only the part over the skin is kept.
function shadowPath(s: StringObj, light: THREE.Vector3): number[] {
  const out: number[] = [];
  const legs: [THREE.Vector3, THREE.Vector3, number][] = [
    [s.tail, s.bridge, 14],
    [s.bridge, s.top, 40],
  ];
  for (const [from, to, steps] of legs) {
    for (let k = from === s.tail ? 0 : 1; k <= steps; k++) {
      P.copy(from).lerp(to, k / steps);
      D.copy(P).sub(light);
      if (D.z > -1e-6) continue; // light behind the skin
      let lambda = (P.z - skinZ(P.x, P.y)) / -D.z;
      S.copy(P).addScaledVector(D, lambda);
      lambda = (P.z - skinZ(S.x, S.y)) / -D.z;
      S.copy(P).addScaledVector(D, lambda);
      if (onSkin(S.x, S.y)) out.push(S.x, S.y, skinZ(S.x, S.y) + 0.0006);
      else if (out.length) return out; // left the skin: done
    }
  }
  return out;
}

// The shadow as one soft ribbon lying on the dome of the skin: dark down
// the middle, fading to nothing at its edges and ends. (Separate line
// segments would overlap at every joint and look dotted.)
function shadowRibbon(pts: number[]): THREE.BufferGeometry {
  const n = pts.length / 3;
  const pos = new Float32Array(n * 3 * 3);
  const col = new Float32Array(n * 3 * 4);
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1);
    const b = Math.min(n - 1, k + 1);
    let tx = pts[b * 3] - pts[a * 3];
    let ty = pts[b * 3 + 1] - pts[a * 3 + 1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const end = Math.min(1, k / 3, (n - 1 - k) / 3);
    for (let j = 0; j < 3; j++) {
      const side = j - 1;
      const x = pts[k * 3] - ty * SHADOW_HALF * side;
      const y = pts[k * 3 + 1] + tx * SHADOW_HALF * side;
      const o = (k * 3 + j) * 3;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = skinZ(x, y) + 0.0004;
      const c = (k * 3 + j) * 4;
      col[c] = 1;
      col[c + 1] = 1;
      col[c + 2] = 1;
      col[c + 3] = side === 0 ? end : 0;
    }
  }
  const index: number[] = [];
  for (let k = 0; k < n - 1; k++) {
    for (let j = 0; j < 2; j++) {
      const v = k * 3 + j;
      index.push(v, v + 3, v + 1, v + 1, v + 3, v + 4);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  geo.setIndex(index);
  return geo;
}

interface LightTrack {
  now: THREE.Vector3;
  used: THREE.Vector3;
}

// Shadows follow the light as the krar turns sideways or is mirrored:
// recomputed only when the light moves relative to the krar.
function followLight(strings: StringObj[], g: THREE.Group, light: LightTrack) {
  g.updateWorldMatrix(true, false);
  g.worldToLocal(light.now.copy(KEY_LIGHT));
  if (light.now.distanceToSquared(light.used) <= 1e-8) return;
  light.used.copy(light.now);
  for (const s of strings) {
    const pts = shadowPath(s, light.now);
    s.shadow.geometry.dispose();
    s.shadow.geometry = pts.length >= 6 ? shadowRibbon(pts) : new THREE.BufferGeometry();
    s.shadow.visible = pts.length >= 6;
  }
}

const color = new THREE.Color();

// One frame of one string. A plain function (not a hook) because it
// mutates three.js objects, which is the point of them. Returns true
// while the string is moving.
function paintString(s: StringObj, ring: StringRing, now: number, hot: boolean, width: number, reducedMotion: boolean): boolean {
  const level = ringLevel(ring, now);
  const glow = Math.min(1, level * 1.8);

  color.copy(hot ? BODY_HOT : BODY).lerp(GOLD, glow * 0.85);
  s.bodyMat.color.copy(color);
  s.bodyMat.linewidth = (1.7 + (hot ? 0.6 : 0) + 0.8 * glow) * width;
  // A swinging string is a blur, not a line: the cord fades into it.
  s.bodyMat.opacity = 1 - 0.6 * glow;
  color.copy(CORE).lerp(GOLD, glow * 0.45);
  s.coreMat.color.copy(color);
  s.coreMat.linewidth = s.bodyMat.linewidth * 0.42;
  s.coreMat.opacity = 1 - 0.8 * glow;

  if (level <= 0) {
    s.blur.visible = false;
    return false;
  }

  // The swing's outline: a sharp bend at the pluck point at first, which
  // rounds into the even arc of the whole string as it rings on.
  const amp = (reducedMotion ? SWING * 0.35 : SWING) * level;
  const shimmer = reducedMotion ? 1 : 0.93 + 0.07 * Math.sin(now * 0.069 + s.phase);
  const p = Math.min(0.95, Math.max(0.05, ring.pos));
  const settle = reducedMotion ? 0 : Math.exp(-Math.max(0, now - ring.bornAt) / 1000 / SETTLE);
  const arr = s.blurPos.array as Float32Array;
  for (let k = 0; k <= SAMPLES; k++) {
    const u = k / SAMPLES;
    const bend = u < p ? u / p : (1 - u) / (1 - p);
    const env = amp * shimmer * (settle * bend + (1 - settle) * Math.sin(Math.PI * u));
    P.copy(s.bridge).lerp(s.top, u);
    for (let j = 0; j < COLS; j++) {
      const o = (k * COLS + j) * 3;
      const side = ACROSS[j];
      arr[o] = P.x + s.perp.x * env * side;
      arr[o + 1] = P.y + s.perp.y * env * side;
      arr[o + 2] = P.z + s.perp.z * env * side;
    }
  }
  s.blurPos.needsUpdate = true;
  s.blurMat.color.copy(BLUR).lerp(GOLD, glow * 0.55);
  s.blurMat.opacity = Math.min(0.8, 0.3 + 0.6 * level);
  s.blur.visible = true;
  return true;
}

function setResolution(strings: StringObj[], w: number, h: number) {
  strings.forEach((s) => [s.bodyMat, s.coreMat].forEach((m) => m.resolution.set(w, h)));
}

export function KrarStrings({ rtRef, reducedMotion }: { rtRef: RuntimeRef; reducedMotion: boolean }) {
  const size = useThree((s) => s.size);
  const strings = useMemo(() => Array.from({ length: STRING_COUNT }, (_, i) => makeString(i)), []);
  const group = useRef<THREE.Group>(null);
  const light = useMemo<LightTrack>(() => ({ now: new THREE.Vector3(), used: new THREE.Vector3(Infinity, 0, 0) }), []);

  useEffect(() => setResolution(strings, size.width, size.height), [size, strings]);

  useEffect(
    () => () => {
      strings.forEach((s) => {
        [s.body.geometry, s.core.geometry, s.shadow.geometry, s.blur.geometry].forEach((g) => g.dispose());
        [s.bodyMat, s.coreMat, s.shadowMat, s.blurMat].forEach((m) => m.dispose());
      });
    },
    [strings]
  );

  useFrame((state) => {
    const runtime = rtRef.current;
    const now = performance.now();
    let active = false;

    if (group.current) followLight(strings, group.current, light);

    // Lines are drawn in screen pixels: thicken them as the krar is zoomed,
    // so up close they still look like cords.
    const width = Math.min(2.6, 0.55 + 0.5 * runtime.view.zoom);

    for (let i = 0; i < STRING_COUNT; i++) {
      const ring = runtime.rings[i];
      if (ring.pluckedAt > now) active = true; // scheduled (arpeggio)
      const hot = runtime.hover === i || runtime.selected === i || runtime.dragPeg === i;
      if (paintString(strings[i], ring, now, hot, width, reducedMotion)) active = true;

      const bar = runtime.stripBars[i];
      if (bar) bar.style.setProperty("--ring", String(Math.min(1, ringLevel(ring, now) * 1.3)));
    }

    if (active) state.invalidate();
  });

  return (
    <group ref={group}>
      {strings.map((s, i) => (
        <group key={i}>
          <primitive object={s.shadow} />
          <primitive object={s.body} />
          <primitive object={s.core} />
          <primitive object={s.blur} />
        </group>
      ))}
    </group>
  );
}
