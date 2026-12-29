// The Champions League clubs from leagues we don't cover: a neutral badge
// (badge.ts) in the club's colour with a short code. Never a crest.
//
// Apart from the club registry (clubs/) on purpose: that list drives the
// crests, picker and team pages of the five leagues, and these clubs have
// none. Codes and colours follow football-data.org (29 Dec 2026), except
// Sabah's colours and Bodø/Glimt's code, which it doesn't have, and LASK,
// whose name is as short as a code (it says LIN).
import { clubBadge, type Colours } from "./badge-shape.ts";

const WHITE = "#ffffff";
const BLACK = "#111111";
const club = (code: string, bg: string, ink: string, accent: string): { code: string; colours: Colours } => ({
  code,
  colours: { bg, ink, accent },
});

export const EUROPEAN_CLUBS: Readonly<Record<string, ReturnType<typeof club>>> = {
  "aek-athens": club("AEK", "#ffd200", BLACK, BLACK),
  "bodo-glimt": club("BOD", "#ffe100", BLACK, BLACK),
  "club-brugge": club("BRU", "#0a5ca8", WHITE, BLACK),
  fenerbahce: club("FEN", "#ffed00", "#163962", "#163962"),
  feyenoord: club("FEY", "#c8102e", WHITE, BLACK),
  galatasaray: club("GAL", "#9f0430", "#fdb912", "#fdb912"),
  lask: club("LASK", BLACK, WHITE, "#8a8f96"),
  porto: club("FCP", "#00428c", WHITE, "#7fb2e5"),
  psv: club("PSV", "#c8102e", WHITE, "#8c0b20"),
  sabah: club("SAB", "#1f4e9e", WHITE, "#8db4e8"),
  "shakhtar-donetsk": club("SHD", "#f58220", BLACK, BLACK),
  "slavia-praha": club("SLP", "#c8102e", WHITE, "#8c0b20"),
  "slovan-bratislava": club("SBA", "#6cb4e4", "#0b2340", "#0b2340"),
  "sporting-cp": club("SPO", "#006b3f", WHITE, "#7fcfa6"),
  viking: club("VIK", "#12284b", WHITE, "#7fa0d0"),
};

/** The badge of a club in the list above, as SVG; undefined for any other. */
export function europeanBadge(slug: string): string | undefined {
  const entry = Object.hasOwn(EUROPEAN_CLUBS, slug) ? EUROPEAN_CLUBS[slug] : undefined;
  return entry && clubBadge(entry.code, entry.colours);
}
