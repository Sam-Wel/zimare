import { useId } from "react";
import { cn } from "@/lib/utils";
import { archUrl, type Picture } from "@/lib/pictures";
import type { ThemeGroupKey } from "@/lib/themes";
import { weave } from "./harag";

// Colours come from the tokens in app/globals.css.

const TILE = { w: 88, h: 22 };
const BAND = weave((s, t) => ({ x: s, y: TILE.h / 2 + (t * TILE.h) / 2 }), TILE.w, 1, 2);

/** A ሐረግ band, gold woven on wine, as wide as its place. */
export function HaragBand({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("block w-full", className)} height={TILE.h}>
      <defs>
        <pattern id={id} width={TILE.w} height={TILE.h} patternUnits="userSpaceOnUse">
          {BAND.cells.map((c, i) => (
            <path key={i} d={c.d} fill={c.color ? "var(--canopy-deep)" : "var(--canopy-bright)"} />
          ))}
          <g fill="none" strokeLinejoin="round">
            {[BAND.under, BAND.over].map((d, i) => (
              <g key={i}>
                <path d={d} stroke="var(--canopy-deep)" strokeWidth="4.6" />
                <path d={d} stroke="var(--gold)" strokeWidth="2.5" />
              </g>
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height={TILE.h} fill={`url(#${id})`} />
      <path d={`M0 .75H6000M0 ${TILE.h - 0.75}H6000`} stroke="var(--gold)" strokeWidth="1.5" />
    </svg>
  );
}

/** The fringe that hangs from a canopy. */
export function Fringe({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("block w-full", className)} height="15">
      <defs>
        <pattern id={id} width="24" height="15" patternUnits="userSpaceOnUse">
          <path d="M0 0H24V1A12 10 0 0 1 0 1Z" fill="var(--canopy)" />
          <path d="M0 1A12 10 0 0 0 24 1" fill="none" stroke="var(--gold)" strokeWidth="1.5" />
          <circle cx="12" cy="13" r="1.7" fill="var(--gold)" />
        </pattern>
      </defs>
      <rect width="100%" height="15" fill={`url(#${id})`} />
    </svg>
  );
}

/** A cross of woven arms, as tooled on leather book covers. */
export function Cross({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-21 -21 42 56" className={className} fill="currentColor">
      <path d="M-1.6 20H1.6L3 34H-3Z" />
      <path
        fillRule="evenodd"
        d="M0-20 5-14 3.4-9.6Q9.6-8.6 9.6-3.4L14-5 20 0 14 5 9.6 3.4Q9.6 8.6 3.4 9.6L5 14 0 20-5 14-3.4 9.6Q-9.6 8.6-9.6 3.4L-14 5-20 0-14-5-9.6-3.4Q-9.6-8.6-3.4-9.6L-5-14ZM0-6.4-6.4 0 0 6.4 6.4 0Z"
      />
      <path d="M0-3.4 3.4 0 0 3.4-3.4 0Z" />
    </svg>
  );
}

const PETALS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * 2 * Math.PI;
  return { cx: Math.round(Math.sin(a) * 190) / 10, cy: Math.round(Math.cos(a) * 190) / 10 };
});

/** A painted flower with a song's number, or an icon, in it; coloured by what the song is about. */
export function Medallion({ group, children, className }: { group?: ThemeGroupKey | null; children: React.ReactNode; className?: string }) {
  return (
    <span data-group={group ?? "none"} className={cn("pigment relative grid size-12 shrink-0 place-items-center text-sm font-semibold tabular-nums", className)}>
      <svg aria-hidden viewBox="-25 -25 50 50" className="absolute inset-0 size-full">
        <g fill="var(--pigment-text)" opacity="0.35">
          {PETALS.map((c, i) => (
            <circle key={i} {...c} r="5" />
          ))}
        </g>
        <circle r="18.5" fill="var(--pigment)" />
      </svg>
      <span className="relative text-ivory">{children}</span>
    </span>
  );
}

/** A painting standing in a gilded arch, as they do on the church walls. Give it a width. */
export function Arch({ picture, eager, className }: { picture: Picture; eager?: boolean; className?: string }) {
  return (
    <span className={cn("block shrink-0 rounded-t-full rounded-b-lg border border-gold p-1", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already cut to size */}
      <img
        src={archUrl(picture)}
        alt=""
        width={480}
        height={600}
        loading={eager ? "eager" : "lazy"}
        className="aspect-4/5 w-full rounded-t-full rounded-b-md object-cover"
      />
    </span>
  );
}
