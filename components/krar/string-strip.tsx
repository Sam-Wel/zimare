"use client";

import { cn } from "@/lib/utils";
import { tuningColor } from "@/lib/pitch";
import { KRAR_STRINGS } from "@/lib/qenet";
import type { RuntimeRef } from "./runtime";
import type { LabelMode } from "./use-krar-state";

export interface StripString {
  index: number;
  note: string;
  offset: number;
}

function cents(c: number) {
  const r = Math.round(c);
  return `${r > 0 ? "+" : "−"}${Math.abs(r)}¢`;
}

export function StringStrip({
  strings,
  rtRef,
  labels,
  tuneMode,
  selected,
  vertical = false,
  onPress,
}: {
  strings: StripString[]; // in on-screen order
  rtRef: RuntimeRef;
  labels: LabelMode;
  tuneMode: boolean;
  selected: number;
  vertical?: boolean;
  onPress: (i: number, velocity: number) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Strings"
      className={cn("grid gap-1.5", vertical ? "h-full min-h-0 grid-rows-6" : "grid-cols-6")}
    >
      {strings.map(({ index, note, offset }) => {
        const spec = KRAR_STRINGS[index];
        const tonic = spec.degree === 0;
        const isSel = tuneMode && selected === index;
        const off = Math.round(offset) !== 0;
        return (
          <button
            key={index}
            type="button"
            aria-label={`String ${spec.number}, ${note}${tonic ? ", tonic" : ""}${off ? `, ${cents(offset)}` : ""}`}
            aria-pressed={tuneMode ? isSel : undefined}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              e.preventDefault();
              onPress(index, 0.75);
            }}
            onClick={(e) => {
              // Keyboard activation (Enter/Space) has detail 0; pointer
              // presses were already handled on pointerdown.
              if (e.detail === 0) onPress(index, 0.75);
            }}
            className={cn(
              "relative flex min-h-12 flex-col items-center justify-center overflow-hidden rounded-xl border bg-card px-1 py-1.5 transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted",
              vertical && "min-h-0 py-0.5",
              isSel ? "border-primary bg-primary/10" : "border-border hover:border-primary/40"
            )}
            style={{ touchAction: "manipulation" }}
          >
            <span className="absolute left-1.5 top-1 text-[0.6rem] font-semibold tabular-nums text-muted-foreground">
              {spec.number}
            </span>
            {tonic && (
              <span
                className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary"
                title="Tonic"
                aria-hidden="true"
              />
            )}
            <span className={cn("text-sm font-semibold leading-tight sm:text-base", tonic ? "text-primary" : "text-foreground")}>
              {labels === "note" ? note : spec.number}
            </span>
            <span
              className={cn("text-[0.65rem] leading-tight tabular-nums", vertical && !off && "hidden")}
              style={{ color: off ? tuningColor(offset) : undefined }}
            >
              {off ? cents(offset) : labels === "note" ? (tonic ? "tonic" : spec.finger) : note}
            </span>
            <span
              ref={(el) => {
                rtRef.current.stripBars[index] = el;
              }}
              aria-hidden="true"
              className="krar-ring-bar absolute inset-x-2 bottom-0.5 h-0.5 rounded-full bg-accent"
            />
          </button>
        );
      })}
    </div>
  );
}
