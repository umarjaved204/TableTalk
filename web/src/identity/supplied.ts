// League artwork supplied by the site's owner, as distinct from TableTalk's
// generated marks (leagues.ts, league-concepts.ts) and from genuinely official
// or licensed files (src/identity/licensed/, empty today).
//
// The four images below are custom designs the owner made with an AI image
// tool in separate design work. They are inspired by the competitions' visual
// identities and look close to them, but they are not the official logo
// files and are not licensed. Approval of the artwork is not legal clearance:
// their resemblance is recorded here so it can be reviewed.
//
// Files: src/identity/supplied/marks/<league-slug>.webp, plus
// <league-slug>-dark.webp where the artwork has a variant for dark themes.
// assets.ts picks a licensed file first, then a supplied one, then
// TableTalk's own mark.
//
// The supplied image files are private: ignored by git and never committed to
// the public repository until a legal basis for publishing them exists. This
// metadata is public; without the files, the site uses TableTalk's own art.
import type { Resemblance } from "./types.ts";

/** How every supplied file is described wherever it is shown or listed. */
export const SUPPLIED_LABEL = "Custom competition-inspired artwork — user supplied";

/** Most a supplied raster league file may weigh. TableTalk's own SVG marks
 *  keep their 2 KB budget (tests/unit/identity.test.ts); raster artwork can't
 *  meet it without visible loss, so it has its own. The files are 192 px
 *  (the largest mark, 96 px, on a 2x screen) at WebP quality 80: 3.7 to
 *  7.8 KB on 28 Nov 2026, against 7 to 16 KB at 256 px quality 90, with no
 *  visible difference at 96 px. */
export const SUPPLIED_RASTER_BUDGET = 10 * 1024;

export interface SuppliedArtwork {
  label: typeof SUPPLIED_LABEL;
  /** Where the artwork came from. */
  provenance: string;
  /** What TableTalk did to the supplied image, if anything. */
  changes: string;
  /** How close it looks to the competition's official logo. */
  resemblance: { level: Resemblance; note: string };
  /** Whether a <slug>-dark file exists, shown on dark themes instead. */
  darkVariant: boolean;
}

const PROVENANCE =
  "Made by the site's owner with an AI image tool (ChatGPT) in separate design work and supplied on 28 Nov 2026. Not an official or licensed file.";
const CROP = "Cropped to the mark, centred on a transparent square and saved as a 192 px WebP.";
const CAUTION = "Its use is not automatically legally cleared.";

/** The supplied artwork in use, by league slug. */
export const SUPPLIED_MARKS: Readonly<Record<string, SuppliedArtwork>> = {
  "premier-league": {
    label: SUPPLIED_LABEL,
    provenance: PROVENANCE,
    changes: `${CROP} A white outline was added so the purple stays visible on dark themes, with the closed cut-outs (eyes, nose) filled white so it looks the same on every theme.`,
    resemblance: {
      level: "high",
      note: `A crowned purple lion's head in profile with a swept mane, filling a round silhouette: the same idea, colour and composition as the Premier League's logo. ${CAUTION}`,
    },
    darkVariant: false,
  },
  bundesliga: {
    label: SUPPLIED_LABEL,
    provenance: PROVENANCE,
    changes: `${CROP} The dark glow around the red panel in the supplied image was left off.`,
    resemblance: {
      level: "high",
      note: `A white player striking a volley at a ball on a red rectangle: the same idea, colours and layout as the Bundesliga's logo. ${CAUTION}`,
    },
    darkVariant: false,
  },
  "la-liga": {
    label: SUPPLIED_LABEL,
    provenance: PROVENANCE,
    changes: CROP,
    resemblance: {
      level: "high",
      note: `Two slanted coral-red L shapes, one stepped behind the other: the same idea, colour and construction as LaLiga's logo. ${CAUTION}`,
    },
    darkVariant: false,
  },
  "ligue-1": {
    label: SUPPLIED_LABEL,
    provenance: PROVENANCE,
    changes: `${CROP} The Ligue 1 wording under the mark was left off (unreadable at 24 px). Recoloured from its own alpha mask, with nothing redrawn: solid black for light themes, solid white for dark themes (ligue-1-dark).`,
    resemblance: {
      level: "high",
      note: `A slanted L and 1 monogram cut by a diagonal: the same idea and construction as Ligue 1's logo. ${CAUTION}`,
    },
    darkVariant: true,
  },
};

