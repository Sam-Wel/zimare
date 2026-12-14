// The themes of the mezmur filter, in the order they are shown. The clean list itself is made in the
// main checkout (data/mezmur/themes.json); a theme typed on the admin page that is not listed here
// still works and is shown under "ካልእ".

export type ThemeGroupKey = "god" | "mary" | "saints" | "feasts" | "seasons" | "other";

export interface ThemeGroup {
  key: ThemeGroupKey;
  label: string;
  english: string;
  themes: readonly string[];
}

export const THEME_GROUPS: readonly ThemeGroup[] = [
  { key: "god", label: "እግዚአብሔር", english: "God", themes: ["እግዚአብሔር", "ሥላሴ", "ኢየሱስ ክርስቶስ", "መድኃኔ ዓለም"] },
  {
    key: "mary",
    label: "ማርያም",
    english: "St. Mary",
    themes: ["ማርያም", "ኪዳነ ምሕረት", "ልደታ ለማርያም", "ወርኃ ጽጌ", "ኅዳር ጽዮን", "አስተርእዮ ማርያም", "ፍልሰታ", "ስደት"],
  },
  {
    key: "saints",
    label: "መላእክትን ቅዱሳንን",
    english: "Angels and saints",
    themes: [
      "ሚካኤል", "ገብርኤል", "መላእክት", "ቅዱሳን", "ጻድቃን", "ሰማዕታት", "ዮሐንስ", "ጊዮርጊስ", "ያሬድ", "ኣቡነ ኣረጋዊ",
      "ኣቡነ ሰላማ", "ተክለ ሃይማኖት", "ገብረ መንፈስ ቅዱስ", "እንድርያስ",
    ],
  },
  {
    key: "feasts",
    label: "በዓላት",
    english: "Feasts",
    themes: [
      "ርእሰ ዐውደ ዓመት", "መስቀል", "ልደት", "ጥምቀት", "ቃና ዘገሊላ", "ደብረ ታቦር", "ሆሣዕና", "ስቕለት", "ትንሣኤ", "ዕርገት",
      "ጰራቅሊጦስ", "በዓለ እግዚኣብሔር", "ክብረ ታቦት",
    ],
  },
  {
    key: "seasons",
    label: "ወርሕን ወቕትን",
    english: "Months and seasons",
    themes: [
      "ጾም", "ዘመነ መርዓዊ", "መስከረም", "ጥቅምቲ", "ሕዳር", "ታሕሳስ", "ጥሪ", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት",
      "ሰነ", "ሓምለ", "ነሓሰ", "ጳጉሜን",
    ],
  },
  {
    key: "other",
    label: "ካልእ",
    english: "Other",
    themes: ["ንስሓ", "ምስጋና", "ወረብ", "መርዓ", "ሕጻናት", "ዘወትር", "ቤተክርስቲያን", "ተዋሕዶ", "ደብረ ሲና"],
  },
];

const GROUP_OF = new Map<string, ThemeGroupKey>(
  THEME_GROUPS.flatMap((g) => g.themes.map((t) => [t, g.key] as const))
);

export function groupOfTheme(theme: string): ThemeGroupKey {
  return GROUP_OF.get(theme) ?? "other";
}

// "ካልእ" holds the most songs, so two of its big themes are painted in colours of their own.
const PIGMENTS: Record<string, ThemeGroupKey> = { ምስጋና: "god", ወረብ: "seasons" };

/** The colour a theme is painted in (.pigment[data-group] in globals.css). */
export function pigmentOf(theme: string): ThemeGroupKey {
  return PIGMENTS[theme] ?? groupOfTheme(theme);
}

// What a theme is about, when the Ge'ez name alone may not tell a reader of the other language.
const LABELS: Record<string, string> = { መርዓ: "መርዓ · ሠርግ" };

export function themeLabel(theme: string): string {
  return LABELS[theme] ?? theme;
}
