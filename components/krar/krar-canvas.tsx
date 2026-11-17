"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { STRING_COUNT } from "@/lib/qenet";
import type { Orientation, RuntimeRef, View } from "./runtime";
import { KrarModel } from "./krar-model";
import { KrarStrings } from "./krar-strings";
import { CENTER_Y, HEIGHT, PLAY_FROM, PLAY_TO, WIDTH, pegHead, stringAnchors } from "./geometry";

export type { Orientation } from "./runtime";

const FOV = 30;

interface Pose {
  pos: THREE.Vector3;
}

function playPose(width: number, height: number, orientation: Orientation): Pose {
  const aspect = width / Math.max(1, height);
  const w = orientation === "upright" ? WIDTH : HEIGHT;
  const h = orientation === "upright" ? HEIGHT : WIDTH;
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const d = Math.max(h / 2 / tan, w / 2 / (tan * aspect)) * 1.07 + 0.06;
  const yaw = orientation === "upright" ? THREE.MathUtils.degToRad(12) : THREE.MathUtils.degToRad(4);
  const pitch = orientation === "upright" ? 0.05 : 0.16;
  return { pos: new THREE.Vector3(Math.sin(yaw) * d, Math.sin(pitch) * d, Math.cos(yaw) * d) };
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const progress = (start: number, dur: number, now: number) => (dur > 0 ? Math.min(1, (now - start) / dur) : 1);

const scratch = new THREE.Spherical();

// Places the camera on a sphere round the krar: the fitted playing pose,
// turned by `yaw`/`pitch` and pushed back by `dist`. A plain function
// because it moves three.js objects in place.
function placeCamera(camera: THREE.Camera, base: THREE.Spherical, yaw: number, pitch: number, dist: number) {
  scratch.copy(base);
  scratch.theta += yaw;
  scratch.phi = THREE.MathUtils.clamp(scratch.phi - pitch, 0.12, Math.PI - 0.12);
  scratch.radius *= dist;
  camera.position.setFromSpherical(scratch);
  camera.lookAt(0, 0, 0);
}

// Zoom and pan crop the fitted view, so perspective and framing stay the
// same and the projected strings (used for touch) follow automatically.
function applyView(camera: THREE.PerspectiveCamera, v: View, w: number, h: number) {
  if (v.zoom <= 1.0005) {
    if (camera.view?.enabled) camera.clearViewOffset();
    return;
  }
  const vw = w / v.zoom;
  const vh = h / v.zoom;
  camera.setViewOffset(w, h, v.cx * w - vw / 2, v.cy * h - vh / 2, vw, vh);
}

function CameraRig({
  rtRef,
  orientation,
  rotateMode,
  reducedMotion,
}: {
  rtRef: RuntimeRef;
  orientation: Orientation;
  rotateMode: boolean;
  reducedMotion: boolean;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const base = useMemo(
    () => new THREE.Spherical().setFromVector3(playPose(size.width, size.height, orientation).pos),
    [size.width, size.height, orientation]
  );
  const intro = useRef<{ start: number; dur: number } | null>(null);
  const glide = useRef<{ yaw: number; pitch: number; start: number; dur: number } | null>(null);
  const started = useRef(false);

  // Opening move: the krar swings round into view.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!reducedMotion) intro.current = { start: performance.now(), dur: 1400 };
    invalidate();
  }, [reducedMotion, invalidate]);

  // Leaving Rotate mode glides back to the playing angle. The zoom stays.
  const wasRotating = useRef(rotateMode);
  useEffect(() => {
    if (wasRotating.current && !rotateMode) {
      const o = rtRef.current.orbit;
      const yaw = Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw)); // the short way round
      glide.current = { yaw, pitch: o.pitch, start: performance.now(), dur: reducedMotion ? 0 : 600 };
      invalidate();
    }
    wasRotating.current = rotateMode;
  }, [rotateMode, reducedMotion, rtRef, invalidate]);

  useFrame(() => {
    const r = rtRef.current;
    const now = performance.now();

    const g = glide.current;
    if (g && rotateMode) glide.current = null;
    else if (g) {
      const t = progress(g.start, g.dur, now);
      const k = 1 - easeOut(t);
      r.orbit.yaw = g.yaw * k;
      r.orbit.pitch = g.pitch * k;
      if (t < 1) invalidate();
      else glide.current = null;
    }

    let yaw = r.orbit.yaw;
    let pitch = r.orbit.pitch;
    let dist = 1;
    const i = intro.current;
    if (i) {
      const t = progress(i.start, i.dur, now);
      const k = 1 - easeOut(t);
      yaw += 0.55 * k;
      pitch += 0.1 * k;
      dist += 0.28 * k;
      if (t < 1) invalidate();
      else intro.current = null;
    }
    placeCamera(camera, base, yaw, pitch, dist);

    const a = r.viewAnim;
    if (a) {
      const t = progress(a.start, a.dur, now);
      const e = easeOut(t);
      if (t < 1) {
        r.view = {
          zoom: a.from.zoom + (a.to.zoom - a.from.zoom) * e,
          cx: a.from.cx + (a.to.cx - a.from.cx) * e,
          cy: a.from.cy + (a.to.cy - a.from.cy) * e,
        };
        invalidate();
      } else {
        r.view = { ...a.to };
        r.viewAnim = null;
      }
    }
    applyView(camera, r.view, size.width, size.height);
  });
  return null;
}