// --- Club crests --------------------------------------------------------

/** How every supplied crest is described wherever it is shown or listed. */
export const SUPPLIED_CREST_LABEL =
  "Custom club-inspired artwork — user supplied, AI-generated design reference";

/** Most a supplied crest file may weigh. TableTalk's own crests keep their
 *  10 KB (full) and 3 KB (small) SVG budgets; detailed raster artwork can't
 *  meet them, so it has its own. The files are 240 px (the largest crest,
 *  120 px, on a 2x screen) at WebP quality 75: 7.0 to 17.1 KB on
 *  28 Nov 2026, with no visible difference from quality 90 at 120 px. */
export const SUPPLIED_CREST_BUDGET = 20 * 1024;

/** Side of a supplied small crest (<slug>-small.webp), used at 24 px and
 *  below: the largest small crest (24 px) on a 2x screen. Made from the same
 *  supplied image as the full crest, at WebP quality 80: 1.5 to 2.6 KB on
 *  29 Nov 2026. At 64 px, 11 of the 20 Premier League files passed 3 KB. */
export const SUPPLIED_SMALL_SIZE = 48;

/** Most a supplied small crest may weigh: the same 3 KB as TableTalk's own
 *  small SVG crests, so swapping in supplied artwork costs tables nothing. */
export const SUPPLIED_SMALL_BUDGET = 3 * 1024;

export interface SuppliedCrest {
  label: typeof SUPPLIED_CREST_LABEL;
  provenance: string;
  changes: string;
  /** How close the image looks to the club's official badge. */
  resemblance: { level: Resemblance; note: string };
  /** The dark-theme files (<slug>-dark and <slug>-small-dark), where the
   *  artwork has them: what was changed for contrast, and nothing else. */
  dark?: string;
  /** The light-theme files (<slug>-light and <slug>-small-light), shown on
   *  Matchday and Programme instead, where the artwork has them: what was
   *  changed for contrast, and nothing else. */
  light?: string;
}

const PREMIER_LEAGUE_PROVENANCE =
  "AI-generated with ChatGPT image generation: a custom interpretation based on the club's identity, selected by the site's owner and supplied on 29 Nov 2026 for all 20 Premier League clubs, as the club's crest at every size in place of TableTalk's drawing (kept as the public fallback). Not an official or licensed file.";
const PREMIER_LEAGUE_CHANGES =
  "Faint haze cleared (alpha below 48 of 255) and stray specks removed (separate shapes under 400 source pixels; every intentional separate part kept), cropped to the crest, centred on a transparent square without stretching and downscaled with premultiplied alpha so no dark fringe forms. Saved twice from the same image, nothing redrawn or recoloured: a 240 px WebP at quality 75 above 24 px (lossy alpha for Coventry, Liverpool, Manchester United and Newcastle, whose detailed outlines passed 20 KB with lossless alpha; no visible change at 3x zoom), and a 48 px WebP at quality 80 (<slug>-small) at 24 px and below, so the club looks the same at every size.";

const LA_LIGA_PROVENANCE =
  "AI-generated using ChatGPT image generation; owner-selected custom interpretations based on club identities. Supplied on 29 Nov 2026 for all 20 La Liga clubs, as the club's crest at every size in place of TableTalk's drawing (kept as the public fallback). Not an official or licensed file.";
const LA_LIGA_CHANGES =
  "Prepared exactly as the Premier League crests: faint haze cleared (alpha below 48 of 255), stray specks removed (separate shapes under 400 source pixels; every intentional separate part kept), cropped to the crest, centred on a transparent square without stretching and downscaled with premultiplied alpha. For Villarreal, Athletic Club and Celta, whose first files carried a soft glow or halo outside the crest, partly transparent pixels more than 1.5 source pixels outside the solid crest were also cleared; nothing inside a crest was changed. Saved twice from the same image, nothing redrawn or recoloured: a 240 px WebP at quality 75 above 24 px and a 48 px WebP at quality 80 (<slug>-small) at 24 px and below, so the club looks the same at every size.";

const BUNDESLIGA_PROVENANCE =
  "AI-generated using ChatGPT image generation; owner-selected custom interpretations based on club identities. Supplied on 29 Nov 2026 for all 18 Bundesliga clubs, as the club's crest at every size in place of TableTalk's drawing (kept as the public fallback) and of the seven supplied full crests chosen on 28 Nov 2026 (kept in the owner's private archive). Not an official or licensed file.";
