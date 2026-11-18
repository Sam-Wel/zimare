// Krar sound: Karplus-Strong plucked-string synthesis, rendered to buffers
// and played through a bowl/skin body filter. renderPluck() is pure (no Web
// Audio), so scripts/check-krar-tuning.ts can measure it in Node.

export interface PluckOptions {
  velocity?: number; // 0..1, shapes brightness of the attack
  position?: number; // pluck point as a fraction of the string (0..0.5)
  seed?: number; // noise seed, for repeatable renders
  maxSeconds?: number;
}

// Sustain (time to fall 60 dB): about 3.4 s on a low string, 1.4 s on a
// high one, like gut/nylon strings over a skin bowl.
export function t60For(freq: number): number {
  return Math.min(3.6, Math.max(1.2, 3.4 * Math.pow(110 / freq, 0.32)));
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Phase delay (in samples) of the allpass (C + z⁻¹)/(1 + C·z⁻¹) at w.
function allpassDelay(c: number, w: number): number {
  const num = Math.atan2(Math.sin(w), c + Math.cos(w));
  const den = Math.atan2(c * Math.sin(w), 1 + c * Math.cos(w));
  return (num - den) / w;
}

// Allpass coefficient whose phase delay at w is exactly `delta` samples.
// The usual (1−Δ)/(1+Δ) shortcut drifts by a few cents on high strings.
function allpassCoef(delta: number, w: number): number {
  let lo = -0.999;
  let hi = 0.999;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (allpassDelay(mid, w) > delta) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function renderPluck(freq: number, sampleRate: number, opts: PluckOptions = {}): Float32Array {
  const velocity = Math.min(1, Math.max(0, opts.velocity ?? 0.7));
  const position = Math.min(0.5, Math.max(0.05, opts.position ?? 0.2));
  const rand = mulberry32(opts.seed ?? Math.floor(Math.random() * 2 ** 31));

  // Loop delay must total P samples: N (integer) + 0.5 (averaging filter)
  // + delta (allpass), with delta kept in [0.15, 1.15) for a stable allpass.
  const period = sampleRate / freq;
  const n = Math.max(2, Math.floor(period - 0.5 - 0.15));
  const delta = period - 0.5 - n;
  const w = (2 * Math.PI * freq) / sampleRate;
  const c = allpassCoef(delta, w);

  const t60 = t60For(freq);
  // Per-period loss so the fundamental falls 60 dB in t60 seconds; the
  // averaging filter already loses cos(w/2) per period.
  const g = Math.min(0.99995, Math.pow(10, -3 / (t60 * freq)) / Math.cos(w / 2));

  // Excitation: one period of noise, darker for soft plucks, with a comb
  // notch for where along the string it was plucked.
  const exc = new Float32Array(n);
  const smooth = Math.min(0.85, Math.max(0.05, 0.78 - 0.68 * velocity));
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp = (1 - smooth) * (rand() * 2 - 1) + smooth * lp;
    exc[i] = lp;
  }
  const m = Math.max(1, Math.round(position * n));
  const combed = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    combed[i] = exc[i] - (i >= m ? exc[i - m] : 0);
    mean += combed[i];
  }
  mean /= n;
  let peak = 1e-9;
  for (let i = 0; i < n; i++) {
    combed[i] -= mean;
    peak = Math.max(peak, Math.abs(combed[i]));
  }

  const seconds = Math.min(opts.maxSeconds ?? 4, t60);
  const len = Math.ceil(seconds * sampleRate);
  const y = new Float32Array(len);
  let prev = 0;
  let apIn = 0;
  let apOut = 0;
  for (let i = 0; i < len; i++) {
    const delayed = i >= n ? y[i - n] : 0;
    const avg = 0.5 * (delayed + prev);
    prev = delayed;
    const ap = c * avg + apIn - c * apOut;
    apIn = avg;
    apOut = ap;
    y[i] = (i < n ? combed[i] / peak : 0) + g * ap;
  }

  // DC blocker, then a short fade so the buffer ends silently.
  let x1 = 0;
  let y1 = 0;
  let outPeak = 1e-9;
  for (let i = 0; i < len; i++) {
    const x = y[i];
    const out = x - x1 + 0.995 * y1;
    x1 = x;
    y1 = out;
    y[i] = out;
    outPeak = Math.max(outPeak, Math.abs(out));
  }
  const fade = Math.min(len, Math.floor(0.08 * sampleRate));
  const scale = 0.9 / outPeak;
  for (let i = 0; i < len; i++) {
    const tail = i >= len - fade ? (len - i) / fade : 1;
    y[i] *= scale * tail;
  }
  return y;
}