// Projects each string's playable span and each peg into stage pixels, so
// touches can be matched against what's on screen.
function Projector({ rtRef, model }: { rtRef: RuntimeRef; model: React.RefObject<THREE.Group | null> }) {
  const local = useMemo(
    () =>
      Array.from({ length: STRING_COUNT }, (_, i) => {
        const a = stringAnchors(i);
        const bridge = new THREE.Vector3(...a.bridge);
        const top = new THREE.Vector3(...a.top);
        return {
          from: bridge.clone().lerp(top, PLAY_FROM),
          to: bridge.clone().lerp(top, PLAY_TO),
          peg: new THREE.Vector3(...pegHead(i)),
        };
      }),
    []
  );
  const v = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, size }) => {
    const runtime = rtRef.current;
    const g = model.current;
    if (!g) return;
    camera.updateMatrixWorld();
    g.updateWorldMatrix(true, false);
    const toPx = (p: THREE.Vector3) => {
      v.copy(p);
      g.localToWorld(v);
      v.project(camera);
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
    };
    for (let i = 0; i < STRING_COUNT; i++) {
      const a = toPx(local[i].from);
      const b = toPx(local[i].to);
      const span = runtime.spans[i];
      span.ax = a.x;
      span.ay = a.y;
      span.bx = b.x;
      span.by = b.y;
      const p = toPx(local[i].peg);
      runtime.pegs[i].x = p.x;
      runtime.pegs[i].y = p.y;
    }
    runtime.projected = true;
  });
  return null;
}

export function KrarCanvas({
  rtRef,
  orientation,
  mirror,
  rotateMode,
  reducedMotion,
}: {
  rtRef: RuntimeRef;
  orientation: Orientation;
  mirror: boolean;
  rotateMode: boolean;
  reducedMotion: boolean;
}) {
  const [dpr, setDpr] = useState(() => Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));
  const model = useRef<THREE.Group>(null);
  const floorY = -(orientation === "upright" ? HEIGHT : WIDTH) / 2 - 0.012;

  return (
    <Canvas
      dpr={dpr}
      frameloop="demand"
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 0.05, far: 20, position: [0, 0, 2.5] }}
      onCreated={({ gl, invalidate }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        rtRef.current.invalidate = invalidate;
      }}
      aria-hidden="true"
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(Math.min(2, window.devicePixelRatio || 1))}
      />

      {/* Before the Projector: frame callbacks run in mount order, and
          touches must be matched against this frame's camera. */}
      <CameraRig rtRef={rtRef} orientation={orientation} rotateMode={rotateMode} reducedMotion={reducedMotion} />

      <ambientLight intensity={0.28} color="#ffe8cc" />
      <spotLight position={[0.9, 1.5, 1.9]} angle={0.5} penumbra={0.9} intensity={2.6} decay={0} color="#ffdcae" />
      <directionalLight position={[-1.3, 0.5, 1]} intensity={0.55} color="#ffe2c4" />
      <directionalLight position={[1.1, 1.3, -1.6]} intensity={1.7} color="#ffcf8f" />
      <Environment resolution={128} frames={1} environmentIntensity={0.75}>
        <Lightformer form="rect" intensity={2.2} color="#ffe6c4" position={[0, 2, 2.5]} scale={[4, 1.2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#f0c363" position={[-2.5, 0.5, 1]} scale={[1, 3, 1]} />
        <Lightformer form="ring" intensity={1.4} color="#ffffff" position={[2, 1, -2]} scale={1.2} />
      </Environment>

      <group rotation={[0, 0, orientation === "upright" ? 0 : Math.PI / 2]}>
        <group position={[0, -CENTER_Y, 0]}>
          <group ref={model} scale={[mirror ? -1 : 1, 1, 1]}>
            <KrarModel rtRef={rtRef} />
            <KrarStrings rtRef={rtRef} reducedMotion={reducedMotion} />
          </group>
        </group>
      </group>
      <Projector rtRef={rtRef} model={model} />

      <ContactShadows
        key={`${orientation}-${mirror}`}
        position={[0, floorY, 0]}
        scale={orientation === "upright" ? 0.9 : 1.2}
        far={0.7}
        blur={2.6}
        opacity={0.55}
        frames={1}
        color="#000000"
      />

    </Canvas>
  );
}
