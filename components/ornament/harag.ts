// ሐረግ: the woven band that Ethiopian scribes paint at the head of a page. Four ribbons cross over
// and under each other, with a painted cell in every gap. The weave is worked out along a line
// (s = distance along it, t = −1…1 across it) and then laid on a path.

export interface Point {
  x: number;
  y: number;
}
export type Place = (s: number, t: number) => Point;

export interface Weave {
  cells: { d: string; color: number }[];
  under: string; // ribbon pieces that pass below at their crossing
  over: string;
}

const STRANDS = 4;
// Between one crossing and the next along a ribbon (a quarter turn is π/4).
const CUTS = [-1 / 8, 1 / 8, 1 / 2, 7 / 8, 9 / 8, 3 / 2, 15 / 8].map((x) => x * Math.PI);
const OVER = [true, false, true, false, true, false]; // the crossings in those pieces alternate

const round = (n: number) => Math.round(n * 10) / 10;
// Nearly straight diagonals with a tight turn at the edge, as a reed pen draws them.
const wave = (phase: number) => Math.asin(0.97 * Math.sin(phase)) / Math.asin(0.97);

function line(points: Point[]): string {
  return points.map((p, i) => `${i ? "L" : "M"}${round(p.x)} ${round(p.y)}`).join("");
}

/** periods: how many times the pattern repeats over `length`. Colours are indexes into a palette of `colors`. */
export function weave(place: Place, length: number, periods: number, colors: number): Weave {
  const perPhase = length / (periods * 2 * Math.PI);
  const cells: Weave["cells"] = [];
  const steps = periods * 4;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * length;
    const b = ((i + 1) / steps) * length;
    const mid = (a + b) / 2;
    const edge = [place(a, -1), place(mid, -1), place(b, -1), place(b, 1), place(mid, 1), place(a, 1)];
    cells.push({ d: `${line(edge)}Z`, color: i % colors });
  }
  let under = "";
  let over = "";
  const last = periods * 2 * Math.PI;
  for (let k = 0; k < STRANDS; k++) {
    const shift = (k * Math.PI) / 2;
    for (let p = -1; p <= periods; p++) {
      for (let c = 0; c < 6; c++) {
        const from = Math.max(0, p * 2 * Math.PI + CUTS[c] - shift - 0.03);
        const to = Math.min(last, p * 2 * Math.PI + CUTS[c + 1] - shift + 0.03);
        if (to <= from) continue;
        const n = Math.max(2, Math.ceil((to - from) / 0.22));
        const pts = Array.from({ length: n + 1 }, (_, i) => {
          const phase = from + ((to - from) * i) / n;
          return place(phase * perPhase, 0.82 * wave(phase + shift));
        });
        if (OVER[c]) over += line(pts);
        else under += line(pts);
      }
    }
  }
  return { cells, under, over };
}