// Three pluck strengths per string, each with its own pluck point
// (plucking nearer the bridge sounds brighter).
const LAYERS = [
  { velocity: 0.35, position: 0.27 },
  { velocity: 0.65, position: 0.2 },
  { velocity: 0.95, position: 0.13 },
] as const;

function layerFor(velocity: number): number {
  return velocity < 0.45 ? 0 : velocity < 0.78 ? 1 : 2;
}

function cents(a: number, b: number): number {
  return 1200 * Math.log2(a / b);
}

// Where a string is plucked colours it, as on a real krar: near either end
// it's bright and twangy, in the middle round and hollow. dB for a high
// shelf, from the pluck point (0 = bridge … 1 = yoke).
export function pluckTone(position: number): number {
  const fromEnd = Math.min(position, 1 - position); // 0 … 0.5
  return Math.max(-4.5, Math.min(5.5, 7.5 - 24 * fromEnd));
}

interface CachedString {
  freq: number;
  buffers: (AudioBuffer | null)[];
}

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  bufferFreq: number;
}

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  webkitAudioContext?: typeof AudioContext;
};

const RERENDER_CENTS = 35;

export class KrarSynth {
  private ctx: AudioContext | null = null;
  private input: GainNode | null = null;
  private master: GainNode | null = null;
  private body: BiquadFilterNode[] = [];
  private voices: (Voice | null)[];
  private cache: (CachedString | null)[];
  private targets: number[] = [];
  private renderQueued = false;
  private volume = 0.85;
  private warmth = 0.6;

  constructor(private readonly stringCount: number) {
    this.voices = Array.from({ length: stringCount }, () => null);
    this.cache = Array.from({ length: stringCount }, () => null);
  }

  get started(): boolean {
    return this.ctx !== null;
  }

