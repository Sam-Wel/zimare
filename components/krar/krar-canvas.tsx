"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { STRING_COUNT } from "@/lib/qenet";
import type { RuntimeRef } from "./runtime";
import { KrarModel } from "./krar-model";
import { KrarStrings } from "./krar-strings";
import { CENTER_Y, HEIGHT, PLAY_FROM, PLAY_TO, WIDTH, pegHead, stringAnchors } from "./geometry";

export type Orientation = "upright" | "sideways";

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

function CameraRig({ orientation, rotateMode, intro }: { orientation: Orientation; rotateMode: boolean; intro: boolean }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const pose = useMemo(() => playPose(size.width, size.height, orientation), [size.width, size.height, orientation]);
  const anim = useRef<{ from: THREE.Vector3; start: number; dur: number } | null>(null);
  const started = useRef(false);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  // Opening move: the krar swings round into view.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (intro) {
      const from = pose.pos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.55).multiplyScalar(1.28);
      from.y += 0.12;
      anim.current = { from, start: performance.now(), dur: 1400 };
    }
    invalidate();
  }, [intro, pose, invalidate]);

  // Coming back from Rotate mode glides to the playing view.
  const wasRotating = useRef(rotateMode);
  useEffect(() => {
    if (wasRotating.current && !rotateMode) {
      anim.current = { from: camera.position.clone(), start: performance.now(), dur: 600 };
      invalidate();
    }
    wasRotating.current = rotateMode;
  }, [rotateMode, camera, invalidate]);

  useFrame(() => {
    if (rotateMode) return;
    const a = anim.current;
    if (a) {
      const t = Math.min(1, (performance.now() - a.start) / a.dur);
      tmp.lerpVectors(a.from, pose.pos, easeOut(t));
      camera.position.copy(tmp);
      if (t < 1) invalidate();
      else anim.current = null;
    } else {
      camera.position.copy(pose.pos);
    }
    camera.lookAt(0, 0, 0);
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
      style={{ touchAction: "none" }}
      aria-hidden="true"
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(Math.min(2, window.devicePixelRatio || 1))}
      />

      {/* Before the Projector: frame callbacks run in mount order, and
          touches must be matched against this frame's camera. */}
      <CameraRig orientation={orientation} rotateMode={rotateMode} intro={!reducedMotion} />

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

      {rotateMode && (
        <OrbitControls makeDefault enablePan={false} enableDamping={false} minDistance={0.6} maxDistance={3.2} target={[0, 0, 0]} />
      )}
    </Canvas>
  );
}
