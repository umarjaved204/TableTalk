// A club's initials, for the pictures shown when a club has no artwork yet
// (the fallback crest in crest.ts, the grey badge in badge-shape.ts).

/** Words that say what kind of club it is, not which club. */
const CLUB_WORDS = new Set([
  "FC",
  "AFC",
  "CF",
  "SC",
  "SV",
  "AC",
  "AS",
  "SS",
  "SSC",
  "US",
  "RC",
  "CD",
  "UD",
  "SD",
  "TSG",
  "VFB",
  "VFL",
  "RB",
  "FSV",
  "BSC",
  "OGC",
  "1",
]);

/** Up to three letters for a club's fallback crest: "Hamburger SV" -> "HAM", "Paris FC" -> "PAR",
 *  "Borussia Mönchengladbach" -> "BM". Accents are dropped; anything else outside A-Z and 0-9 too. */
export function initials(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((w) => w !== "" && !CLUB_WORDS.has(w) && !/^\d+$/.test(w));
  if (words.length === 0) return "?";
  const [only] = words;
  if (words.length === 1 && only !== undefined) return only.slice(0, 3);
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join("");
}