  // Must run inside a user gesture (pointerdown, keydown, click): browsers
  // only allow audio to start from one. Safe to call on every gesture.
  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      try {
        // Lets iPhones play even with the ringer switch on silent.
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = "playback";
      } catch {
        // not supported; fine
      }
      const w = window as IdleWindow;
      const Ctor = window.AudioContext || w.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: "interactive" });
      this.buildGraph(this.ctx);
      this.queueRender();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private buildGraph(ctx: AudioContext) {
    const input = ctx.createGain();
    const air = ctx.createBiquadFilter(); // the bowl's air resonance
    air.type = "peaking";
    air.frequency.value = 190;
    air.Q.value = 1.1;
    const wood = ctx.createBiquadFilter();
    wood.type = "peaking";
    wood.frequency.value = 460;
    wood.Q.value = 1.4;
    const skin = ctx.createBiquadFilter(); // the skin's nasal brightness
    skin.type = "peaking";
    skin.frequency.value = 2600;
    skin.Q.value = 1.6;
    const soften = ctx.createBiquadFilter();
    soften.type = "highshelf";
    soften.frequency.value = 7000;
    this.body = [air, wood, skin, soften];

    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;

    const send = ctx.createGain();
    send.gain.value = 0.14;
    const room = ctx.createConvolver();
    room.buffer = this.roomImpulse(ctx);

    input.connect(air).connect(wood).connect(skin).connect(soften);
    soften.connect(master);
    soften.connect(send).connect(room).connect(master);
    master.connect(comp).connect(ctx.destination);

    this.input = input;
    this.master = master;
    this.applyVolume();
    this.applyWarmth();
  }

  // A small, warm room: 1.3 s of decaying noise, darker as it fades.
  private roomImpulse(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 1.3);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    const rand = mulberry32(7);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const k = Math.min(0.9, 0.2 + t * 0.6);
        lp = (1 - k) * (rand() * 2 - 1) + k * lp;
        data[i] = lp * Math.exp(-t * 4.2) * (i < 64 ? i / 64 : 1);
      }
    }
    return ir;
  }

  setVolume(v: number) {
    this.volume = v;
    this.applyVolume();
  }

  setWarmth(w: number) {
    this.warmth = w;
    this.applyWarmth();
  }

  private applyVolume() {
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume * 0.9, this.ctx.currentTime, 0.02);
    }
  }

  private applyWarmth() {
    const [air, wood, skin, soften] = this.body;
    if (!air) return;
    const w = this.warmth;
    air.gain.value = 6 * w;
    wood.gain.value = 3.5 * w;
    skin.gain.value = 1 + 2 * w;
    soften.gain.value = -2 - 5 * w;
  }

  // Tell the synth what each string is tuned to, so it can prepare its
  // sounds in idle time before they're needed.
  setTargets(freqs: number[]) {
    this.targets = freqs.slice();
    this.queueRender();
  }

  private queueRender() {
    if (this.renderQueued || !this.ctx) return;
    this.renderQueued = true;
    const w = window as IdleWindow;
    const run = () => {
      this.renderQueued = false;
      if (this.renderOne()) this.queueRender();
    };
    if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 200 });
    else window.setTimeout(run, 30);
  }

  // Renders one missing or out-of-date buffer; returns true if more remain.
  private renderOne(): boolean {
    if (!this.ctx) return false; // disposed while a render was queued
    for (let i = 0; i < this.targets.length && i < this.stringCount; i++) {
      const freq = this.targets[i];
      let entry = this.cache[i];
      if (!entry || Math.abs(cents(freq, entry.freq)) > RERENDER_CENTS) {
        entry = { freq, buffers: LAYERS.map(() => null) };
        this.cache[i] = entry;
      }
      const missing = entry.buffers.findIndex((b) => b === null);
      if (missing !== -1) {
        entry.buffers[missing] = this.makeBuffer(entry.freq, missing);
        return true;
      }
    }
    return false;
  }

  private makeBuffer(freq: number, layer: number): AudioBuffer {
    const ctx = this.ctx!;
    const data = renderPluck(freq, ctx.sampleRate, LAYERS[layer]);
    const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    return buf;
  }

  private bufferFor(i: number, freq: number, layer: number): { buffer: AudioBuffer; freq: number } {
    let entry = this.cache[i];
    if (!entry || Math.abs(cents(freq, entry.freq)) > RERENDER_CENTS) {
      entry = { freq, buffers: LAYERS.map(() => null) };
      this.cache[i] = entry;
      this.queueRender();
    }
    let buffer = entry.buffers[layer];
    if (!buffer) {
      buffer = this.makeBuffer(entry.freq, layer);
      entry.buffers[layer] = buffer;
    }
    return { buffer, freq: entry.freq };
  }

  // Plucks string i at freq. `delay` (seconds) schedules it on the audio
  // clock, so arpeggios stay in time; `position` (0 = bridge … 1 = yoke) is
  // where the finger caught it. Returns false if audio isn't started.
  pluck(i: number, freq: number, velocity: number, opts: { delay?: number; pan?: number; position?: number } = {}): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.input) return false;
    const t = ctx.currentTime + Math.max(0, opts.delay ?? 0);
    this.release(i, t);

    const { buffer, freq: bufferFreq } = this.bufferFor(i, freq, layerFor(velocity));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.detune.value = cents(freq, bufferFreq);

    const gain = ctx.createGain();
    gain.gain.value = 0.12 + 0.48 * Math.pow(velocity, 1.4);

    let tail: AudioNode = gain;
    if (opts.position !== undefined) {
      const tone = ctx.createBiquadFilter();
      tone.type = "highshelf";
      tone.frequency.value = 2200;
      tone.gain.value = pluckTone(opts.position);
      tail.connect(tone);
      tail = tone;
    }
    if (typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.value = opts.pan ?? 0;
      tail.connect(panner);
      tail = panner;
    }
    source.connect(gain);
    tail.connect(this.input);

    const voice: Voice = { source, gain, bufferFreq };
    this.voices[i] = voice;
    source.onended = () => {
      if (this.voices[i] === voice) this.voices[i] = null;
      tail.disconnect();
    };
    source.start(t);
    return true;
  }

  // Bends the ringing string to freq, like turning its peg while it sounds.
  bend(i: number, freq: number) {
    const v = this.voices[i];
    if (!v || !this.ctx) return;
    v.source.detune.setTargetAtTime(cents(freq, v.bufferFreq), this.ctx.currentTime, 0.015);
  }

  isRinging(i: number): boolean {
    return this.voices[i] !== null;
  }

  // A hand laid on the string: it stops quickly but not with a click.
  damp(i: number) {
    if (this.ctx) this.release(i, this.ctx.currentTime, 0.016);
  }

  // Fades a string out quickly, as a real string stops when replucked.
  private release(i: number, at: number, timeConstant = 0.006) {
    const v = this.voices[i];
    if (!v) return;
    v.gain.gain.cancelScheduledValues(at);
    v.gain.gain.setTargetAtTime(0, at, timeConstant);
    try {
      v.source.stop(at + timeConstant * 10);
    } catch {
      // already stopped
    }
    this.voices[i] = null;
  }

  // A soft click when a string locks in tune.
  tick() {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 1568;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.07);
    osc.onended = () => g.disconnect();
  }

  // Closes the audio context. The synth stays usable: the next unlock()
  // starts a fresh context (React may remount the krar in development).
  dispose() {
    void this.ctx?.close();
    this.ctx = null;
    this.input = null;
    this.master = null;
    this.body = [];
    this.voices = this.voices.map(() => null);
    this.cache = this.cache.map(() => null);
  }
}
