"use client";

import { Ear, RotateCcw, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { tuningColor } from "@/lib/pitch";
import { KRAR_STRINGS } from "@/lib/qenet";

const STEPS = [-100, -5, -1, 1, 5, 100] as const;

function stepLabel(s: number) {
  const sign = s > 0 ? "+" : "−";
  return Math.abs(s) === 100 ? `${sign}½ step` : `${sign}${Math.abs(s)}¢`;
}

export function TunePanel({
  selected,
  note,
  offset,
  assist,
  compact = false,
  onNudge,
  onResetString,
  onResetAll,
  onAssist,
}: {
  selected: number;
  note: string;
  offset: number;
  assist: boolean;
  compact?: boolean;
  onNudge: (delta: number) => void;
  onResetString: () => void;
  onResetAll: () => void;
  onAssist: (on: boolean) => void;
}) {
  const r = Math.round(offset);
  const has = selected >= 0;
  return (
    <div className="flex flex-col gap-2.5">
      {!compact && (
        <div className="flex items-baseline justify-between">
          <div className="text-sm text-muted-foreground">
            {has ? (
              <>
                String {KRAR_STRINGS[selected].number} · <span className="font-semibold text-foreground">{note}</span>
              </>
            ) : (
              "Pick a string to tune"
            )}
          </div>
          {has && (
            <div className="text-sm font-semibold tabular-nums" style={{ color: tuningColor(offset) }}>
              {r === 0 ? "in tune" : `${r > 0 ? "+" : "−"}${Math.abs(r)}¢`}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-6 gap-1">
        {STEPS.map((s) => (
          <Button
            key={s}
            variant="outline"
            size="sm"
            disabled={!has}
            onClick={() => onNudge(s)}
            className="h-9 px-0 text-xs tabular-nums"
            aria-label={`${s > 0 ? "Raise" : "Lower"} by ${Math.abs(s) === 100 ? "a half step" : `${Math.abs(s)} cents`}`}
          >
            {stepLabel(s)}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="ghost" size="sm" disabled={!has || r === 0} onClick={onResetString}>
          <RotateCcw /> Reset string
        </Button>
        <Button variant="ghost" size="sm" onClick={onResetAll}>
          <Wand2 /> Tune all to qenet
        </Button>
        <div
          role="radiogroup"
          aria-label="Tuning help"
          className={cn("ml-auto grid grid-cols-2 gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5 text-xs")}
        >
          <button
            type="button"
            role="radio"
            aria-checked={assist}
            onClick={() => onAssist(true)}
            className={cn(
              "rounded-md px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              assist ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            )}
          >
            Help me
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!assist}
            onClick={() => onAssist(false)}
            className={cn(
              "flex items-center gap-1 rounded-md px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              !assist ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            )}
          >
            <Ear className="size-3" /> By ear
          </button>
        </div>
      </div>
    </div>
  );
}
