// Shown while the 3D code downloads: a quiet krar silhouette in the same
// place, so nothing jumps when the real one appears.
export function KrarSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-[220px] w-full flex-col gap-3">
      <div className="h-10 w-full animate-pulse rounded-xl bg-muted/50" />
      <div className="krar-stage relative flex flex-1 items-center justify-center rounded-2xl border border-border">
        <svg viewBox="0 0 200 330" className="h-[70%] max-h-[520px] animate-pulse text-border" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
            <path d="M18 34 Q100 26 182 34" strokeWidth="9" />
            <path d="M32 36 L66 214" />
            <path d="M168 36 L134 214" />
            <ellipse cx="100" cy="258" rx="68" ry="70" />
          </g>
          <g stroke="currentColor" strokeWidth="1.5" opacity="0.7">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <line key={i} x1={74 + i * 10.4} y1="40" x2="100" y2="324" />
            ))}
          </g>
        </svg>
        <span className="absolute bottom-4 text-xs text-muted-foreground">Tuning the krar…</span>
      </div>
      <div className="grid h-14 grid-cols-6 gap-1.5">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="animate-pulse rounded-xl bg-muted/50" />
        ))}
      </div>
    </div>
  );
}
