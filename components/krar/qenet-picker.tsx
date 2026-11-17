"use client";

import { cn } from "@/lib/utils";
import { QENETS, type QenetId } from "@/lib/qenet";

// The 12 semitones as a clock face, tonic at the top, with the qenet's five
// notes lit and joined: each qenet gets a recognisable shape.
export function QenetRing({ offsets, className }: { offsets: readonly number[]; className?: string }) {
  const r = 15;
  const at = (k: number) => {
    const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
    return { x: 20 + Math.cos(a) * r, y: 20 + Math.sin(a) * r };
  };
  const lit = new Set(offsets);
  const poly = offsets.map((o) => at(o)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  return (
    <svg viewBox="0 0 40 40" className={cn("size-10 shrink-0", className)} aria-hidden="true">
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--border)" strokeWidth="1" />
      <polygon points={poly} fill="color-mix(in oklab, var(--primary) 16%, transparent)" stroke="var(--primary)" strokeWidth="1" strokeOpacity="0.7" />
      {Array.from({ length: 12 }, (_, k) => {
        const p = at(k);
        const on = lit.has(k);
        return (
          <circle
            key={k}
            cx={p.x}
            cy={p.y}
            r={k === 0 ? 3 : on ? 2.4 : 1.3}
            fill={on ? (k === 0 ? "var(--accent)" : "var(--primary)") : "var(--muted-foreground)"}
            fillOpacity={on ? 1 : 0.45}
          />
        );
      })}
    </svg>
  );
}

export function QenetPicker({ value, onChange }: { value: QenetId; onChange: (id: QenetId) => void }) {
  return (
    <div role="radiogroup" aria-label="Qenet" className="grid grid-cols-2 gap-2">
      {QENETS.map((q) => {
        const active = q.id === value;
        return (
          <button
            key={q.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(q.id)}
            className={cn(
              "group flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "border-primary/70 bg-primary/10 shadow-[inset_0_0_0_1px_var(--primary)]"
                : "border-border bg-card hover:border-primary/40 hover:bg-muted/60"
            )}
          >
            <QenetRing offsets={q.offsets} />
            <span className="min-w-0">
              <span className={cn("block font-heading text-lg leading-tight", active ? "text-primary" : "text-foreground")}>
                {q.geez}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {q.name}
                {q.mode && <span className="ml-1 rounded bg-muted px-1 py-px text-[0.65rem] uppercase tracking-wide">{q.mode}</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
