"use client";

import { cn } from "@/lib/utils";
import { KEY_NAMES, VOICES, midiToFreq, tonicMidi, type Voice } from "@/lib/qenet";

export function KeyPicker({
  tonic,
  voice,
  onTonic,
  onVoice,
}: {
  tonic: number;
  voice: Voice;
  onTonic: (pc: number) => void;
  onVoice: (v: Voice) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Key (tonic)" className="grid grid-cols-6 gap-1.5">
        {KEY_NAMES.map((name, pc) => {
          const active = pc === tonic;
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onTonic(pc)}
              className={cn(
                "h-10 rounded-lg border text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted/60"
              )}
            >
              {name}
            </button>
          );
        })}
      </div>

      <div>
        <div className="mb-1.5 text-xs text-muted-foreground">Voice: where string 5 (the tonic) sits</div>
        <div role="radiogroup" aria-label="Voice" className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-muted/40 p-1">
          {VOICES.map((v) => {
            const active = v.value === voice;
            const midi = tonicMidi(tonic, v.value);
            const octave = Math.floor(midi / 12) - 1;
            return (
              <button
                key={v.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onVoice(v.value)}
                className={cn(
                  "flex flex-col items-center rounded-lg py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-card text-foreground shadow-sm ring-1 ring-primary/50" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="font-semibold">{v.label}</span>
                <span className="text-[0.7rem] tabular-nums opacity-80">
                  {KEY_NAMES[tonic]}
                  {octave} · {Math.round(midiToFreq(midi))} Hz
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
