"use client";

import type { Ref } from "react";
import { cn } from "@/lib/utils";
import { tuningColor } from "@/lib/pitch";

// Points the needle at a cents offset (±50 is the full sweep) and shades it
// green→red by accuracy. Written imperatively because callers update it at
// animation-frame rate (live mic readings, a peg being dragged).
export function applyGauge(needle: SVGLineElement, cents: number) {
  const clamped = Math.max(-50, Math.min(50, cents));
  needle.style.transform = `rotate(${(clamped / 50) * 90}deg)`;
  needle.style.stroke = tuningColor(cents);
}

export function TuningGauge({
  needleRef,
  className,
  compact = false,
}: {
  needleRef: Ref<SVGLineElement>;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex w-full flex-col items-center", className)}>
      <svg viewBox="0 0 200 110" className={cn("w-full", compact ? "max-w-[200px]" : "max-w-[280px]")} aria-hidden="true">
        <path
          d="M 10 100 A 90 90 0 0 1 190 100"
          fill="none"
          stroke="var(--border)"
          strokeWidth="6"
        />
        <line
          ref={needleRef}
          x1="100"
          y1="100"
          x2="100"
          y2="20"
          stroke="var(--primary)"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ transformOrigin: "100px 100px", transition: "transform 80ms linear, stroke 150ms linear" }}
        />
        <circle cx="100" cy="100" r="5" fill="var(--primary)" />
      </svg>
      <div
        className={cn(
          "flex w-full justify-between text-xs text-muted-foreground",
          compact ? "max-w-[200px]" : "max-w-[280px]"
        )}
      >
        <span>-50c</span>
        <span>in tune</span>
        <span>+50c</span>
      </div>
    </div>
  );
}
