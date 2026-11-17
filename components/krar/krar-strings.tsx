"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { STRING_COUNT } from "@/lib/qenet";
import { ringLevel, type RuntimeRef } from "./runtime";
import { stringAnchors } from "./geometry";

const SAMPLES = 28; // points along the vibrating length
const IDLE = new THREE.Color("#d9d0bf");
const HOVER = new THREE.Color("#fff4dd");
const GOLD = new THREE.Color("#f0c363");

interface StringObj {
  line: Line2;
  material: LineMaterial;
  buffer: Float32Array; // the geometry's own segment array, edited in place
  tail: THREE.Vector3;
  bridge: THREE.Vector3;
  top: THREE.Vector3;
  perp: THREE.Vector3; // sideways direction the string swings in
  phase: number;
  wasMoving: boolean;
}

function makeString(i: number): StringObj {
  const a = stringAnchors(i);
  const tail = new THREE.Vector3(...a.tail);
  const bridge = new THREE.Vector3(...a.bridge);
  const top = new THREE.Vector3(...a.top);
  const dir = top.clone().sub(bridge).normalize();
  const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1)).normalize();

  // tail, then SAMPLES+1 points from the bridge up to the yoke
  const pts: number[] = [tail.x, tail.y, tail.z];
  for (let k = 0; k <= SAMPLES; k++) {
    const p = bridge.clone().lerp(top, k / SAMPLES);
    pts.push(p.x, p.y, p.z);
  }
  const geometry = new LineGeometry();
  geometry.setPositions(pts);
  const material = new LineMaterial({ color: IDLE.getHex(), linewidth: 2, worldUnits: false });
  const line = new Line2(geometry, material);
  line.frustumCulled = false;
  const attr = geometry.getAttribute("instanceStart") as THREE.InterleavedBufferAttribute;
  return {
    line,
    material,
    buffer: attr.data.array as Float32Array,
    tail,
    bridge,
    top,
    perp,
    phase: i * 1.7,
    wasMoving: false,
  };
}

const tmp = new THREE.Vector3();
const color = new THREE.Color();

// One frame of one string: bend it into a decaying standing wave and shade
// it gold by how loudly it rings. Plain function (not a hook) because it
// mutates three.js objects, which is the point of them.
function paintString(s: StringObj, level: number, focus: boolean, t: number, reducedMotion: boolean, width: number) {
  const moving = level > 0;
  if (moving || s.wasMoving) {
    const amp = moving ? (reducedMotion ? 0.002 : 0.009) * level : 0;
    const swing = Math.cos(2 * Math.PI * 13 * t + s.phase);
    const depth = Math.sin(2 * Math.PI * 13 * t + s.phase) * 0.35;
    const buf = s.buffer;
    // Segment k runs from point k to point k+1; point 0 is the tail.
    let prevX = s.tail.x;
    let prevY = s.tail.y;
    let prevZ = s.tail.z;
    for (let k = 0; k <= SAMPLES; k++) {
      const u = k / SAMPLES;
      const shape = Math.sin(Math.PI * u) + 0.18 * Math.sin(2 * Math.PI * u) * Math.sin(2 * Math.PI * 21 * t);
      tmp.copy(s.bridge).lerp(s.top, u);
      tmp.addScaledVector(s.perp, amp * shape * swing);
      tmp.z += amp * shape * depth;
      const j = k * 6;
      buf[j] = prevX;
      buf[j + 1] = prevY;
      buf[j + 2] = prevZ;
      buf[j + 3] = tmp.x;
      buf[j + 4] = tmp.y;
      buf[j + 5] = tmp.z;
      prevX = tmp.x;
      prevY = tmp.y;
      prevZ = tmp.z;
    }
    const attr = s.line.geometry.getAttribute("instanceStart") as THREE.InterleavedBufferAttribute;
    attr.data.needsUpdate = true;
    s.wasMoving = moving;
  }

  const glow = Math.min(1, level * 1.8);
  color.copy(focus ? HOVER : IDLE).lerp(GOLD, glow);
  s.material.color.copy(color);
  s.material.linewidth = (1.8 + (focus ? 0.7 : 0) + 1.6 * glow) * width;
}

function setResolution(strings: StringObj[], w: number, h: number) {
  strings.forEach((s) => s.material.resolution.set(w, h));
}

export function KrarStrings({ rtRef, reducedMotion }: { rtRef: RuntimeRef; reducedMotion: boolean }) {
  const size = useThree((s) => s.size);
  const strings = useMemo(() => Array.from({ length: STRING_COUNT }, (_, i) => makeString(i)), []);

  useEffect(() => setResolution(strings, size.width, size.height), [size, strings]);

  useEffect(
    () => () => {
      strings.forEach((s) => {
        s.line.geometry.dispose();
        s.material.dispose();
      });
    },
    [strings]
  );

  useFrame((state) => {
    const runtime = rtRef.current;
    const now = performance.now();
    const t = now / 1000;
    let active = false;
    // Lines are drawn in screen pixels; thicken them a little as the krar
    // is zoomed so they still look like strings.
    const width = Math.min(2.2, 0.6 + 0.4 * runtime.view.zoom);

    for (let i = 0; i < STRING_COUNT; i++) {
      const ring = runtime.rings[i];
      if (ring.pluckedAt > now) active = true; // scheduled (arpeggio)
      const level = ringLevel(ring, now);
      if (level > 0) active = true;
      const focus = runtime.hover === i || runtime.selected === i || runtime.dragPeg === i;
      paintString(strings[i], level, focus, t, reducedMotion, width);

      const bar = runtime.stripBars[i];
      if (bar) bar.style.setProperty("--ring", String(Math.min(1, level * 1.3)));
    }

    if (active) state.invalidate();
  });

  return (
    <>
      {strings.map((s, i) => (
        <primitive key={i} object={s.line} />
      ))}
    </>
  );
}
