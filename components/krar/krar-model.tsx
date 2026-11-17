"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { STRING_COUNT } from "@/lib/qenet";
import type { RuntimeRef } from "./runtime";
import {
  ARM_BOTTOM_X,
  ARM_BOTTOM_Y,
  ARM_TOP_X,
  BLOCK_H,
  BLOCK_W,
  BLOCK_Y,
  BOWL_DEPTH,
  BOWL_OVAL,
  BOWL_R,
  BRIDGE_H,
  BRIDGE_TOP_Z,
  BRIDGE_W,
  BRIDGE_Y,
  FRAME_Z,
  PEG_SPREAD,
  SKIN_DOME,
  TAIL_Y,
  YOKE_HALF,
  YOKE_R,
  YOKE_Y,
  stringX,
} from "./geometry";
import { skinTexture, woodTexture } from "./textures";

const GOLD = new THREE.Color("#f0c363");

// Eases a peg's gold glow towards `target`; returns true while it moves.
function easeGlow(m: THREE.MeshPhysicalMaterial, target: number): boolean {
  if (Math.abs(m.emissiveIntensity - target) <= 0.01) return false;
  m.emissiveIntensity += (target - m.emissiveIntensity) * 0.35;
  return true;
}

function bowlGeometry() {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let k = 0; k <= steps; k++) {
    const phi = (k / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(BOWL_R * Math.sin(phi) + 1e-4, -BOWL_DEPTH * Math.cos(phi)));
  }
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.rotateX(Math.PI / 2);
  geo.scale(1, BOWL_OVAL, 1);
  geo.computeVertexNormals();
  return geo;
}

// A shallow dome of skin, with planar UVs so the hide texture lies flat.
function skinGeometry() {
  const d = SKIN_DOME;
  const rs = (BOWL_R * BOWL_R + d * d) / (2 * d);
  const theta = Math.asin(BOWL_R / rs);
  const geo = new THREE.SphereGeometry(rs, 96, 10, 0, Math.PI * 2, 0, theta);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, d - rs);
  geo.scale(1, BOWL_OVAL, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (2 * BOWL_R) + 0.5, pos.getY(i) / (2 * BOWL_R * BOWL_OVAL) + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// The yoke: a spindle thicker at the ends, gently rising towards them.
function yokeGeometry() {
  const pts: THREE.Vector2[] = [];
  const n = 64;
  for (let k = 0; k <= n; k++) {
    const t = -1 + (2 * k) / n;
    const base = YOKE_R * (0.88 + 0.6 * Math.pow(Math.abs(t), 6));
    const at = Math.abs(t);
    const cap = at > 0.9 ? Math.sqrt(Math.max(0, 1 - Math.pow((at - 0.9) / 0.1, 2))) : 1;
    pts.push(new THREE.Vector2(Math.max(1e-4, base * cap), t * YOKE_HALF));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / YOKE_HALF;
    pos.setY(i, pos.getY(i) + 0.02 * x * x * x * x);
  }
  geo.computeVertexNormals();
  return geo;
}

function Arm({ side, material }: { side: -1 | 1; material: THREE.Material }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(side * ARM_BOTTOM_X, ARM_BOTTOM_Y, FRAME_Z);
    const b = new THREE.Vector3(side * ARM_TOP_X, YOKE_Y + 0.006, FRAME_Z);
    const dir = b.clone().sub(a);
    const len = dir.length();
    return {
      position: a.clone().add(b).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()),
      length: len,
    };
  }, [side]);
  return (
    <mesh position={position} quaternion={quaternion} material={material}>
      <cylinderGeometry args={[0.0105, 0.0135, length, 18]} />
    </mesh>
  );
}

