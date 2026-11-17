"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { STRING_COUNT } from "@/lib/qenet";
import type { RuntimeRef } from "./runtime";

export type CoachStep = 0 | 1 | 2;

const STEPS: { title: string; body: string }[] = [
  { title: "Tap a string", body: "Each string plays one note of the qenet." },
  { title: "Swipe across to strum", body: "Faster swipes play louder." },
  { title: "Drag a peg up or down to tune", body: "The string bends as you turn, like a real krar." },
];

interface Spots {
  tap: { x: number; y: number };
  swipeFrom: { x: number; y: number };
  swipeTo: { x: number; y: number };
  peg: { x: number; y: number };
}

// Reads the projected string and peg positions once the 3D scene has drawn,
// so the fingertip lands on the real strings at any size or orientation.
function useSpots(rtRef: RuntimeRef, step: CoachStep, layoutKey: string): Spots | null {
  const [spots, setSpots] = useState<Spots | null>(null);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      const r = rtRef.current;
      if (!r.projected) {
        raf = requestAnimationFrame(read);
        return;
      }
      const mid = (i: number) => {
        const s = r.spans[i];
        return { x: s.ax + (s.bx - s.ax) * 0.55, y: s.ay + (s.by - s.ay) * 0.55 };
      };
      const first = mid(0);
      const last = mid(STRING_COUNT - 1);
      // Start and end a little outside the outer strings.
      const dx = last.x - first.x;
      const dy = last.y - first.y;
      setSpots({
        tap: mid(2),
        swipeFrom: { x: first.x - dx * 0.25, y: first.y - dy * 0.25 },
        swipeTo: { x: last.x + dx * 0.25, y: last.y + dy * 0.25 },
        peg: r.pegs[2],
      });
    };
    raf = requestAnimationFrame(read);
    return () => cancelAnimationFrame(raf);
  }, [rtRef, step, layoutKey]);
  return spots;
}

export function CoachMarks({
  rtRef,
  step,
  layoutKey,
  onNext,
  onSkip,
}: {
  rtRef: RuntimeRef;
  step: CoachStep;
  layoutKey: string;
  onNext: () => void;
  onSkip: () => void;
}) {
  const spots = useSpots(rtRef, step, layoutKey);
  if (!spots) return null;

  let finger: { className: string; style: CSSProperties };
  if (step === 0) {
    finger = { className: "krar-finger krar-finger-tap", style: { left: spots.tap.x, top: spots.tap.y } };
  } else if (step === 1) {
    finger = {
      className: "krar-finger krar-finger-swipe",
      style: {
        left: spots.swipeFrom.x,
        top: spots.swipeFrom.y,
        ["--to-x" as string]: `${spots.swipeTo.x - spots.swipeFrom.x}px`,
        ["--to-y" as string]: `${spots.swipeTo.y - spots.swipeFrom.y}px`,
      },
    };
  } else {
    finger = { className: "krar-finger krar-finger-turn", style: { left: spots.peg.x, top: spots.peg.y } };
  }

  const { title, body } = STEPS[step];
  return (
    <>
      <span aria-hidden="true" className={finger.className} style={finger.style} />
      <div
        role="dialog"
        aria-label="Krar tips"
        className="absolute inset-x-3 bottom-3 z-20 mx-auto max-w-sm rounded-2xl border border-border bg-background/90 p-3.5 shadow-xl backdrop-blur-md"
      >
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <div className="text-[0.7rem] font-semibold tracking-widest text-primary">
              {step + 1} / {STEPS.length}
            </div>
            <div className="font-semibold text-foreground">{title}</div>
            <div className="text-sm text-muted-foreground">{body}</div>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            <Button size="sm" onClick={onNext}>
              {step === STEPS.length - 1 ? "Done" : "Next"}
            </Button>
            <Button size="sm" variant="ghost" onClick={onSkip}>
              Skip
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