const BUNDESLIGA_CHANGES =
  "Prepared exactly as the Premier League and La Liga crests: faint haze cleared (alpha below 48 of 255), stray specks removed (separate shapes under 400 source pixels; every intentional separate part kept), cropped to the crest, centred on a transparent square without stretching and downscaled with premultiplied alpha. For Hamburger SV, Paderborn, Stuttgart and Union Berlin, whose files carried a dark shadow-glow outside the white outer outline, everything more than 1.5 source pixels outside that outline was cleared and the outline's anti-aliased rim kept as white at its own coverage; nothing inside a crest was changed. Saved twice from the same image, nothing redrawn or recoloured: a 240 px WebP at quality 75 above 24 px and a 48 px WebP at quality 80 (<slug>-small) at 24 px and below, so the club looks the same at every size.";

const SERIE_A_PROVENANCE =
  "AI-generated using ChatGPT image generation; owner-selected custom interpretations based on club identities. Supplied on 30 Nov 2026 for all 20 Serie A clubs, as the club's crest at every size in place of TableTalk's drawing (kept as the public fallback) and of the seven supplied full crests chosen on 28 Nov 2026 (kept in the owner's private archive). Not an official or licensed file.";
const SERIE_A_CHANGES =
  "Prepared exactly as the Premier League, La Liga and Bundesliga crests: faint haze cleared (alpha below 48 of 255), stray specks removed (separate shapes under 400 source pixels; every intentional separate part kept), cropped to the crest, centred on a transparent square without stretching and downscaled with premultiplied alpha. No halo or outline step was needed: every source was already a clean cut-out, and nothing inside a crest was changed. Saved twice from the same image, nothing redrawn or recoloured: a 240 px WebP at quality 75 above 24 px (lossy alpha for Udinese, whose laurel wreath passed 20 KB with lossless alpha; no visible change at 3x zoom) and a 48 px WebP at quality 80 (<slug>-small) at 24 px and below, so the club looks the same at every size.";

const LIGUE_1_PROVENANCE =
  "AI-generated using ChatGPT image generation; owner-selected custom interpretations based on club identities. Supplied on 1 Dec 2026 for all 18 Ligue 1 clubs, as the club's crest at every size in place of TableTalk's drawing (kept as the public fallback) and of the six supplied full crests chosen on 29 Nov 2026 (kept in the owner's private archive). Not an official or licensed file.";
const LIGUE_1_CHANGES =
  "Prepared exactly as the Premier League, La Liga, Bundesliga and Serie A crests: faint haze cleared (alpha below 48 of 255), stray specks removed (separate shapes under 400 source pixels; every intentional separate part kept), cropped to the crest, centred on a transparent square without stretching and downscaled with premultiplied alpha. No halo or outline step was needed. Marseille's corrected image (1 Dec 2026) was supplied on an opaque light grey square: only the background colour joined to the image's edge (outside the badge) was made transparent, its anti-aliased edge un-blended from that colour, and the white ring and cut-outs inside the badge kept opaque. Monaco's glow was already fully transparent in its file except for faint haze, cleared with the rest. Nothing inside a crest was changed. Saved twice from the same image, nothing redrawn or recoloured: a 240 px WebP at quality 75 above 24 px (quality 60 for Nice, whose detailed eagle left 2 bytes under the 20 KiB budget at 75; alpha identical, no visible change at 3x zoom) and a 48 px WebP at quality 80 (<slug>-small) at 24 px and below, all with lossless alpha, so the club looks the same at every size.";

/** A Ligue 1 supplied crest: every one is used at every size, like the other four leagues'. */
function ligue1(note: string): SuppliedCrest {
  return {
    label: SUPPLIED_CREST_LABEL,
    provenance: LIGUE_1_PROVENANCE,
    changes: LIGUE_1_CHANGES,
    resemblance: { level: "high", note: `${note} ${CAUTION}` },
  };
}

/** A Serie A supplied crest: every one is used at every size, like the Premier League's, La Liga's and the Bundesliga's. */
function serieA(note: string, dark?: string, light?: string): SuppliedCrest {
  const crest: SuppliedCrest = {
    label: SUPPLIED_CREST_LABEL,
    provenance: SERIE_A_PROVENANCE,
    changes: SERIE_A_CHANGES,
    resemblance: { level: "high", note: `${note} ${CAUTION}` },
  };
  return { ...crest, ...(dark ? { dark } : {}), ...(light ? { light } : {}) };
}

