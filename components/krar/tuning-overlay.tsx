"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Check, Ear } from "lucide-react";
import { cn } from "@/lib/utils";
import { tuningColor } from "@/lib/pitch";
import { TuningGauge, applyGauge } from "@/components/tuner/tuning-gauge";

export interface TuningOverlayHandle {
  show: (opts: { string: number; note: string; cents: number; blind: boolean }) => void;
  update: (cents: number) => void;
  reveal: () => void;
  hide: (delayMs?: number) => void;
}

function formatCents(c: number): string {
  const r = Math.round(c);
  if (r === 0) return "0¢";
  return `${r > 0 ? "+" : "−"}${Math.abs(r)}¢`;
}

// Floats over the top of the stage while a peg is turned (or a string is
// selected in Tune mode). Text and needle are written directly, because
// they change on every pointer move.
// `placement` keeps it clear of the pegs: below them when the krar stands
// upright, above when it lies sideways (pegs at the left).
export function TuningOverlay({ ref, placement }: { ref: Ref<TuningOverlayHandle>; placement: "top" | "bottom" }) {
  const [state, setState] = useState<{ visible: boolean; string: number; note: string; blind: boolean }>({
    visible: false,
    string: 0,
    note: "",
    blind: false,
  });
  const needleRef = useRef<SVGLineElement>(null);
  const centsRef = useRef<HTMLSpanElement>(null);
  const lockRef = useRef<HTMLSpanElement>(null);
  const hideTimer = useRef<number | null>(null);
  const lastCents = useRef(0);
  const blindRef = useRef(false);

  const paint = (c: number) => {
    lastCents.current = c;
    // By ear: keep the needle still so it can't give the answer away.
    if (blindRef.current) {
      if (needleRef.current) applyGauge(needleRef.current, 0);
      if (lockRef.current) lockRef.current.dataset.on = "false";
      return;
    }
    if (needleRef.current) applyGauge(needleRef.current, c);
    if (centsRef.current) {
      centsRef.current.textContent = formatCents(c);
      centsRef.current.style.color = tuningColor(c);
    }
    if (lockRef.current) lockRef.current.dataset.on = Math.abs(c) <= 3 ? "true" : "false";
  };

  useImperativeHandle(ref, () => ({
    show: ({ string, note, cents, blind }) => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      blindRef.current = blind;
      setState({ visible: true, string, note, blind });
      requestAnimationFrame(() => paint(cents));
    },
    update: (cents) => paint(cents),
    reveal: () => {
      blindRef.current = false;
      setState((s) => ({ ...s, blind: false }));
      requestAnimationFrame(() => paint(lastCents.current));
    },
    hide: (delayMs = 0) => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => setState((s) => ({ ...s, visible: false })), delayMs);
    },
  }));

  return (
    <div
      aria-hidden={!state.visible}
      className={cn(
        "pointer-events-none absolute left-1/2 z-20 w-[min(88%,264px)] -translate-x-1/2 rounded-2xl border border-border bg-background/85 px-4 pb-2.5 pt-2 shadow-xl backdrop-blur-md transition-all duration-200",
        placement === "top" ? "top-3" : "bottom-3",
        state.visible
          ? "translate-y-0 opacity-100"
          : placement === "top"
            ? "-translate-y-2 opacity-0"
            : "translate-y-2 opacity-0"
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-xs text-muted-foreground">String {state.string}</div>
        <span
          ref={lockRef}
          data-on="false"
          className="flex items-center gap-1 text-xs font-semibold text-[#5fbf7f] opacity-0 transition-opacity data-[on=true]:opacity-100"
        >
          <Check className="size-3.5" /> In tune
        </span>
      </div>
      <div className="flex items-baseline justify-center gap-2">
        <span className="font-heading text-3xl font-bold text-foreground">{state.note}</span>
        {state.blind ? (
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <Ear className="size-4" /> listen…
          </span>
        ) : (
          <span ref={centsRef} className="text-lg font-semibold tabular-nums">
            0¢
          </span>
        )}
      </div>
      <div className={cn("mt-1 transition-opacity", state.blind && "opacity-25")}>
        <TuningGauge needleRef={needleRef} compact className="gap-1" />
      </div>
    </div>
  );
}
