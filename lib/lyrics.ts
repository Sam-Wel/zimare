// Splits a song's lyrics into what the song page styles: stanzas, the ኣዝማች, its returns, repeat
// marks and ditto signs. It never changes a character: joining the parts again gives the lyrics back.

export interface LyricPart {
  text: string;
  kind: "words" | "repeat" | "ditto";
}

export interface LyricLine {
  kind: "line" | "refrain-return";
  parts: LyricPart[];
}

export interface LyricBlock {
  refrain: boolean;
  lines: LyricLine[];
}

const RETURN = "(ኣዝማች)"; // written by us where the book leaves the return unprinted
const CUE = /^[“"]?[አኣ]ዝ(?:ማች)?(?:[\s.…”"-]|$)/; // 'አዝ …' as the books print it

const bare = (s: string) => s.replace(/[\s.…“”"]+/g, " ").trim();

function partsOf(line: string): LyricPart[] {
  return line
    .split(/(\/\s*\d+\s*\/|〃)/)
    .filter((t) => t !== "")
    .map((text) => ({ text, kind: text === "〃" ? "ditto" : /^\/\s*\d+\s*\/$/.test(text) ? "repeat" : "words" }));
}

export function parseLyrics(lyrics: string): LyricBlock[] {
  const blocks = lyrics.split("\n\n").map((b) => b.split("\n"));
  // Some books print the return as the ኣዝማች's own first words at the foot of a stanza.
  const opening = bare(blocks[0]?.[0] ?? "");
  const isReturn = (line: string, block: number) => {
    if (line === RETURN || CUE.test(line)) return true;
    const words = bare(line);
    return block > 0 && words.split(" ").length >= 2 && opening.startsWith(words);
  };
  const hasReturn = blocks.some((b, i) => i > 0 && b.length > 1 && isReturn(b[b.length - 1], i));
  return blocks.map((lines, b) => ({
    refrain: b === 0 && blocks.length > 1 && hasReturn,
    lines: lines.map((line, i) => ({
      kind: b > 0 && i > 0 && i === lines.length - 1 && isReturn(line, b) ? "refrain-return" : "line",
      parts: partsOf(line),
    })),
  }));
}

export function lyricsText(blocks: LyricBlock[]): string {
  return blocks
    .map((b) => b.lines.map((l) => l.parts.map((p) => p.text).join("")).join("\n"))
    .join("\n\n");
}
