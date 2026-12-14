"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import type { KrarSettings } from "./use-krar-state";

function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <div className="text-sm text-foreground">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
          checked ? "border-primary bg-primary" : "border-border bg-muted"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-[1.125rem] rounded-full bg-foreground shadow transition-transform",
            checked ? "translate-x-[1.05rem] bg-primary-foreground" : "translate-x-0.5"
          )}
        />
      </button>
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div className="py-1">
      <div className="flex justify-between text-sm">
        <label htmlFor={id} className="text-foreground">
          {label}
        </label>
        <span className="tabular-nums text-muted-foreground">{Math.round(value * 100)}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-6 w-full cursor-pointer accent-[var(--primary)]"
      />
    </div>
  );
}

export function KrarSettingsPanel({
  settings,
  update,
}: {
  settings: KrarSettings;
  update: (patch: Partial<KrarSettings>) => void;
}) {
  return (
    <div className="flex flex-col">
      <Slider label="Volume" value={settings.volume} onChange={(volume) => update({ volume })} />
      <Slider label="Warmth (bowl resonance)" value={settings.warmth} onChange={(warmth) => update({ warmth })} />
      <div className="my-1.5 h-px bg-border" />
      <Switch
        label="Play the qenet when it changes"
        checked={settings.preview}
        onChange={(preview) => update({ preview })}
      />
      <Switch label="Haptic tick on pluck" hint="Android phones" checked={settings.haptics} onChange={(haptics) => update({ haptics })} />
      <Switch
        label="Left-handed"
        hint="Mirror the krar and strings"
        checked={settings.mirror}
        onChange={(mirror) => update({ mirror })}
      />
      <Switch
        label="Show note names"
        hint="Off shows string numbers"
        checked={settings.labels === "note"}
        onChange={(on) => update({ labels: on ? "note" : "number" })}
      />
    </div>
  );
}