export function KrarModel({ rtRef }: { rtRef: RuntimeRef }) {
  const mats = useMemo(() => {
    const wood = woodTexture("#8f4d1e", 3);
    const dark = woodTexture("#4a2810", 5);
    const skin = skinTexture();
    return {
      wood: new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
      bowl: new THREE.MeshPhysicalMaterial({ map: wood, color: "#d9b08c", roughness: 0.5, clearcoat: 0.25, side: THREE.DoubleSide }),
      dark: new THREE.MeshPhysicalMaterial({ map: dark, roughness: 0.48, clearcoat: 0.3 }),
      // Rounded boxes have tiny UVs that smear a texture, so the block and
      // bridge get plain finished wood.
      block: new THREE.MeshPhysicalMaterial({ color: "#8c4a1c", roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3 }),
      bridgeWood: new THREE.MeshPhysicalMaterial({ color: "#2e180b", roughness: 0.45, clearcoat: 0.35 }),
      skin: new THREE.MeshPhysicalMaterial({
        map: skin,
        roughness: 0.78,
        sheen: 0.45,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color("#f6dfc2"),
      }),
      leather: new THREE.MeshStandardMaterial({ color: "#3a2314", roughness: 0.85 }),
      pegs: Array.from({ length: STRING_COUNT }, () =>
        new THREE.MeshPhysicalMaterial({ color: "#efe5d1", roughness: 0.32, clearcoat: 0.4, emissive: GOLD, emissiveIntensity: 0 })
      ),
    };
  }, []);

  const geos = useMemo(() => ({ bowl: bowlGeometry(), skin: skinGeometry(), yoke: yokeGeometry() }), []);

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
      [mats.wood, mats.bowl, mats.dark, mats.block, mats.bridgeWood, mats.skin, mats.leather, ...mats.pegs].forEach((m) => {
        (m as THREE.MeshPhysicalMaterial).map?.dispose();
        m.dispose();
      });
    },
    [geos, mats]
  );

  const studs = useMemo(() => {
    const out: [number, number, number][] = [];
    const n = 30;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      out.push([Math.cos(a) * (BOWL_R - 0.0055), Math.sin(a) * (BOWL_R - 0.0055) * BOWL_OVAL, 0.0012]);
    }
    return out;
  }, []);

  // Pegs turn with each string's pitch: retuning visibly winds them.
  const pegRefs = useRef<(THREE.Group | null)[]>([]);
  const angles = useRef<number[]>(Array.from({ length: STRING_COUNT }, () => 0));
  const first = useRef(true);

  useFrame((state) => {
    const runtime = rtRef.current;
    let moving = false;
    for (let i = 0; i < STRING_COUNT; i++) {
      const midi = runtime.targets[i] + runtime.liveOffsets[i] / 100;
      const want = (midi - 62) * 0.32 + (i % 2 ? 0.25 : -0.25);
      const cur = angles.current[i];
      const next = first.current ? want : cur + (want - cur) * 0.18;
      angles.current[i] = Math.abs(want - next) < 0.0005 ? want : next;
      if (angles.current[i] !== want) moving = true;
      const g = pegRefs.current[i];
      if (g) g.rotation.y = angles.current[i];
      const glow = runtime.dragPeg === i ? 0.55 : runtime.hoverPeg === i ? 0.3 : 0;
      if (easeGlow(mats.pegs[i], glow)) moving = true;
    }
    first.current = false;
    if (moving) state.invalidate();
  });

  return (
    <group>
      {/* Bowl, skin and rim */}
      <mesh geometry={geos.bowl} material={mats.bowl} />
      <mesh geometry={geos.skin} material={mats.skin} />
      <mesh scale={[1, BOWL_OVAL, 1]} material={mats.leather}>
        <torusGeometry args={[BOWL_R, 0.0062, 14, 120]} />
      </mesh>
      {studs.map((p, k) => (
        <mesh key={k} position={p} material={mats.dark}>
          <sphereGeometry args={[0.0028, 10, 8]} />
        </mesh>
      ))}

      {/* Bridge (birkuma) */}
      <RoundedBox
        args={[BRIDGE_W, BRIDGE_H, 0.017]}
        radius={0.004}
        smoothness={3}
        position={[0, BRIDGE_Y, BRIDGE_TOP_Z - 0.0085]}
        material={mats.bridgeWood}
      />

      {/* Tail knob where the strings meet */}
      <mesh position={[0, TAIL_Y + 0.006, 0.004]} scale={[1.25, 0.85, 0.9]} material={mats.dark}>
        <sphereGeometry args={[0.016, 24, 18]} />
      </mesh>

      {/* Arms and yoke */}
      <Arm side={-1} material={mats.wood} />
      <Arm side={1} material={mats.wood} />
      <mesh geometry={geos.yoke} position={[0, YOKE_Y, FRAME_Z]} material={mats.wood} />

      {/* Peg block and pegs */}
      <RoundedBox args={[BLOCK_W, BLOCK_H, 0.03]} radius={0.006} smoothness={3} position={[0, BLOCK_Y, FRAME_Z]} material={mats.block} />
      {Array.from({ length: STRING_COUNT }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            pegRefs.current[i] = el;
          }}
          position={[stringX(i, PEG_SPREAD), BLOCK_Y + BLOCK_H / 2, FRAME_Z]}
        >
          <mesh position={[0, 0.009, 0]} material={mats.pegs[i]}>
            <cylinderGeometry args={[0.0032, 0.004, 0.018, 12]} />
          </mesh>
          <mesh position={[0, 0.004, 0]} material={mats.pegs[i]}>
            <cylinderGeometry args={[0.0056, 0.0056, 0.003, 16]} />
          </mesh>
          <mesh position={[0, 0.024, 0]} scale={[1.35, 1, 0.42]} material={mats.pegs[i]}>
            <sphereGeometry args={[0.0095, 20, 14]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
