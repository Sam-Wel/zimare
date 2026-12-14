// Checks that every krar string, in every qenet, key and voice, comes out of
// the synth in tune. Run: npx tsx scripts/check-krar-tuning.ts
//
// Two measurements per string:
//  - the app's own tuner (autoCorrelate) must name the right note (±25¢);
//  - a precise multi-period autocorrelation must be within ±3 cents.

import { renderPluck } from "../lib/krar-synth";
import { autoCorrelate } from "../lib/pitch";
import { KEY_NAMES, QENETS, VOICES, krarTargets, midiToFreq } from "../lib/qenet";

const SAMPLE_RATES = [44100, 48000];
const TOLERANCE_CENTS = 3;

function correlation(buf: Float32Array, start: number, lag: number, win: number): number {
  let s = 0;
  let e1 = 0;
  let e2 = 0;
  for (let i = 0; i < win; i++) {
    const a = buf[start + i];
    const b = buf[start + i + lag];
    s += a * b;
    e1 += a * a;
    e2 += b * b;
  }
  return s / Math.sqrt(e1 * e2 + 1e-20);
}

// Finds the lag of the k-th period peak near k·expected and divides by k,
// so interpolation error shrinks k-fold.
function precisePeriod(buf: Float32Array, start: number, expected: number): number {
  const win = 4096;
  const k = Math.max(1, Math.floor(2400 / expected));
  const center = k * expected;
  const span = Math.max(3, Math.ceil(center * 0.01));
  let bestLag = Math.round(center);
  let best = -Infinity;
  for (let lag = Math.floor(center - span); lag <= Math.ceil(center + span); lag++) {
    const c = correlation(buf, start, lag, win);
    if (c > best) {
      best = c;
      bestLag = lag;
    }
  }
  const c0 = correlation(buf, start, bestLag - 1, win);
  const c1 = correlation(buf, start, bestLag, win);
  const c2 = correlation(buf, start, bestLag + 1, win);
  const denom = c0 - 2 * c1 + c2;
  const offset = denom !== 0 ? (0.5 * (c0 - c2)) / denom : 0;
  return (bestLag + offset) / k;
}

let checked = 0;
let worst = 0;
const failures: string[] = [];

for (const sr of SAMPLE_RATES) {
  for (const q of QENETS) {
    for (let tonic = 0; tonic < 12; tonic++) {
      for (const voice of VOICES) {
        const targets = krarTargets(q.id, tonic, voice.value);
        targets.forEach((midi, s) => {
          const freq = midiToFreq(midi);
          const buf = renderPluck(freq, sr, { velocity: 0.65, position: 0.2, seed: 1234 + s });
          const start = Math.floor(0.12 * sr);

          const coarse = autoCorrelate(buf.subarray(start, start + 2048), sr);
          const coarseCents = coarse.freq > 0 ? 1200 * Math.log2(coarse.freq / freq) : NaN;

          const period = precisePeriod(buf, start, sr / freq);
          const measured = sr / period;
          const err = 1200 * Math.log2(measured / freq);
          worst = Math.max(worst, Math.abs(err));
          checked++;

          const label = `${q.id} ${KEY_NAMES[tonic]} ${voice.label} string ${s + 1} @${sr}Hz (${freq.toFixed(2)} Hz)`;
          if (!(Math.abs(coarseCents) <= 25)) {
            failures.push(`${label}: app tuner read ${coarse.freq.toFixed(2)} Hz (${coarseCents.toFixed(1)}¢)`);
          }
          if (Math.abs(err) > TOLERANCE_CENTS) {
            failures.push(`${label}: measured ${measured.toFixed(3)} Hz (${err.toFixed(2)}¢)`);
          }
        });
      }
    }
  }
}

console.log(`checked ${checked} strings; worst error ${worst.toFixed(2)} cents`);
if (failures.length) {
  console.log(`${failures.length} failures:`);
  for (const f of failures.slice(0, 30)) console.log("  " + f);
  process.exit(1);
}
console.log("all strings in tune");