/** A Bundesliga supplied crest: every one is used at every size, like the Premier League's and La Liga's. */
function bundesliga(note: string): SuppliedCrest {
  return {
    label: SUPPLIED_CREST_LABEL,
    provenance: BUNDESLIGA_PROVENANCE,
    changes: BUNDESLIGA_CHANGES,
    resemblance: { level: "high", note: `${note} ${CAUTION}` },
  };
}

/** A La Liga supplied crest: every one is used at every size, like the Premier League's. */
function laLiga(note: string): SuppliedCrest {
  return {
    label: SUPPLIED_CREST_LABEL,
    provenance: LA_LIGA_PROVENANCE,
    changes: LA_LIGA_CHANGES,
    resemblance: { level: "high", note: `${note} ${CAUTION}` },
  };
}

/** A Premier League supplied crest: every one is used at every size. */
function premierLeague(note: string): SuppliedCrest {
  return {
    label: SUPPLIED_CREST_LABEL,
    provenance: PREMIER_LEAGUE_PROVENANCE,
    changes: PREMIER_LEAGUE_CHANGES,
    resemblance: { level: "high", note: `${note} ${CAUTION}` },
  };
}
/** Leagues revised to one supplied identity at every size: every club has a
 *  supplied record, and where its private full file is present its small
 *  file (<slug>-small.webp) must be too. Only these leagues may have small
 *  files. A league joins when its revised artwork is installed. */
export const EVERY_SIZE_LEAGUES: readonly string[] = [
  "premier_league",
  "la_liga",
  "bundesliga",
  "serie_a",
  "ligue_1",
];

/** The supplied crests in use, by club slug: all 20 Premier League clubs,
 *  all 20 La Liga clubs and all 18 Bundesliga clubs (29 Nov 2026; the
 *  Bundesliga set replaces seven full crests chosen on 28 Nov 2026), all 20
 *  Serie A clubs (30 Nov 2026; the set replaces seven full crests chosen on
 *  28 Nov 2026), then all 18 Ligue 1 clubs (1 Dec 2026, approved the same day; the set
 *  replaces six full crests chosen on 29 Nov 2026). Every club also has a
 *  supplied small file (<slug>-small.webp), see EVERY_SIZE_LEAGUES. */
