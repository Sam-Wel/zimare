// Ethiopian qenet (ቅኝት) data and the traditional krar string layout.
// Everything musical about the krar lives here, so correcting a scale or
// the layout is a one-line edit.

export type QenetId =
  | "tizita-major"
  | "tizita-minor"
  | "bati-major"
  | "bati-minor"
  | "ambassel"
  | "anchihoye";

export interface Qenet {
  id: QenetId;
  name: string;
  geez: string;
  mode: "major" | "minor" | null;
  // Semitones above the tonic, ascending; offsets[0] is always 0.
  offsets: readonly [number, number, number, number, number];
  // Letter steps above the tonic's letter (C→D is 1), used to spell each
  // note the way the confirmed table does: Tizita in C is C D E G A, not
  // C D E G G𝄪.
  letters: readonly [number, number, number, number, number];
}

// Confirmed with Samuel (Nov 2026), shown in C:
//   Tizita major C D E G A · Tizita minor C D E♭ G A♭
//   Bati major   C E F G B · Bati minor   C E♭ F G B♭
//   Ambassel     C D♭ F G A♭ · Anchihoye  C D♭ F G♭ A
export const QENETS: readonly Qenet[] = [
  { id: "tizita-major", name: "Tizita", geez: "ትዝታ", mode: "major", offsets: [0, 2, 4, 7, 9], letters: [0, 1, 2, 4, 5] },
  { id: "tizita-minor", name: "Tizita", geez: "ትዝታ", mode: "minor", offsets: [0, 2, 3, 7, 8], letters: [0, 1, 2, 4, 5] },
  { id: "bati-major", name: "Bati", geez: "ባቲ", mode: "major", offsets: [0, 4, 5, 7, 11], letters: [0, 2, 3, 4, 6] },
  { id: "bati-minor", name: "Bati", geez: "ባቲ", mode: "minor", offsets: [0, 3, 5, 7, 10], letters: [0, 2, 3, 4, 6] },
  { id: "ambassel", name: "Ambassel", geez: "አምባሰል", mode: null, offsets: [0, 1, 5, 7, 8], letters: [0, 1, 3, 4, 5] },
  { id: "anchihoye", name: "Anchihoye", geez: "አንቺሆዬ", mode: null, offsets: [0, 1, 5, 6, 9], letters: [0, 1, 3, 4, 5] },
];

export const DEFAULT_QENET: QenetId = "tizita-major";

export function getQenet(id: QenetId): Qenet {
  return QENETS.find((q) => q.id === id) ?? QENETS[0];
}

export function qenetLabel(q: Qenet): string {
  return q.mode ? `${q.name} ${q.mode}` : q.name;
}

// Traditional krar layout (Teffera 2011; Abele Begena training guide),
// confirmed with Samuel: strings are numbered 1→6 across the instrument.
// String 5 is the departure pitch (the tonic, lowest), string 6 doubles it
// an octave up, and strings 1–4 carry scale degrees 2–5, rising.
export interface KrarStringSpec {
  number: number;
  degree: number; // index into Qenet.offsets
  octave: 0 | 1;
  finger: string; // left-hand finger that plays it
}

export const KRAR_STRINGS: readonly KrarStringSpec[] = [
  { number: 1, degree: 1, octave: 0, finger: "thumb" },
  { number: 2, degree: 2, octave: 0, finger: "thumb" },
  { number: 3, degree: 3, octave: 0, finger: "index" },
  { number: 4, degree: 4, octave: 0, finger: "middle" },
  { number: 5, degree: 0, octave: 0, finger: "ring" },
  { number: 6, degree: 0, octave: 1, finger: "little" },
];

export const STRING_COUNT = KRAR_STRINGS.length;

// Order of the arpeggio that lets you hear a new qenet: tonic first, then
// up through the scale to the octave (string indices, 0-based).
export const ARPEGGIO_ORDER = [4, 0, 1, 2, 3, 5] as const;

// Key names as players say them; sharps only where the key is a sharp key.
export const KEY_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"] as const;

// Letter index (C=0 … B=6) used to spell each key's tonic.
const KEY_LETTERS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6] as const;
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11] as const;
const FLAT_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"] as const;

export type Voice = -1 | 0 | 1;
export const VOICES: readonly { value: Voice; label: string }[] = [
  { value: -1, label: "Low" },
  { value: 0, label: "Mid" },
  { value: 1, label: "High" },
];

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

// The tonic (string 5) sits between A3 and G♯4 for a mid voice: a
// comfortable singing range. Low/High move it an octave.
export function tonicMidi(tonicPc: number, voice: Voice): number {
  return 57 + ((tonicPc - 9 + 12) % 12) + 12 * voice;
}

// Target MIDI note (fractional allowed later via cents) for each string,
// indexed by string number − 1.
export function krarTargets(qenetId: QenetId, tonicPc: number, voice: Voice): number[] {
  const q = getQenet(qenetId);
  const base = tonicMidi(tonicPc, voice);
  return KRAR_STRINGS.map((s) => base + q.offsets[s.degree] + 12 * s.octave);
}

export interface SpelledNote {
  name: string; // e.g. "E♭"
  octave: number; // scientific octave, e.g. 4
}

function accidental(diff: number): string {
  return diff === 1 ? "♯" : diff === -1 ? "♭" : "";
}

// Spells the note for one string so it matches the qenet table.
export function spellString(qenetId: QenetId, tonicPc: number, voice: Voice, stringIndex: number): SpelledNote {
  const q = getQenet(qenetId);
  const spec = KRAR_STRINGS[stringIndex];
  const midi = tonicMidi(tonicPc, voice) + q.offsets[spec.degree] + 12 * spec.octave;
  const pc = ((midi % 12) + 12) % 12;
  const letter = (KEY_LETTERS[tonicPc] + q.letters[spec.degree]) % 7;
  const diff = ((pc - LETTER_PC[letter] + 18) % 12) - 6;
  if (Math.abs(diff) <= 1) {
    return { name: LETTERS[letter] + accidental(diff), octave: Math.floor((midi - diff) / 12) - 1 };
  }
  // A double accidental would be needed (e.g. D♭ Anchihoye); use the plain name.
  return { name: FLAT_NAMES[pc], octave: Math.floor(midi / 12) - 1 };
}

export function formatNote(n: SpelledNote): string {
  return `${n.name}${n.octave}`;
}

// The five pitch classes of a qenet in a key, for the 12-note ring.
export function qenetPitchClasses(qenetId: QenetId, tonicPc: number): number[] {
  return getQenet(qenetId).offsets.map((o) => (tonicPc + o) % 12);
}
