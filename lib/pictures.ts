// Pictures of the themes: old church walls and a manuscript page, all free to use. Who each one shows
// was checked against the Ge'ez written on the wall where there is any (ቅዱስ ሚካኤል, the baptism).
// A theme without a picture we are sure of has none.

export interface Picture {
  file: string;
  place: string;
  by: string;
  license: string;
  source: string; // page on Wikimedia Commons
}

const commons = (name: string) => `https://commons.wikimedia.org/wiki/File:${name}`;
const DAVEY = { by: "A. Davey", license: "CC BY 2.0" };
const BAETENS = { by: "Joris Baetens", license: "CC BY-SA 4.0" };

export const PICTURES: Record<string, Picture> = {
  ማርያም: { file: "mary", place: "Azwa Maryam, Lake Tana", ...BAETENS, source: commons("0195_Azewa_Marian_klooster.jpg") },
  ልደት: { file: "nativity", place: "Narga Selassie, Lake Tana", ...DAVEY, source: commons("Ethiopian_Church_Painting_(2381661260).jpg") },
  ጥምቀት: {
    file: "baptism",
    place: "Manuscript page, University of Oregon Museum",
    by: "Unknown painter",
    license: "Public domain",
    source: commons("Baptism_-_Ethiopian_Biblical_Manuscript_U.Oregon_Museum_Shelf_Mark_10-844.jpg"),
  },
  መስቀል: { file: "cross", place: "Chapel of the Tablet, Axum", ...DAVEY, source: commons("Detail,_Ethiopian_Processional_Cross,_Chapel_of_the_Tablet_(2856103383).jpg") },
  ንስሓ: { file: "repentance", place: "Azwa Maryam, Lake Tana", ...BAETENS, source: commons("0194_Azewa_Marian_klooster.jpg") },
  ምስጋና: { file: "praise", place: "Debre Berhan Selassie, Gondar", ...DAVEY, source: commons("Angelic_Ceiling_(2426340977).jpg") },
  ወረብ: { file: "wereb", place: "Na’akuto La’ab, near Lalibela", ...DAVEY, source: commons("A_Collection_of_Ethiopian_Liturgical_Drums_(3424574812).jpg") },
  "መድኃኔ ዓለም": {
    file: "crucifixion",
    place: "Ura Kidane Mehret, Lake Tana",
    by: "Adam Jones",
    license: "CC BY-SA 2.0",
    source: commons("Crucifixion_Scene_-_Ura_Kidane_Mihret_(Church)_-_Zege_Peninsula_-_Near_Bahir_Dar_-_Ethiopia_(8679575901).jpg"),
  },
  ሚካኤል: { file: "michael", place: "Narga Selassie, Lake Tana", ...DAVEY, source: commons("Ethiopian_Church_Painting_(2380579829).jpg") },
  "ኪዳነ ምሕረት": { file: "covenant", place: "Ura Kidane Mehret, Lake Tana", ...DAVEY, source: commons("Ethiopian_Church_Painting_(2261901462).jpg") },
  "ወርኃ ጽጌ": { file: "flight", place: "Ura Kidane Mehret, Lake Tana", ...DAVEY, source: commons("Ethiopian_Church_Painting_-_Church_of_Ura_Kidane_Mihret.jpg") },
  ቅዱሳን: { file: "saints", place: "Ura Kidane Mehret, Lake Tana", by: "Bernard Gagnon", license: "CC BY-SA 3.0", source: commons("Ura_Kidane_Mehret_Church_-_Painting_02.jpg") },
  ጊዮርጊስ: { file: "george", place: "Azwa Maryam, Lake Tana", ...BAETENS, source: commons("0188_Azewa_Marian_klooster.jpg") },
};

/** Cut to 4:5, to stand in an arch. */
export const archUrl = (p: Picture) => `/art/${p.file}.webp`;

/**
 * The picture for a song: that of a theme named in its title, or else of its first theme that has one.
 * The Orthodox Mezmurat prints ልደት and ጥምቀት songs under one heading, so 95 songs carry both; when the
 * title doesn't say which feast it is, the song gets no picture rather than the wrong one.
 */
export function pictureOf({ title, topics }: { title: string; topics: readonly string[] }): Picture | null {
  const pictured = topics.filter((t) => PICTURES[t]);
  const named = pictured.find((t) => title.includes(t));
  if (named) return PICTURES[named];
  if (pictured.includes("ልደት") && pictured.includes("ጥምቀት")) return null;
  return pictured.length ? PICTURES[pictured[0]] : null;
}

// The themes on the home screen, in order.
export const HOME_THEMES = [
  "ማርያም", "ልደት", "ጥምቀት", "መስቀል", "ንስሓ", "ምስጋና", "ወረብ", "መድኃኔ ዓለም", "ሚካኤል", "ኪዳነ ምሕረት", "ወርኃ ጽጌ", "ጊዮርጊስ",
] as const;

const LICENSES: Record<string, string> = {
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
};
/** The licence's own page; none for what is in the public domain. */
export const licenseUrl = (p: Picture): string | undefined => LICENSES[p.license];

/** The picture for a list, when it is named after a theme that has one. */
export function pictureNamed(name: string): Picture | null {
  const theme = Object.keys(PICTURES).find((t) => name.includes(t));
  return theme ? PICTURES[theme] : null;
}