export const SUPPLIED_CRESTS: Readonly<Record<string, SuppliedCrest>> = {
  "fc-augsburg": bundesliga(
    "Practically the official badge: FCA over green and red lines, a green pine cone on a golden pedestal on a field halved red and white, and 1907, in a gold-edged shield.",
  ),
  "bayer-leverkusen": bundesliga(
    "Very close: two red lions holding a central medallion between a 1904 banner and a LEVERKUSEN ribbon is the official badge's arrangement and style. The medallion carries 04, not the company's cross.",
  ),
  "bayern-munich": bundesliga(
    "Practically the official badge: FC BAYERN MÜNCHEN in white on a red ring round blue and white Bavarian lozenges, in a blue rim.",
  ),
  "borussia-dortmund": bundesliga(
    "Practically the official badge: black BVB over 09 on a yellow disc in a black ring.",
  ),
  "borussia-monchengladbach": bundesliga(
    "Practically the official badge: a black and white diamond of nested outlines with a central B and white bars.",
  ),
  "eintracht-frankfurt": bundesliga(
    "Practically the official badge: a crowned red eagle with an E shield on its chest, in a white disc inside red and white rings.",
  ),
  "sv-elversberg": bundesliga(
    "Close to the official badge: an intertwined black SVE monogram on a white disc in a black ring with a gold rim. A large C-shaped stroke wraps the letters.",
  ),
  "sc-freiburg": bundesliga(
    "Practically the official badge: an oval halved diagonally, a black griffin head on white and a white SCF monogram on black.",
  ),
  "hamburger-sv": bundesliga(
    "Practically the official emblem: a blue field with a white diamond, a black diamond and a white centre, in a white border.",
  ),
  "tsg-hoffenheim": bundesliga(
    "Practically the official badge: TSG 1899 Hoffenheim along the diagonal of a blue and white shield with a blue outline.",
  ),
  "1-fc-koln": bundesliga(
    "Practically the official badge: a white goat leaping over a red roundel with the cathedral and 1.FC KÖLN.",
  ),
  "rb-leipzig": bundesliga(
    "Practically the official badge, and a trademark question: two red bulls charging at a central ball in a white shield lettered RB LEIPZIG, the core of the Red Bull company's registered logo. Needs legal advice before public use.",
  ),
  "mainz-05": bundesliga(
    "Practically the official badge: the red 05 monogram on a white disc in a red ring.",
  ),
  "paderborn-07": bundesliga(
    "Practically the official badge: SC PADERBORN on a black bar across a white and blue disc, with 07.",
  ),
  "schalke-04": bundesliga(
    "Practically the official badge: a blue ring round a white disc with S and 04 in a blue panel and a blue bar.",
  ),
  "vfb-stuttgart": bundesliga(
    "Practically the official badge: red Gothic VfB over 18 and 93 and a yellow shield of three black Württemberg antlers, in a red-edged white shield.",
  ),
  "union-berlin": bundesliga(
    "Practically the official emblem: red and yellow 1.FC UNION lettering with Berlin's bear in a yellow medallion, on a wide white outline.",
  ),
  "werder-bremen": bundesliga(
    "Practically the official badge: a white W on a green diamond with a white outline.",
  ),
  "ac-milan": serieA(
    "Practically the official badge: an upright oval with ACM over red and black stripes beside a red cross on white, and 1899 below, in a red and black rim.",
  ),
  atalanta: serieA(
    "Practically the current official badge (the updated 2026 crest): a white female profile with streaming black and white hair on a blue disc in a black ring.",
  ),
  bologna: serieA(
    "Practically the official badge: an upright oval with BFC 1909 on a navy cap over red and navy stripes beside a red cross on white.",
  ),
  cagliari: serieA(
    "Practically the official badge: CAGLIARI over a white shield with a red cross and four Moors' heads in white headbands, in a red and navy edge.",
  ),
  como: serieA(
    "Close: COMO and 1907 in navy above lake waves on a white shield set on a navy cross, in the club's navy and white.",
  ),
  fiorentina: serieA(
    "Practically the official badge: a red fleur-de-lis on white over a purple V, inside a purple diamond with a white edge.",
  ),
  frosinone: serieA(
    "Very close: FROSINONE CALCIO on a yellow chief over a blue shield with a white lion rampant and a yellow and blue bend, in a yellow edge, is the official badge's arrangement and style.",
  ),
  genoa: serieA(
    "Very close: a gold griffin rampant on red and navy halves under a white chief with Saint George's red cross, in a gold edge, is the official badge's arrangement and style.",
  ),
  "inter-milan": serieA(
    "Practically the official badge: the white IM monogram on a blue disc in a black ring.",
  ),
  juventus: serieA(
    "Practically the official mark: the black double-stroke J monogram, without the JUVENTUS wordmark.",
    "Dark themes (30 Nov 2026): the approved files with the black artwork replaced by opaque white, nothing else. Same alpha channel, pixel for pixel (both strokes, their spacing, the transparent gap, the centring and the anti-aliased edges); no plate, glow, shadow, outline or lettering added. The black J measured 1.0 to 1.9:1 against the dark themes.",
  ),
  lazio: serieA(
    "Very close: a gold and white eagle with spread wings perched on a small shield lettered S.S. LAZIO over sky-blue and white stripes is the official badge's arrangement and style.",
    undefined,
    "Light themes (approved 1 Dec 2026, decision V2): the approved artwork unchanged (eagle, shield, lettering, colours) with a thin outline drawn under it, only where the nearest art pixel is pale (relative luminance above 0.40), in that pixel's own colour at half its value: deep gold under the gold eagle, grey under the white edges, darker sky blue under the sky blue. 9 source px (about 1.4 px) in the 240 px file and 28 source px (about 0.9 px) in the 48 px file. The art with its outline is fitted inside the usual 4 px and 1 px transparent margin (98.9% and 96.4% of the original scale, centring and proportions unchanged), so every edge pixel is transparent. No plate, glow or shadow. The original measured 1.3 to 1.6:1 at its edge on Matchday and Programme, the outlined files 1.7 to 2.2:1. Dark themes and High Contrast keep the original files.",
  ),
  lecce: serieA(
    "Close: U.S. LECCE and 1908 in gold with a yellow and red rule over a gold oak with a wolf at its roots, on a navy shield in a gold edge, follows the official badge.",
  ),
  monza: serieA(
    "Practically the official badge: AC MONZA in white on a red shield with a crowned top band and a sword, in a white edge.",
  ),
  napoli: serieA("Practically the official badge: a white serif N on light blue in a dark blue ring."),
  parma: serieA(
    "Practically the official badge: PARMA CALCIO on a yellow chief over a black cross on white beside yellow and blue stripes, in a blue edge.",
  ),
  roma: serieA(
    "Practically the official badge: the Capitoline she-wolf with the twins on yellow over maroon, ROMA and 1927, in a black edge.",
  ),
  sassuolo: serieA(
    "Practically the official badge: U.S. SASSUOLO on a green band, the town's arches and trees, green and black stripes and a football, in a grey-edged shield.",
  ),
  torino: serieA(
    "Close: a white bull rampant on granata under a white chief lettered TORINO, in a gold edge, follows the official badge; 1906 and FC beside the bull are the image's own.",
  ),
  udinese: serieA(
    "Close: UDINESE CALCIO round a black chevron on white in a grey ring, inside a gold laurel wreath under 1896, follows the club's badge.",
  ),
  venezia: serieA(
    "Very close: a black V with orange and green upper sections, a geometric lion and open cutouts is the club's modern mark's idea, colours and construction.",
    "Dark themes (30 Nov 2026): the approved artwork unchanged (black body, orange and green, lion, open cutouts) with a thin white outline drawn under it, only along the black body's edge: 16 source px (about 3.4 px) in the 240 px file and 24 source px (about 1 px) in the 48 px file, so the cutouts stay open. No glow, shadow or plate. The near-black body measured 1.0 to 1.8:1 against the dark themes.",
  ),
  // Ligue 1, 1 Dec 2026: all 18 clubs, full and small.
  angers: ligue1(
    "Practically the official badge: ANGERS over a large black SCO on white, with black and white stripes and a gold fleur-de-lis, in a gold-edged diamond.",
  ),
  auxerre: ligue1(
    "Practically the official badge: A.J.AUXERRE on a white band over a white Maltese cross round a football on blue, in a white-edged shield.",
  ),
  brest: ligue1(
    "Practically the official badge: a white ermine spot over a white serif SB, 29 and 1950 on red, in a red shield edged in white and black.",
  ),
  "le-havre": ligue1(
    "Very close: bold white HAC on navy over sky and navy halves with a crowned white salamander and 1872, in a navy shield with a thin gold inner border, is the official badge's arrangement and style.",
  ),
  "le-mans": ligue1(
    "Very close: a red horse's head with gold mane strokes on red under a black band lettered LE MANS FC, in a black-edged shield, is the official badge's arrangement and style.",
  ),
  lens: ligue1(
    "Practically the official badge: 1906 RACING CLUB DE LENS over a shield split red and yellow, a white RCL on the red and a black and white tower between two fleurs-de-lis on the yellow.",
  ),
  lille: ligue1(
    "Very close: a white mastiff's head in profile on navy and red over a red base lettered LOSC with a fleur-de-lis, in a navy-edged pentagon, is the official badge's arrangement and style.",
  ),
  lorient: ligue1(
    "Practically the official badge: the Breton flag over FC LORIENT on black and a white fish curled round 1926 on orange, in a black shield with a white edge.",
  ),
  lyon: ligue1(
    "Very close: OLYMPIQUE LYONNAIS on a red chief over blue, with an O formed by a white disc in a gold ring round a gold lion rampant beside a white L, in a gold-edged shield, is the official badge's arrangement and style.",
  ),
  marseille: ligue1(
    "Close to the club's current identity: a blue disc in a blue ring with a white inner ring, and five white tapered cut-outs that leave an abstract M in the blue field. No star or motto.",
  ),
  monaco: ligue1(
    "Practically the official badge: a gold crown lined in red over a red and white striped shield lettered AS MONACO FC, in a white and gold edge.",
  ),
  nice: ligue1(
    "Practically the official badge: a crowned gold eagle with spread wings round a black and red striped shield lettered OGC NICE, over a ribbon lettered DEPUIS 1904.",
  ),
  "paris-fc": ligue1(
    "Close to the official badge: PARIS FC over a white and sky-blue Eiffel Tower and a sailing ship in a red ring, on navy in a sky-blue-edged shield.",
  ),
  "paris-saint-germain": ligue1(
    "Practically the official badge: PARIS and SAINT-GERMAIN round a red Eiffel Tower over a gold fleur-de-lis, on a navy disc with white rings.",
  ),
  rennes: ligue1(
    "Very close: two white ermines rampant round a football in an octagon, over STADE RENNAIS FOOTBALL CLUB and 1901 on black and red halves in a gold-edged shield, is the official badge's arrangement and style.",
  ),
  strasbourg: ligue1(
    "Practically the official badge: RACING CLUB DE STRASBOURG and ALSACE round a white swirl, a red diagonal band and an RCS monogram with the cathedral, on a blue disc.",
  ),
  toulouse: ligue1(
    "Practically the official badge: TOULOUSE FOOTBALL CLUB and 19 37 round a shield of three gold fleurs-de-lis over the Occitan cross and the city's skyline and bridge, on violet.",
  ),
  troyes: ligue1(
    "Practically the official badge: 1986, ESTAC in white and TROYES in yellow over 10 in a white ring, on blue in a yellow-edged shield.",
  ),
  // Premier League, 29 Nov 2026: all 20 clubs, full and small.
  arsenal: premierLeague(
    "Practically the official badge: ARSENAL in white over a white cannon facing right on a red shield with navy and gold edges.",
  ),
  "aston-villa": premierLeague(
    "Very close: a sky-blue lion rampant on claret under a sky-blue chief lettered VILLA 1874 follows the official badge's lion and colours.",
  ),
  bournemouth: premierLeague(
    "Practically the official badge: AFC BOURNEMOUTH over a player heading a ball in profile against red and black stripes, in a gold-edged shield (the corrected version, player facing left).",
  ),
  brentford: premierLeague(
    "Practically the official badge: a bee in a white roundel inside a red ring lettered BRENTFORD FOOTBALL CLUB with 18 and 89.",
  ),
  "brighton-and-hove-albion": premierLeague(
    "Practically the official badge: a white seagull in flight on a blue disc inside a white ring lettered BRIGHTON & HOVE ALBION.",
  ),
  chelsea: premierLeague(
    "Practically the official badge: a blue lion rampant holding a staff in a white roundel, in a blue ring lettered CHELSEA FOOTBALL CLUB with red roses and footballs, gold-edged.",
  ),
  "coventry-city": premierLeague(
    "Practically the official badge: an elephant and castle on a football between a white bird and a phoenix, between COVENTRY CITY and FOOTBALL CLUB ribbons.",
  ),
  "crystal-palace": premierLeague(
    "Practically the official badge: a blue and white eagle on a red football over the palace façade, on a CRYSTAL PALACE F.C. ribbon with 1861 (corrected image supplied on 29 Nov 2026 in place of one dated 1905).",
  ),
  everton: premierLeague(
    "Practically the official badge: Prince Rupert's Tower between two wreaths over Everton 1878 on a blue shield, with the NIL SATIS NISI OPTIMUM scroll.",
  ),
  fulham: premierLeague(
    "Practically the official badge: the red FFC monogram on a white pale between black panels in a white-edged shield.",
  ),
  "hull-city": premierLeague(
    "Very close: a roaring tiger's head on an amber shield under a black chief lettered HULL CITY with 1904 follows the official badge's tiger and colours.",
  ),
  "ipswich-town": premierLeague(
    "Practically the official badge: a white Suffolk Punch with a ball above waves on blue, in a red castellated shield lettered IPSWICH TOWN FOOTBALL CLUB.",
  ),
  "leeds-united": premierLeague(
    "Very close: the white rose on a navy chief over yellow and navy rays and a white pale lettered LUFC follows the club's earlier official badge.",
  ),
  liverpool: premierLeague(
    "Practically the official badge: the Liver bird on a red shield lettered LIVERPOOL FC, under the gates and YOU'LL NEVER WALK ALONE, between two flames, with EST 1892.",
  ),
  "manchester-city": premierLeague(
    "Practically the official badge: a gold ship over a red rose and sky-blue stripes on a shield in a white roundel lettered MANCHESTER CITY with 18 and 94.",
  ),
  "manchester-united": premierLeague(
    "Practically the official badge: the red devil with a trident under a ship on a yellow shield, between MANCHESTER and UNITED scrolls with two footballs.",
  ),
  "newcastle-united": premierLeague(
    "Practically the official badge: two sea horses holding a black and white striped shield under a castle and a lion holding a St George's cross pennant, on a NEWCASTLE UNITED scroll (corrected image supplied on 29 Nov 2026 in place of one with a Nordic-style cross).",
  ),
  "nottingham-forest": premierLeague(
    "Practically the official badge: the red tree over three wavy lines with two stars, above NOTTINGHAM FOREST.",
  ),
  sunderland: premierLeague(
    "Very close: two black lions holding a red and white striped shield with a building, sun and bridge, under CONSECTATIO EXCELLENTIAE, on a SUNDERLAND A.F.C. scroll, follows the official badge.",
  ),
  "tottenham-hotspur": premierLeague(
    "Practically the official badge: a navy cockerel standing on a ball over TOTTENHAM HOTSPUR.",
  ),
  // La Liga, 29 Nov 2026: all 20 clubs, full and small.
  "athletic-bilbao": laLiga(
    "Practically the official badge: ATHLETIC CLUB over a bridge, church and tree beside red and white stripes in an inner shield, with two crosses and BILBAO, in a white black-edged shield (corrected image supplied on 29 Nov 2026 in place of one lettered BILLBAO).",
  ),
  "atletico-madrid": laLiga(
    "Practically the official badge: a black bear at a strawberry tree in a white field cut by a navy diagonal, red and white stripes below, seven white stars on navy, in a blue-bordered shield (corrected image supplied on 29 Nov 2026 in place of one with eight stars).",
  ),
  barcelona: laLiga(
    "Practically the official badge: Saint George's cross and the Catalan stripes over FCB on a gold band and a ball on blue and garnet stripes, in the club's lobed shield.",
  ),
  "celta-vigo": laLiga(
    "Practically the official badge: a light-blue shield with a white C under a royal crown, on the red Cross of Saint James.",
  ),
  alaves: laLiga(
    "Practically the official badge: a blue and white pennant with DA in a white roundel inside a blue ring lettered DEPORTIVO ALAVÉS with 19 and 21.",
  ),
  "deportivo-la-coruna": laLiga(
    "Practically the official badge: a purple cross pennant with a crown in a gold-edged ring lettered REAL CLUB DEPORTIVO DE LA CORUÑA, with a flagpole and royal crown.",
  ),
  elche: laLiga(
    "Practically the official badge: a seated lady holding a palm frond over ELCHE between C and F, a castle on red and a temple on blue with C I I A, in a gold-edged shield.",
  ),
  espanyol: laLiga(
    "Practically the official badge: blue and white diagonal stripes in a red ring lettered RCD ESPANYOL DE BARCELONA under a royal crown.",
  ),
  getafe: laLiga(
    "Practically the official badge: a ball on a blue ring lettered GETAFE C.F. S.A.D. round a shield halved red and yellow with a crowned heart, and green with white figures.",
  ),
  levante: laLiga(
    "Practically the official badge: a black bat over blue and garnet stripes with a LEVANTE U.D. band and a ball, in a gold-edged pointed shield.",
  ),
  malaga: laLiga(
    "Practically the official badge: the city, castle and sea over a white diagonal band lettered MÁLAGA C.F. and a golden ball on blue and white stripes, in a gold-edged shield, with TM for the historical motto Tanto Monta.",
  ),
  osasuna: laLiga(
    "Practically the official badge: a shield halved red and navy with C, A and O round a white panel with a crowned gold lion in a gold chain, under a crown.",
  ),
  "racing-santander": laLiga(
    "Practically the official badge: a green flag with an RC monogram and a ball on black in a white ring lettered REAL RACING CLUB SANTANDER, under a royal crown.",
  ),
  "rayo-vallecano": laLiga(
    "Practically the official badge: a red lightning bolt between a crowned civic shield in laurels and RVM, in a gold-edged white shield.",
  ),
  "real-betis": laLiga(
    "Practically the official badge: a green and white striped triangle with a white roundel and interlocked monogram, under a royal crown.",
  ),
  "real-madrid": laLiga(
    "Practically the official badge: the gold MCF monogram on a white roundel with a navy band, in a gold ring under a royal crown.",
  ),
  "real-sociedad": laLiga(
    "Practically the official badge: a blue and white striped flag with RS on a diagonal pole, wrapped round a golden ball under a royal crown.",
  ),
  sevilla: laLiga(
    "Practically the official badge: a king between two bishops beside an SFC monogram over red and white stripes with a ball, in a gold-edged shield.",
  ),
  valencia: laLiga(
    "Practically the official badge: a black bat over VALENCIA C.F. on a blue band and a ball on red and yellow stripes, in a pointed shield.",
  ),
  villarreal: laLiga(
    "Practically the official badge: CVF on a red and yellow diamond on a navy disc under a gold crown.",
  ),
};
