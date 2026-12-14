// Spelling-tolerant search. Ge'ez, Amharic and Tigrinya books write the same word with different
// look-alike letters (ሀሌ / ሃሌ, ጸሎት / ፀሎት, ጐይታ / ጎይታ), so both the songs and the query are folded
// to one spelling before they are compared. Used for searching only, never for what is shown.
//
// The database column `search_text` folds the lyrics the same way
// (scripts/mezmur/load_themes.py in the main checkout): change both together.

// Whole letter families (8 forms each): ሐ ኀ → ሀ, ሠ → ሰ, ዐ → አ, ፀ → ጸ, ቐ → ቀ, ኸ → ከ
const FAMILIES: [from: number, to: number][] = [
  [0x1210, 0x1200],
  [0x1280, 0x1200],
  [0x1220, 0x1230],
  [0x12d0, 0x12a0],
  [0x1340, 0x1338],
  [0x1250, 0x1240],
  [0x12b8, 0x12a8],
];

const SINGLE: Record<string, string> = {
  ሀ: "ሃ", አ: "ኣ", ዉ: "ው", ጐ: "ጎ", ኰ: "ኮ", ቈ: "ቆ", ኈ: "ሆ", ዀ: "ኮ", ቘ: "ቆ",
};

const FOLD = new Map<string, string>();
for (const [from, to] of FAMILIES) {
  for (let i = 0; i < 8; i++) FOLD.set(String.fromCharCode(from + i), String.fromCharCode(to + i));
}
for (const [from, to] of Object.entries(SINGLE)) FOLD.set(from, to);
for (const [from, to] of FOLD) FOLD.set(from, SINGLE[to] ?? to);

export function foldGeez(text: string): string {
  let out = "";
  for (const ch of text.toLowerCase()) out += FOLD.get(ch) ?? ch;
  return out
    .replace(/[‘’'`]/g, "")
    .replace(/[\s/0-9().,:;!?"“”«»‹›፡-፨…〃<>{}[\]_–—-]+/g, " ")
    .trim();
}

/** Ge'ez text is set in the serif that has its letters; names typed in English stay in the plain face. */
export const faceOf = (text: string) => (/[\u1200-\u139f\u2d80-\u2ddf]/.test(text) ? "font-heading" : "font-sans");
