// Ligue 1 crests, 2026-27, the last league of the registry. Each design is
// an original interpretation of the club's heritage, not a copy of its
// badge: see `inspiration` for the idea and `resemblance` for how close it
// might look to the official badge.
//
// French badges mix regional heraldry (Brittany's ermine and flag at Brest,
// Lorient and Rennes; the fleur-de-lis at Angers, Lille and Lens; Lyon's
// lion; Toulouse's Occitan cross) with modern lettering marks (SCO, LOSC,
// OM, ESTAC) and a few strong outlines (Angers's diamond, Lille's pentagon).
// Each design keeps its club's outline, colour layout and lettering
// hierarchy with its own drawing (`composition`).
//
// The owner's official reference images (28 Nov 2026) were used for broad
// structure only and are stored nowhere in the repository. Marseille,
// Monaco, Paris Saint-Germain, Strasbourg and Toulouse were drawn without a
// reference, from the clubs' well-known identities; their notes say so.
import { arcText, lineText, type ArcOptions, type LineOptions } from "../lettering.ts";
import type { Kit } from "../crest.ts";
import { SHAPES } from "../primitives.ts";
import type { Ink, Placement, SymbolName } from "../symbols.ts";
import type { ClubIdentity } from "../types.ts";
import { slim } from "./bundesliga.ts";

const WHITE = "#fff";
const BLACK = "#111";

/** Straight lettering, slimmed. */
function text(t: string, o: LineOptions & { fill: string }): string {
  return `<path d="${slim(lineText(t, o).d)}" fill="${o.fill}"/>`;
}

/** Lettering round a ring centred on the crest, slimmed. */
function arc(t: string, o: Omit<ArcOptions, "cx" | "cy"> & { fill: string }): string {
  return `<path d="${slim(arcText(t, { ...o, cx: 60, cy: 60 }).d)}" fill="${o.fill}"/>`;
}

/** A path clipped to the field. */
const cut = (d: string, fill: string, clip: string) =>
  `<path d="${d}" fill="${fill}" clip-path="url(#${clip})"/>`;

/** An emblem with no enclosing outline (Marseille's OM): the shape over the
 *  same white keyline every shield has, so it stays visible on dark themes. */
const keylined = (d: string, fill: string, rule = "") =>
  `<path d="${d}"${rule} fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="${d}"${rule} fill="${fill}"/>`;

/** A symbol standing outside its shield (Monaco's crown, Nice's eagle): a
 *  white outline `width` crest units wide behind it, then the symbol. */
function haloed(k: Kit, name: SymbolName, at: Placement, ink: Ink, width: number): string {
  const w = Math.round((width / (at.size / 100)) * 10) / 10;
  return `<g stroke="#fff" stroke-width="${w}" stroke-linejoin="round">${k.symbol(name, at, { main: WHITE, accent: WHITE, ground: WHITE })}</g>${k.symbol(name, at, ink)}`;
}

/** The same for a small crest, in one copy: each part outlined in white
 *  (paint-order), which keeps the file within the small budget. */
function outlinedSmall(k: Kit, name: SymbolName, at: Placement, ink: Ink, width: number): string {
  const w = Math.round((width / (at.size / 100)) * 10) / 10;
  return `<g stroke="#fff" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke">${k.symbol(name, at, ink)}</g>`;
}

/** Vertical stripes `w` wide from x0 to x1, from y0 down, as path data. */
function stripes(x0: number, x1: number, w: number, y0: number, y1 = 120): string {
  let d = "";
  for (let x = x0; x < x1; x += 2 * w) d += `M${x} ${y0}H${Math.min(x + w, x1)}V${y1}H${x}Z`;
  return d;
}

/** A regular octagon round (cx, cy), as path data. */
function octagon(cx: number, cy: number, r: number): string {
  const p: string[] = [];
  for (let k = 0; k < 8; k++) {
    const a = ((22.5 + k * 45) * Math.PI) / 180;
    p.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${p.join("L")}Z`;
}

const ANG = { gold: "#b8976a" };
const AUX = { blue: "#1d4f9c" };
const BRE = { red: "#e2231a" };
const HAV = { navy: "#1b2b4d", sky: "#84bde8", gold: "#c7a76b" };
const LMS = { red: "#d71920", yellow: "#f7c31a", orange: "#ec8a12" };
const LEN = { red: "#d8231a", yellow: "#fbd200" };
const LIL = { red: "#e01e13", navy: "#26226b" };
const LOR = { orange: "#f26a1b" };
const LYO = { red: "#da291c", blue: "#1d3c9c", gold: "#c9a24a" };
const OM = { sky: "#2aaee2", gold: "#d2a640" };
const ASM = { red: "#e51b24", gold: "#d4a52e" };
const NIC = { red: "#c8102e", gold: "#b8975a", brown: "#6b5426" };
const PFC = { navy: "#0d1f4c", sky: "#3f9fdc" };
const PSG = { navy: "#0b3a6b", red: "#da291c" };
const REN = { red: "#e13327", gold: "#e5b53b" };
const RCS = { blue: "#1477cc", navy: "#0b55a8", red: "#e11d2b" };
const TFC = {
  violet: "#4b2a85",
  deep: "#38205f",
  gold: "#ecc15a",
  red: "#a8243a",
  blue: "#30476f",
  cream: "#f4e3bf",
};
const TRO = { blue: "#0072bc", gold: "#e4a91a" };

// Marseille's OM: an O ring and an M interlocked, the M's first leg
// running through the ring, over it at the bottom and under it at the top.
const OM_O = "M12 64A29 29 0 1 1 70 64A29 29 0 1 1 12 64ZM26 64A15 15 0 1 0 56 64A15 15 0 1 0 26 64Z";
// Monaco: diagonal stripes, `w` wide, drawn upright and turned to the bend.
const MONACO_BENDS = (w: number) => {
  let d = "";
  for (let x = -60; x < 180; x += 2 * w) d += `M${x} -60H${x + w}V200H${x}Z`;
  return d;
};

// Toulouse's arms on a small shield in the roundel: a blue chief of gold
// fleurs-de-lis over red, the gold Occitan cross between two towers. Scaled
// up (with the towers and fleurs left out) for the small crest.
const TOULOUSE_ARMS = (k: Kit, scale: number, small = false): string[] => {
  const outer = "M42 36H78V62C78 74 70 80 60 85C50 80 42 74 42 62Z";
  const inner = "M44 38H76V62C76 72.5 69 78 60 82.5C51 78 44 72.5 44 62Z";
  const ink = (main: string) => ({ main, accent: main, ground: TFC.red });
  const parts = [
    `<defs><clipPath id="${k.clip}-t"><path d="${inner}"/></clipPath></defs>`,
    `<path d="${outer}" fill="${WHITE}"/>`,
    `<path d="${inner}" fill="${TFC.red}"/>`,
    `<path d="M40 30H80V50H40Z" fill="${TFC.blue}" clip-path="url(#${k.clip}-t)"/>`,
    ...(small
      ? []
      : [
          ...[50, 60, 70].map((x) => k.symbol("fleur-simple", { x, y: 44, size: 8 }, ink(TFC.gold))),
          k.symbol("city-tower", { x: 49.5, y: 66, size: 14 }, ink(TFC.cream)),
          k.symbol("city-tower", { x: 70.5, y: 66, size: 14 }, ink(TFC.cream)),
        ]),
    k.symbol("occitan-cross", { x: 60, y: 66, size: small ? 22 : 17 }, ink(TFC.gold)),
  ];
  return [`<g transform="translate(60 60) scale(${scale}) translate(-60 -60)">${parts.join("")}</g>`];
};

// Strasbourg (first gallery, now an alternative): a heater inside the
// roundel for the city's bend.
const SMALL_SHIELD = "M42 36H78V60C78 72 70 80 60 84C50 80 42 72 42 60Z";
const BIG_SHIELD = "M32 24H88V60C88 80 76 92 60 98C44 92 32 80 32 60Z";
const OM_M = "M63 38H74L88 62L102 38H113V90H102V58L88 82L74 58V90H63Z";

export const LIGUE_1: readonly ClubIdentity[] = [
  {
    slug: "angers",
    name: "Angers",
    leagueId: "ligue_1",
    nickname: "Le SCO",
    founded: 1919,
    short: "ANG",
    colours: [
      { name: "Black", hex: BLACK },
      { name: "White", hex: WHITE },
      { name: "Gold", hex: ANG.gold },
    ],
    band: { bg: "#161616", ink: WHITE, muted: "#eadfce", accent: ANG.gold },
    inspiration:
      "Angers's current diamond identity: the club's initials SCO (Sporting Club de l'Ouest) under ANGERS, over the black and white stripes of the shirt, with the fleur-de-lis of Anjou's arms, in a tall diamond with a gold edge.",
    resemblance: {
      level: "high",
      note: "A gold-edged diamond with ANGERS, a large SCO and black and white stripes with a small gold fleur-de-lis is the club's current identity. The lettering is TableTalk's condensed capitals and the stripes are even. The striped heater is the lower-resemblance alternative.",
    },
    composition: "lettering in a diamond over stripes",
    looks: {
      full: "A tall diamond with a flat top and cut shoulders, edged in gold and then black, on white: ANGERS in small spaced black capitals, SCO in large black capitals, and black and white vertical stripes below with a small gold fleur-de-lis in the middle stripe.",
      small: "The gold-edged diamond with a large black SCO over black and white stripes.",
    },
    full: (k) => [
      k.shield("kite", { rim: ANG.gold, field: WHITE }),
      k.inset("kite", 4, BLACK),
      k.inset("kite", 7.5, WHITE),
      cut(stripes(32, 90, 8, 60), BLACK, k.clip),
      text("ANGERS", { x: 60, baseline: 22, cap: 7, fill: BLACK, tracking: 0.45 }),
      text("SCO", { x: 60, baseline: 52, cap: 24, fill: BLACK, maxWidth: 76, tracking: 0.04 }),
      k.symbol(
        "fleur-de-lis",
        { x: 60, y: 84, size: 14 },
        { main: ANG.gold, accent: ANG.gold, ground: WHITE },
      ),
    ],
    small: (k) => [
      k.shield("kite", { rim: ANG.gold, field: WHITE, rimWidth: 6 }),
      k.inset("kite", 6, BLACK),
      k.inset("kite", 10, WHITE),
      cut(stripes(36, 90, 12, 62), BLACK, k.clip),
      text("SCO", { x: 60, baseline: 54, cap: 30, fill: BLACK, maxWidth: 84, tracking: 0 }),
    ],
    alternatives: [
      {
        title: "Striped shield",
        note: "The black and white stripes on a pointed shield under a black chief with SCO in white and a gold fleur-de-lis: the colours and the initials without the diamond.",
        looks: {
          full: "A pointed shield of black and white vertical stripes with a gold edge, under a black chief with white SCO and a small gold fleur-de-lis.",
          small: "The gold-edged striped shield under a plain black chief.",
        },
        full: (k) => [
          k.shield("heater", { rim: ANG.gold, field: WHITE }),
          k.pattern({ kind: "stripes", colour: BLACK, count: 7 }),
          k.pattern({ kind: "chief", colour: BLACK, height: 40 }),
          text("SCO", { x: 60, baseline: 33, cap: 18, fill: WHITE }),
          k.symbol(
            "fleur-de-lis",
            { x: 60, y: 12, size: 10 },
            { main: ANG.gold, accent: ANG.gold, ground: BLACK },
          ),
        ],
        small: (k) => [
          k.shield("heater", { rim: ANG.gold, field: WHITE, rimWidth: 7 }),
          k.pattern({ kind: "stripes", colour: BLACK, count: 5 }),
          k.pattern({ kind: "chief", colour: BLACK, height: 38 }),
        ],
      },
    ],
  },
  {
    slug: "auxerre",
    name: "Auxerre",
    leagueId: "ligue_1",
    nickname: "L'AJA",
    founded: 1905,
    short: "AUX",
    colours: [
      { name: "Blue", hex: AUX.blue },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#173f7e", ink: WHITE, muted: "#e1e9f6", accent: "#9cbdf0" },
    inspiration:
      "The club was founded by a priest, the Abbé Deschamps, at a patronage: a white cross with notched arms round a football, on the club's blue, under a white chief with the club's initials and name.",
    resemblance: {
      level: "high",
      note: "A white notched cross round a football on a blue shield with a white inner line, under a white chief lettered A.J.AUXERRE, is the official badge's arrangement. The cross and ball are TableTalk's drawings. The roundel is the lower-resemblance alternative.",
    },
    composition: "cross and ball under a lettered chief",
    looks: {
      full: "A square-shouldered blue shield with a thin white line inside its edge, under a white chief lettered A.J.AUXERRE in blue; in the middle a white cross whose four arms end in arrowhead notches, round a white football drawn in blue.",
      small: "The blue shield with a plain white chief and the white notched cross round the ball.",
    },
    full: (k) => [
      k.shield("french", { rim: AUX.blue, field: AUX.blue }),
      k.inset("french", 3.5, WHITE),
      k.inset("french", 5.5, AUX.blue),
      k.pattern({ kind: "chief", colour: WHITE, height: 31 }),
      k.rule(31, AUX.blue, 2.5),
      text("A.J.AUXERRE", { x: 60, baseline: 25, cap: 9.5, fill: AUX.blue, maxWidth: 80, tracking: 0.04 }),
      k.symbol("auxerre-cross", { x: 60, y: 72, size: 62 }, { main: WHITE, accent: WHITE, ground: AUX.blue }),
      k.disc(60, 72, 11, WHITE),
      k.symbol("football", { x: 60, y: 72, size: 20 }, { main: AUX.blue, accent: AUX.blue, ground: WHITE }),
    ],
    small: (k) => [
      k.shield("french", { rim: AUX.blue, field: AUX.blue, rimWidth: 7 }),
      k.pattern({ kind: "chief", colour: WHITE, height: 30 }),
      k.symbol("auxerre-cross", { x: 60, y: 72, size: 72 }, { main: WHITE, accent: WHITE, ground: AUX.blue }),
      k.disc(60, 72, 12, WHITE),
    ],
    alternatives: [
      {
        title: "Cross in a roundel",
        note: "The notched cross alone in white on a blue roundel ringed with AUXERRE: the club's colours and emblem without the shield and the lettered chief.",
        looks: {
          full: "A blue roundel with a white ring lettered AUXERRE in blue over the top and a white notched cross in the middle.",
          small: "The blue roundel with the white cross.",
        },
        full: (k) => [
          k.shield("roundel", { rim: AUX.blue, field: AUX.blue, rimWidth: 3 }),
          k.ring(47, 15, WHITE),
          arc("AUXERRE", { r: 47, cap: 9, side: "top", fill: AUX.blue, maxSweep: 110 }),
          k.symbol(
            "auxerre-cross",
            { x: 60, y: 62, size: 58 },
            { main: WHITE, accent: WHITE, ground: AUX.blue },
          ),
        ],
        small: (k) => [
          k.shield("roundel", { rim: AUX.blue, field: AUX.blue, rimWidth: 7 }),
          k.symbol(
            "auxerre-cross",
            { x: 60, y: 60, size: 84 },
            { main: WHITE, accent: WHITE, ground: AUX.blue },
          ),
        ],
      },
    ],
  },
  {
    slug: "brest",
    name: "Brest",
    leagueId: "ligue_1",
    nickname: "Les Pirates",
    founded: 1950,
    short: "BRE",
    colours: [
      { name: "Red", hex: BRE.red },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#b5140e", ink: WHITE, muted: "#ffe3e1", accent: "#ffb3ae" },
    inspiration:
      "Brittany's ermine over the club's initials SB and 29, the number of Finistère, on Brest's red, in a black-edged shield with a white inner line.",
    resemblance: {
      level: "high",
      note: "A white Breton ermine over white SB and 29 on a red, black-edged shield with a white inner line is the official badge's arrangement. The letters here are condensed capitals, not the official serif monogram, and the founding year is left off. The ermine roundel is the lower-resemblance alternative.",
    },
    composition: "monogram under the ermine",
    looks: {
      full: "A red pointed shield with a black edge and a thin white line inside it: a white Breton ermine spot at the top, large white SB below it and a smaller white 29 under that.",
      small: "The black-edged red shield with a large white ermine and SB.",
    },
    full: (k) => [
      k.shield("heater", { rim: BLACK, field: BRE.red }),
      k.inset("heater", 6, WHITE),
      k.inset("heater", 7.5, BRE.red),
      k.symbol("ermine", { x: 60, y: 30, size: 30 }, { main: WHITE, accent: WHITE, ground: BRE.red }),
      text("SB", { x: 60, baseline: 76, cap: 26, fill: WHITE, tracking: 0.02 }),
      text("29", { x: 60, baseline: 96, cap: 14, fill: WHITE, tracking: 0.04 }),
    ],
    small: (k) => [
      k.shield("heater", { rim: BLACK, field: BRE.red, rimWidth: 7 }),
      k.symbol("ermine", { x: 60, y: 32, size: 36 }, { main: WHITE, accent: WHITE, ground: BRE.red }),
      text("SB", { x: 60, baseline: 86, cap: 32, fill: WHITE, tracking: 0 }),
    ],
    alternatives: [
      {
        title: "Ermine roundel",
        note: "The Breton ermine alone in white on a red roundel ringed with the club's name: the region and the colour without the monogram or the shield.",
        looks: {
          full: "A red roundel with a white ring lettered STADE BRESTOIS in red and a large white ermine in the middle.",
          small: "The red roundel with the white ermine.",
        },
        full: (k) => [
          k.shield("roundel", { rim: BLACK, field: BRE.red, rimWidth: 3 }),
          k.ring(47, 15, WHITE),
          arc("STADE BRESTOIS", { r: 47, cap: 8, side: "top", fill: BRE.red, maxSweep: 160 }),
          k.symbol("ermine", { x: 60, y: 64, size: 46 }, { main: WHITE, accent: WHITE, ground: BRE.red }),
        ],
        small: (k) => [
          k.shield("roundel", { rim: BLACK, field: BRE.red, rimWidth: 7 }),
          k.symbol("ermine", { x: 60, y: 60, size: 70 }, { main: WHITE, accent: WHITE, ground: BRE.red }),
        ],
      },
    ],
  },
  {
    slug: "le-havre",
    name: "Le Havre",
    leagueId: "ligue_1",
    nickname: "Le Doyen",
    founded: 1872,
    short: "HAV",
    colours: [
      { name: "Navy", hex: HAV.navy },
      { name: "Sky blue", hex: HAV.sky },
      { name: "White", hex: WHITE },
    ],
    band: { bg: HAV.navy, ink: WHITE, muted: "#dfeaf6", accent: HAV.sky },
    inspiration:
      "France's oldest club, 1872: HAC over the club's sky blue and navy halves, the colours of Oxford and Cambridge chosen by its English founders, and the crowned salamander of King Francis I, who founded the port.",
    resemblance: {
      level: "high",
      note: "White HAC over sky and navy halves with a white crowned salamander and 1872, in a navy shield with a gold inner line, is the official badge's arrangement. The salamander is TableTalk's drawing. The halved roundel is the lower-resemblance alternative.",
    },
    composition: "monogram over a beast on halves",
    reference:
      "Custom club-inspired artwork — user supplied, AI-generated design reference (29 Nov 2026). The image itself is the full crest in use (supplied/crests, described in supplied.ts); this TableTalk drawing is kept as its alternative and is the small crest. Not official, not licensed.",
    looks: {
      full: "A navy pointed shield with a thin gold line inside its edge: large white HAC across the upper half over a curved gold line, the lower half sky blue on the left and navy on the right with a white crowned salamander walking left, and 1872 in white near the point.",
      small: "The navy shield with white HAC, the sky and navy lower halves and the white salamander.",
    },
    full: (k) => [
      k.shield("heater", { rim: HAV.navy, field: HAV.navy }),
      cut("M0 56Q30 61 60 62V120H0Z", HAV.sky, k.clip),
      cut("M0 52.5Q60 61.5 120 52.5V55.5Q60 64.5 0 55.5Z", HAV.gold, k.clip),
      `<path d="${SHAPES.heater(5.6)}" fill="none" stroke="${HAV.gold}" stroke-width="1.3"/>`,
      text("HAC", { x: 60, baseline: 44, cap: 25, fill: WHITE, tracking: 0.06 }),
      k.symbol("salamander", { x: 60, y: 79, size: 64 }, { main: WHITE, accent: WHITE, ground: HAV.navy }),
      text("1872", { x: 60, baseline: 103, cap: 7, fill: WHITE, maxWidth: 26, tracking: 0.1 }),
    ],
    small: (k) => [
      k.shield("heater", { rim: HAV.navy, field: HAV.navy, rimWidth: 7 }),
      cut("M0 56Q30 61 60 62V120H0Z", HAV.sky, k.clip),
      text("HAC", { x: 60, baseline: 46, cap: 28, fill: WHITE, tracking: 0 }),
      k.symbol(
        "salamander-lite",
        { x: 60, y: 80, size: 70 },
        { main: WHITE, accent: WHITE, ground: HAV.navy },
      ),
    ],
    alternatives: [
      {
        title: "Halved roundel",
        note: "The Oxford and Cambridge blues as halves of a roundel with HAC and 1872: the colours and the club's age without the salamander or the shield.",
        looks: {
          full: "A roundel halved sky blue and navy with a white ring, white HAC across the middle and 1872 below.",
          small: "The sky and navy roundel with white HAC.",
        },
        full: (k) => [
          k.shield("roundel", { rim: HAV.navy, field: HAV.sky }),
          k.pattern({ kind: "halves", colour: HAV.navy, side: "right" }),
          k.ring(46, 2.5, WHITE),
          text("HAC", { x: 60, baseline: 68, cap: 22, fill: WHITE, tracking: 0.06 }),
          text("1872", { x: 60, baseline: 88, cap: 8, fill: WHITE, tracking: 0.12 }),
        ],
        small: (k) => [
          k.shield("roundel", { rim: HAV.navy, field: HAV.sky, rimWidth: 7 }),
          k.pattern({ kind: "halves", colour: HAV.navy, side: "right" }),
          text("HAC", { x: 60, baseline: 74, cap: 30, fill: WHITE, tracking: 0 }),
        ],
      },
    ],
  },
  {
    slug: "le-mans",
    name: "Le Mans",
    leagueId: "ligue_1",
    nickname: "Les Sang et Or",
    founded: 1985,
    short: "LEM",
    colours: [
      { name: "Red", hex: LMS.red },
      { name: "Gold", hex: LMS.yellow },
      { name: "Black", hex: BLACK },
    ],
    band: { bg: "#a5121a", ink: WHITE, muted: "#fde7c4", accent: LMS.yellow },
    inspiration:
      "The sang et or, red and gold, with a horse's head drawn in sweeping bands for the city's racing heritage, under a black band with the club's name.",
    resemblance: {
      level: "high",
      note: "A horse's head drawn in sweeping gold bands on red, under a black band with LE MANS FC, in a black-edged shield, is the official badge's idea. The head here is a solid silhouette with bands through it, not the official open line drawing. The halved shield is the lower-resemblance alternative.",
    },
    composition: "horse's head under a lettered band",
    reference:
      "Custom club-inspired artwork — user supplied, AI-generated design reference (29 Nov 2026). The image itself is the full crest in use (supplied/crests, described in supplied.ts); this TableTalk drawing is kept as its alternative and is the small crest. Not official, not licensed.",
    looks: {
      full: "A red pointed shield with a black edge under a black band lettered LE MANS FC in white; a gold horse's head facing right, with red bands sweeping through its neck and face.",
      small: "The black-edged red shield under a plain black band with the gold horse's head.",
    },
    full: (k) => [
      k.shield("heater", { rim: BLACK, field: LMS.red, rimWidth: 5 }),
      k.pattern({ kind: "chief", colour: BLACK, height: 32 }),
      text("LE MANS FC", { x: 60, baseline: 25, cap: 11, fill: WHITE, maxWidth: 84, tracking: 0.08 }),
      k.symbol(
        "horse-head",
        { x: 62, y: 74, size: 58 },
        { main: LMS.yellow, accent: LMS.red, ground: LMS.red },
      ),
    ],
    small: (k) => [
      k.shield("heater", { rim: BLACK, field: LMS.red, rimWidth: 7 }),
      k.pattern({ kind: "chief", colour: BLACK, height: 30 }),
      k.symbol(
        "horse-head",
        { x: 62, y: 74, size: 64 },
        { main: LMS.yellow, accent: LMS.red, ground: LMS.red },
      ),
    ],
    alternatives: [
      {
        title: "Sang et or halves",
        note: "The red and gold as halves of a shield under a black chief with LMFC: the colours and the name without the horse.",
        looks: {
          full: "A pointed shield halved red and gold with a black edge, under a black chief with white LMFC.",
          small: "The red and gold halved shield under a plain black chief.",
        },
        full: (k) => [
          k.shield("heater", { rim: BLACK, field: LMS.red }),
          k.pattern({ kind: "halves", colour: LMS.yellow, side: "right" }),
          k.pattern({ kind: "chief", colour: BLACK, height: 38 }),
          text("LMFC", { x: 60, baseline: 31, cap: 16, fill: WHITE, tracking: 0.08 }),
        ],
        small: (k) => [
          k.shield("heater", { rim: BLACK, field: LMS.red, rimWidth: 7 }),
          k.pattern({ kind: "halves", colour: LMS.yellow, side: "right" }),
          k.pattern({ kind: "chief", colour: BLACK, height: 36 }),
        ],
      },
    ],
  },
  {
    slug: "lens",
    name: "Lens",
    leagueId: "ligue_1",
    nickname: "Les Sang et Or",
    founded: 1906,
    short: "LEN",
    colours: [
      { name: "Red", hex: LEN.red },
      { name: "Gold", hex: LEN.yellow },
      { name: "Black", hex: BLACK },
    ],
    band: { bg: "#a61b12", ink: WHITE, muted: "#fff0c2", accent: LEN.yellow },
    inspiration:
      "The sang et or of the mining town: RCL in white on red beside a black tower between fleurs-de-lis on gold, from the town's arms, under a white chief with the club's name and 1906.",
    resemblance: {
      level: "high",
      note: "A shield divided slantwise, white RCL on red beside a black tower between fleurs-de-lis on gold, under a white chief with RACING CLUB DE LENS and 1906, is the official badge's arrangement. The tower and letters are TableTalk's own. The quartered roundel is the lower-resemblance alternative.",
    },
    composition: "initials and a tower on a divided shield",
    looks: {
      full: "A pointed shield with a black edge: a white chief with 1906 and RACING CLUB DE LENS in black over a black line; below, red on the left with white R, C and L stepping down it, a black slanting line, and gold on the right with a black tower between two small black fleurs-de-lis.",
      small:
        "The black-edged shield with a white chief, red on the left, gold on the right with the black tower.",
    },
    full: (k) => [
      k.shield("heater", { rim: BLACK, field: LEN.yellow }),
      cut("M0 32H50L66 120H0Z", LEN.red, k.clip),
      cut("M50 32H55L71 120H66Z", BLACK, k.clip),
      k.pattern({ kind: "chief", colour: WHITE, height: 32 }),
      k.rule(32, BLACK, 2.5),
      text("1906", { x: 60, baseline: 15, cap: 6, fill: BLACK, tracking: 0.1 }),
      text("RACING CLUB DE LENS", {
        x: 60,
        baseline: 27,
        cap: 7.5,
        fill: BLACK,
        maxWidth: 86,
        tracking: 0.02,
      }),
      text("R", { x: 30, baseline: 55, cap: 15, fill: WHITE, tracking: 0 }),
      text("C", { x: 34, baseline: 77, cap: 15, fill: WHITE, tracking: 0 }),
      text("L", { x: 40, baseline: 99, cap: 15, fill: WHITE, tracking: 0 }),
      k.symbol("belfry", { x: 84, y: 64, size: 32 }, { main: BLACK, accent: BLACK, ground: LEN.yellow }),
      k.symbol(
        "fleur-de-lis",
        { x: 71, y: 70, size: 10 },
        { main: BLACK, accent: BLACK, ground: LEN.yellow },
      ),
      k.symbol(
        "fleur-de-lis",
        { x: 98, y: 70, size: 10 },
        { main: BLACK, accent: BLACK, ground: LEN.yellow },
      ),
    ],
    small: (k) => [
      k.shield("heater", { rim: BLACK, field: LEN.yellow, rimWidth: 7 }),
      cut("M0 30H50L66 120H0Z", LEN.red, k.clip),
      cut("M50 30H56L72 120H66Z", BLACK, k.clip),
      k.pattern({ kind: "chief", colour: WHITE, height: 30 }),
      k.symbol("belfry", { x: 86, y: 66, size: 38 }, { main: BLACK, accent: BLACK, ground: LEN.yellow }),
    ],
    alternatives: [
      {
        title: "Sang et or roundel",
        note: "The red and gold quartered in a roundel with RCL across a black band: the colours and the initials without the tower or the divided shield.",
        looks: {
          full: "A black-edged roundel quartered red and gold with a black band across the middle carrying RCL in gold.",
          small: "The red and gold quartered roundel with the black band.",
        },
        full: (k) => [
          k.shield("roundel", { rim: BLACK, field: LEN.red }),
          k.pattern({ kind: "halves", colour: LEN.yellow, side: "right" }),
          cut("M0 60H60V120H0Z", LEN.yellow, k.clip),
          cut("M60 60H120V120H60Z", LEN.red, k.clip),
          k.band(48, 24, BLACK),
          text("RCL", { x: 60, baseline: 67, cap: 15, fill: LEN.yellow, tracking: 0.1 }),
        ],
        small: (k) => [
          k.shield("roundel", { rim: BLACK, field: LEN.red, rimWidth: 7 }),
          k.pattern({ kind: "halves", colour: LEN.yellow, side: "right" }),
          cut("M0 60H60V120H0Z", LEN.yellow, k.clip),
          cut("M60 60H120V120H60Z", LEN.red, k.clip),
          k.band(50, 20, BLACK),
        ],
      },
    ],
  },
  {
    slug: "lille",
    name: "Lille",
    leagueId: "ligue_1",
    nickname: "Les Dogues",
    founded: 1944,
    short: "LIL",
    colours: [
      { name: "Red", hex: LIL.red },
      { name: "Navy", hex: LIL.navy },
      { name: "White", hex: WHITE },
    ],
    band: { bg: LIL.navy, ink: WHITE, muted: "#e5e4f7", accent: "#ff8a84" },
    inspiration:
      "Les Dogues: the mastiff's head, the club's nickname since the 1920s, in white on red inside Lille's pentagon with a navy edge, over LOSC and the fleur-de-lis of the city's arms.",
    resemblance: {
      level: "high",
      note: "A white mastiff's head in profile on red over LOSC in a navy-edged pentagon is the official badge's arrangement. The head is TableTalk's drawing. The LOSC roundel is the lower-resemblance alternative.",
    },
    composition: "beast's head in a pentagon over lettering",
    reference:
      "Custom club-inspired artwork — user supplied, AI-generated design reference (29 Nov 2026). The image itself is the full crest in use (supplied/crests, described in supplied.ts); this TableTalk drawing is kept as its alternative and is the small crest. Not official, not licensed.",
    looks: {
      full: "A pentagon standing on its base with a point at the top, a wide navy edge and a thin white line inside it, filled red: a white mastiff's head in profile facing right with navy contour lines, a white chevron line below, a small white fleur-de-lis and LOSC in white capitals.",
      small:
        "The navy pentagon with a red wedge at the upper left and a red base, and the white mastiff's head, matching the supplied full crest's colours.",
    },
    full: (k) => [
      k.shield("pentagon", { rim: LIL.navy, field: WHITE, rimWidth: 7 }),
      k.inset("pentagon", 10, LIL.red),
      k.symbol("mastiff", { x: 62, y: 50, size: 60 }, { main: WHITE, accent: WHITE, ground: LIL.navy }),
      cut("M10 82L60 72L110 82V86L60 76L10 86Z", WHITE, k.clip),
      k.symbol("fleur-de-lis", { x: 60, y: 84, size: 8 }, { main: WHITE, accent: WHITE, ground: LIL.red }),
      text("LOSC", { x: 60, baseline: 105, cap: 14, fill: WHITE, maxWidth: 58, tracking: 0.08 }),
    ],
    small: (k) => [
      k.shield("pentagon", { rim: LIL.navy, field: LIL.navy, rimWidth: 9 }),
      cut("M0 0H60L24 80H0Z", LIL.red, k.clip),
      cut("M0 94L60 80L120 94V120H0Z", LIL.red, k.clip),
      k.symbol("mastiff", { x: 62, y: 56, size: 70 }, { main: WHITE, accent: WHITE, ground: LIL.navy }),
    ],
    alternatives: [
      {
        title: "LOSC roundel",
        note: "The club's initials on a red and navy roundel with a white fleur-de-lis: the colours and the city without the mastiff or the pentagon.",
        looks: {
          full: "A roundel halved red and navy with a white ring, white LOSC across the middle and a small white fleur-de-lis above.",
          small: "The red and navy roundel with white LOSC.",
        },
        full: (k) => [
          k.shield("roundel", { rim: LIL.navy, field: LIL.red }),
          k.pattern({ kind: "base", colour: LIL.navy, from: 66 }),
          k.ring(46, 2.5, WHITE),
          text("LOSC", { x: 60, baseline: 66, cap: 18, fill: WHITE, tracking: 0.08 }),
          k.symbol(
            "fleur-de-lis",
            { x: 60, y: 34, size: 18 },
            { main: WHITE, accent: WHITE, ground: LIL.red },
          ),
        ],
        small: (k) => [
          k.shield("roundel", { rim: LIL.navy, field: LIL.red, rimWidth: 7 }),
          k.pattern({ kind: "base", colour: LIL.navy, from: 66 }),
          text("LOSC", { x: 60, baseline: 72, cap: 24, fill: WHITE, maxWidth: 90, tracking: 0 }),
        ],
      },
    ],
  },
  {
    slug: "lorient",
    name: "Lorient",
    leagueId: "ligue_1",
    nickname: "Les Merlus",
    founded: 1926,
    short: "LOR",
    colours: [
      { name: "Orange", hex: LOR.orange },
      { name: "Black", hex: BLACK },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#151515", ink: WHITE, muted: "#ffe2cc", accent: LOR.orange },
    inspiration:
      "Les Merlus: the hake landed at Lorient's fishing port, in black and white in a roundel on the club's orange, under Brittany's black and white flag with its ermines and FC LORIENT.",
    resemblance: {
      level: "high",
      note: "Brittany's flag at the top, FC LORIENT on a black band, and a hake in a roundel with 1926 on orange, in a black-edged shield, is the official badge's arrangement. The fish is TableTalk's drawing. The orange roundel is the lower-resemblance alternative.",
    },
    composition: "port fish under the regional flag",
    looks: {
      full: "A pointed shield with a black edge: Brittany's flag across the top (black ermines on white in the corner, black and white stripes), a black band lettered FC LORIENT in white, and on orange a white roundel edged in black holding a black hake facing left, with 1926 beneath it.",
      small:
        "The black-edged orange shield under the black and white flag, with the white roundel and black hake.",
    },
    full: (k) => [
      k.shield("heater", { rim: BLACK, field: LOR.orange, rimWidth: 5 }),
      k.pattern({ kind: "chief", colour: WHITE, height: 28 }),
      cut("M44 6H120V10H44ZM44 14H120V18H44ZM44 22H120V26H44Z", BLACK, k.clip),
      ...[
        [17, 12],
        [30, 12],
        [23.5, 22],
      ].map(([x, y]) =>
        k.symbol("ermine", { x: x ?? 0, y: y ?? 0, size: 9 }, { main: BLACK, accent: BLACK, ground: WHITE }),
      ),
      k.band(28, 17, BLACK),
      text("FC LORIENT", { x: 60, baseline: 41, cap: 10.5, fill: WHITE, maxWidth: 86, tracking: 0.06 }),
      k.disc(60, 78, 21, WHITE, [BLACK, 2.5]),
      k.symbol("hake", { x: 60, y: 74, size: 34 }, { main: BLACK, accent: LOR.orange, ground: WHITE }),
      text("1926", { x: 60, baseline: 94, cap: 6, fill: BLACK, tracking: 0.12 }),
    ],
    small: (k) => [
      k.shield("heater", { rim: BLACK, field: LOR.orange, rimWidth: 7 }),
      k.pattern({ kind: "chief", colour: WHITE, height: 28 }),
      cut("M0 9H120V15H0ZM0 21H120V27H0Z", BLACK, k.clip),
      k.band(27, 12, BLACK),
      k.disc(60, 74, 24, WHITE, [BLACK, 4]),
      k.symbol("hake", { x: 60, y: 73, size: 42 }, { main: BLACK, accent: BLACK, ground: WHITE }),
    ],
    alternatives: [
      {
        title: "Merlu roundel",
        note: "The hake alone in black on an orange roundel ringed with LORIENT: the port and the colour without Brittany's flag or the shield.",
        looks: {
          full: "An orange roundel with a black ring lettered LORIENT in white and a black hake in the middle.",
          small: "The orange roundel with the black hake.",
        },
        full: (k) => [
          k.shield("roundel", { rim: BLACK, field: LOR.orange, rimWidth: 3 }),
          k.ring(47, 15, BLACK),
          arc("LORIENT", { r: 47, cap: 9, side: "top", fill: WHITE, maxSweep: 110 }),
          k.symbol(
            "hake",
            { x: 60, y: 64, size: 58 },
            { main: BLACK, accent: LOR.orange, ground: LOR.orange },
          ),
        ],
        small: (k) => [
          k.shield("roundel", { rim: BLACK, field: LOR.orange, rimWidth: 7 }),
          k.symbol("hake", { x: 60, y: 60, size: 84 }, { main: BLACK, accent: BLACK, ground: LOR.orange }),
        ],
      },
    ],
  },
  {
    slug: "lyon",
    name: "Lyon",
    leagueId: "ligue_1",
    nickname: "Les Gones",
    founded: 1950,
    short: "LYO",
    colours: [
      { name: "Red", hex: LYO.red },
      { name: "Blue", hex: LYO.blue },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#162f7a", ink: WHITE, muted: "#e1e7f8", accent: "#ff958d" },
    inspiration:
      "Olympique Lyonnais: the club's name on a red chief over blue, and its initials made from the city's emblems, the O a white disc holding Lyon's lion, the L in white beside it.",
    resemblance: {
      level: "high",
      note: "OLYMPIQUE LYONNAIS on a red chief over blue, with an O formed by a white disc holding the gold lion beside a white L, in a gold-edged shield, is the official badge's arrangement. The lion is TableTalk's drawing. The lion roundel is the lower-resemblance alternative.",
    },
    composition: "lettered chief over a monogram",
    reference:
      "Custom club-inspired artwork — user supplied, AI-generated design reference (29 Nov 2026). The image itself is the full crest in use (supplied/crests, described in supplied.ts); this TableTalk drawing is kept as its alternative and is the small crest. Not official, not licensed.",
    looks: {
      full: "A pointed shield with a gold edge and a white inner line: a red chief lettered OLYMPIQUE and LYONNAIS in white, and on blue below, a white disc with a gold lion rampant facing left, beside a large white L.",
      small: "The gold-edged shield with a plain red chief, the white disc and gold lion, and the white L.",
    },
    full: (k) => [
      k.shield("heater", { rim: LYO.gold, field: LYO.blue }),
      k.inset("heater", 4, WHITE),
      k.inset("heater", 6, LYO.blue),
      k.pattern({ kind: "chief", colour: LYO.red, height: 40 }),
      k.rule(40, WHITE, 2.5),
      text("OLYMPIQUE", { x: 60, baseline: 23, cap: 9.5, fill: WHITE, maxWidth: 80, tracking: 0.06 }),
      text("LYONNAIS", { x: 60, baseline: 36, cap: 9.5, fill: WHITE, maxWidth: 80, tracking: 0.06 }),
      k.disc(44, 70, 19, WHITE),
      k.symbol(
        "lion-rampant-left",
        { x: 45, y: 70, size: 34 },
        { main: LYO.gold, accent: LYO.red, ground: WHITE },
      ),
      text("L", { x: 82, baseline: 88, cap: 34, fill: WHITE, tracking: 0 }),
    ],
    small: (k) => [
      k.shield("heater", { rim: LYO.gold, field: LYO.blue, rimWidth: 7 }),
      k.pattern({ kind: "chief", colour: LYO.red, height: 36 }),
      k.disc(42, 70, 20, WHITE),
      k.symbol(
        "lion-rampant-left-lite",
        { x: 42, y: 70, size: 34 },
        { main: LYO.gold, accent: LYO.gold, ground: WHITE },
      ),
      text("L", { x: 84, baseline: 92, cap: 40, fill: WHITE, tracking: 0 }),
    ],
    alternatives: [
      {
        title: "Lion roundel",
        note: "Lyon's lion alone in gold on a blue roundel with a red ring lettered OL: the city's emblem and the club's colours without the monogram or the shield.",
        looks: {
          full: "A blue roundel with a red ring lettered OLYMPIQUE LYONNAIS in white and a gold lion rampant in the middle.",
          small: "The blue roundel with the red ring and the gold lion.",
        },
        full: (k) => [
          k.shield("roundel", { rim: LYO.red, field: LYO.blue, rimWidth: 3 }),
          k.ring(47, 15, LYO.red),
          arc("OLYMPIQUE LYONNAIS", { r: 47, cap: 7.5, side: "top", fill: WHITE, maxSweep: 170 }),
          k.symbol(
            "lion-rampant-left",
            { x: 60, y: 64, size: 56 },
            { main: LYO.gold, accent: LYO.red, ground: LYO.blue },
          ),
        ],
        small: (k) => [
          k.shield("roundel", { rim: LYO.red, field: LYO.blue, rimWidth: 9 }),
          k.symbol(
            "lion-rampant-left-lite",
            { x: 60, y: 62, size: 76 },
            { main: LYO.gold, accent: LYO.gold, ground: LYO.blue },
          ),
        ],
      },
    ],
  },
  {
    slug: "marseille",
    name: "Marseille",
    leagueId: "ligue_1",
    nickname: "Les Phocéens",
    founded: 1899,
    short: "MAR",
    colours: [
      { name: "Sky blue", hex: OM.sky },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#075a80", ink: WHITE, muted: "#e0f3fb", accent: "#9fdcf5" },
    inspiration:
      "Olympique de Marseille's monogram: the O and M in the club's sky blue, the gold star of the 1993 European Cup above, and the motto DROIT AU BUT, straight to the goal, beneath. Drawn without a reference image.",
    resemblance: {
      level: "high",
      note: "A sky-blue OM monogram with a star above and DROIT AU BUT beneath is the club's identity. The letters here are a ring and a straight-legged M interlocked over and under with white gaps. Drawn from the club's well-known identity, not from a reference image. The striped roundel is the lower-resemblance alternative.",
    },
    composition: "standalone monogram with a star",
    looks: {
      full: "No shield: a sky-blue O ring and a sky-blue M interlocked, the M's first leg running through the ring, the ring passing in front of the leg at the top and behind it at the bottom, each crossing cut by a white gap; a gold star above and DROIT AU BUT in small sky-blue capitals beneath. A white outline keeps it visible on dark themes.",
      small: "The interlocked sky-blue O and M with the gold star, outlined in white.",
    },
    full: (k) => [
      `<defs><clipPath id="${k.clip}-b"><path d="M56 66H84V100H56Z"/></clipPath></defs>`,
      keylined(OM_M, OM.sky),
      `<path d="${OM_O}" fill-rule="evenodd" fill="${OM.sky}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>`,
      `<path d="${OM_M}" fill="${OM.sky}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke" clip-path="url(#${k.clip}-b)"/>`,
      k.star(62, 14, 10, OM.gold),
      text("DROIT AU BUT", { x: 60, baseline: 111, cap: 7, fill: OM.sky, maxWidth: 80, tracking: 0.14 }),
    ],
    small: (k) => [
      `<defs><clipPath id="${k.clip}-b"><path d="M56 66H84V100H56Z"/></clipPath></defs>`,
      keylined(OM_M, OM.sky),
      `<path d="${OM_O}" fill-rule="evenodd" fill="${OM.sky}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>`,
      `<path d="${OM_M}" fill="${OM.sky}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke" clip-path="url(#${k.clip}-b)"/>`,
      k.star(62, 16, 13, OM.gold),
    ],
    alternatives: [
      {
        title: "First-gallery design",
        note: "The monogram from the first gallery, kept for comparison: the O and M side by side, the ring only in front of the M, which read as two adjacent letters.",
        looks: {
          full: "No shield: a sky-blue O ring and a sky-blue M side by side, the ring passing in front of the M's first leg with a white gap round it, a gold star above and DROIT AU BUT in small sky-blue capitals beneath. A white outline keeps it visible on dark themes.",
          small: "The sky-blue O and M with the gold star, outlined in white.",
        },
        full: (k) => [
          keylined(OM_M, OM.sky),
          `<path d="${OM_O}" fill-rule="evenodd" fill="${OM.sky}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>`,
          k.star(60, 14, 10, OM.gold),
          text("DROIT AU BUT", { x: 60, baseline: 110, cap: 7, fill: OM.sky, maxWidth: 80, tracking: 0.14 }),
        ],
        small: (k) => [
          keylined(OM_M, OM.sky),
          `<path d="${OM_O}" fill-rule="evenodd" fill="${OM.sky}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/>`,
          k.star(60, 16, 13, OM.gold),
        ],
      },
      {
        title: "White and sky roundel",
        note: "A white roundel with a sky-blue ring lettered MARSEILLE and the gold star: the colours and the star without the monogram.",
        looks: {
          full: "A white roundel with a wide sky-blue ring lettered MARSEILLE in white and a gold star in the middle.",
          small: "The white roundel with the sky-blue ring and the gold star.",
        },
        full: (k) => [
          k.shield("roundel", { rim: OM.sky, field: WHITE, rimWidth: 3 }),
          k.ring(46, 18, OM.sky),
          arc("MARSEILLE", { r: 46, cap: 10, side: "top", fill: WHITE, maxSweep: 130 }),
          k.star(60, 62, 20, OM.gold),
        ],
        small: (k) => [
          k.shield("roundel", { rim: OM.sky, field: WHITE, rimWidth: 3 }),
          k.ring(46, 18, OM.sky),
          k.star(60, 61, 24, OM.gold),
        ],
      },
    ],
  },
  {
    slug: "monaco",
    name: "Monaco",
    leagueId: "ligue_1",
    nickname: "Les Monégasques",
    founded: 1924,
    short: "MON",
    colours: [
      { name: "Red", hex: ASM.red },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#b0141b", ink: WHITE, muted: "#ffe2e3", accent: "#ffb4b7" },
    inspiration:
      "The principality's red and white in diagonal stripes on a broad shield under the princely crown, with the club's initials ASM. Drawn without a reference image.",
    resemblance: {
      level: "high",
      note: "A crowned shield in red and white diagonals with ASM is the club's identity. The stripes, the ASM disc and the crown are TableTalk's own drawing. Drawn from the club's well-known identity, not from a reference image. The lozenge shield is the lower-resemblance alternative.",
    },
    composition: "crowned shield with a monogram",
    looks: {
      full: "A broad shield tapering to a point, edged in red, with diagonal red and white stripes rising from lower left to upper right; in the middle a white disc with a red ring and red ASM; above it the princely crown in gold, its arches over a red cap, a jewelled band, an orb and a cross, outlined in white.",
      small: "The red-edged shield with wide diagonal red and white stripes under the gold princely crown.",
    },
    full: (k) => [
      k.shield("tapered", { rim: ASM.red, field: WHITE }),
      `<g clip-path="url(#${k.clip})"><path d="${MONACO_BENDS(12)}" fill="${ASM.red}" transform="rotate(-38 60 74)"/></g>`,
      k.disc(60, 72, 22, WHITE, [ASM.red, 2.5]),
      text("ASM", { x: 60, baseline: 78, cap: 13, fill: ASM.red, tracking: 0.08 }),
      haloed(
        k,
        "princely-crown",
        { x: 60, y: 17, size: 34 },
        { main: ASM.gold, accent: ASM.red, ground: ASM.red },
        3,
      ),
    ],
    small: (k) => [
      k.shield("tapered", { rim: ASM.red, field: WHITE, rimWidth: 7 }),
      `<g clip-path="url(#${k.clip})"><path d="${MONACO_BENDS(16)}" fill="${ASM.red}" transform="rotate(-38 60 74)"/></g>`,
      outlinedSmall(
        k,
        "princely-crown",
        { x: 60, y: 17, size: 38 },
        { main: ASM.gold, accent: ASM.red, ground: ASM.red },
        4,
      ),
    ],
    alternatives: [
      {
        title: "First-gallery design",
        note: "The first-gallery design, kept for comparison: two plain fields, red above a slanting line and white below, under a domed crown.",
        looks: {
          full: "A broad shield tapering to a point, red above a slanting line and white below it, edged in red, with ASM in large white capitals on the red and MONACO in small red capitals on the white; a gold crown above it, outlined in white.",
          small: "The red and white divided shield under the gold crown, with ASM.",
        },
        full: (k) => [
          k.shield("tapered", { rim: ASM.red, field: WHITE }),
          cut("M0 0H120V58L0 92Z", ASM.red, k.clip),
          haloed(
            k,
            "royal-crown",
            { x: 60, y: 16, size: 32 },
            { main: ASM.gold, accent: ASM.red, ground: ASM.gold },
            3,
          ),
          text("ASM", { x: 60, baseline: 64, cap: 20, fill: WHITE, tracking: 0.08 }),
          text("MONACO", { x: 66, baseline: 95, cap: 7, fill: ASM.red, maxWidth: 34, tracking: 0.12 }),
        ],
        small: (k) => [
          k.shield("tapered", { rim: ASM.red, field: WHITE, rimWidth: 7 }),
          cut("M0 0H120V58L0 92Z", ASM.red, k.clip),
          outlinedSmall(
            k,
            "royal-crown",
            { x: 60, y: 16, size: 36 },
            { main: ASM.gold, accent: ASM.gold, ground: ASM.gold },
            4,
          ),
          text("ASM", { x: 60, baseline: 70, cap: 26, fill: WHITE, maxWidth: 80, tracking: 0 }),
        ],
      },
      {
        title: "Lozenge shield",
        note: "The Grimaldi lozenges in red and white on a pointed shield under the crown: the princely arms without the divided shield or the initials.",
        looks: {
          full: "A pointed shield of red and white lozenges with a red edge under a gold crown.",
          small: "The red and white lozenge shield under the crown.",
        },
        full: (k) => [
          k.shield("tapered", { rim: ASM.red, field: WHITE }),
          cut(
            "M30 30L45 50L30 70L15 50ZM60 30L75 50L60 70L45 50ZM90 30L105 50L90 70L75 50ZM45 70L60 90L45 110L30 90ZM75 70L90 90L75 110L60 90Z",
            ASM.red,
            k.clip,
          ),
          haloed(
            k,
            "royal-crown",
            { x: 60, y: 16, size: 32 },
            { main: ASM.gold, accent: ASM.red, ground: ASM.gold },
            3,
          ),
        ],
        small: (k) => [
          k.shield("tapered", { rim: ASM.red, field: WHITE, rimWidth: 7 }),
          cut("M40 30L60 60L40 90L20 60ZM80 30L100 60L80 90L60 60Z", ASM.red, k.clip),
          outlinedSmall(
            k,
            "royal-crown",
            { x: 60, y: 16, size: 36 },
            { main: ASM.gold, accent: ASM.gold, ground: ASM.gold },
            4,
          ),
        ],
      },
    ],
  },
  {
    slug: "nice",
    name: "Nice",
    leagueId: "ligue_1",
    nickname: "Les Aiglons",
    founded: 1904,
    short: "NIC",
    colours: [
      { name: "Red", hex: NIC.red },
      { name: "Black", hex: BLACK },
      { name: "Gold", hex: NIC.gold },
    ],
    band: { bg: "#151515", ink: WHITE, muted: "#f3e8d6", accent: "#ff7a8c" },
    inspiration:
      "Les Aiglons: the crowned eagle of the County of Nice's arms, its wings spread round a shield of the club's red and black stripes lettered OGC NICE.",
    resemblance: {
      level: "high",
      note: "A gold crowned eagle with its wings round a black and red striped shield lettered OGC NICE is the official badge's arrangement. The eagle is TableTalk's drawing, and the DESPÌ 1904 banner is left off. The striped shield with the eagle's head is the lower-resemblance alternative.",
    },
    composition: "eagle round a striped shield",
    reference:
      "Custom club-inspired artwork — user supplied, AI-generated design reference (29 Nov 2026). The image itself is the full crest in use (supplied/crests, described in supplied.ts); this TableTalk drawing is kept as its alternative and is the small crest. Not official, not licensed.",
    looks: {
      full: "A gold eagle with a small crown, head to the left, its wings spread wide on both sides of a small pointed shield: black at the top with OGC and NICE in white, red and black vertical stripes below.",
      small: "The gold eagle's wings round the small striped shield.",
    },
    full: (k) => [
      haloed(
        k,
        "eagle-supporter",
        { x: 60, y: 57, size: 102 },
        { main: NIC.gold, accent: NIC.gold, ground: NIC.brown },
        3,
      ),
      k.shield("held", { rim: BLACK, field: NIC.red, rimWidth: 2.5 }),
      cut(stripes(40, 82, 6, 60), BLACK, k.clip),
      k.pattern({ kind: "chief", colour: BLACK, height: 62 }),
      text("OGC", { x: 60, baseline: 50, cap: 8, fill: WHITE, tracking: 0.1 }),
      text("NICE", { x: 60, baseline: 60, cap: 8, fill: WHITE, tracking: 0.1 }),
    ],
    small: (k) => [
      outlinedSmall(
        k,
        "eagle-supporter",
        { x: 60, y: 57, size: 104 },
        { main: NIC.gold, accent: NIC.gold, ground: NIC.gold },
        4,
      ),
      k.shield("held", { rim: BLACK, field: NIC.red, rimWidth: 3.5 }),
      cut(stripes(42, 82, 8, 56), BLACK, k.clip),
      k.pattern({ kind: "chief", colour: BLACK, height: 56 }),
    ],
    alternatives: [
      {
        title: "Striped shield with the eagle",
        note: "The red and black stripes fill a pointed shield with the eagle standing on its chief: the colours and the emblem without the wings wrapped round the shield.",
        looks: {
          full: "A pointed shield of red and black vertical stripes with a black edge, under a black chief with a gold eagle with raised wings.",
          small: "The red and black striped shield with the gold eagle on its black chief.",
        },
        full: (k) => [
          k.shield("heater", { rim: BLACK, field: NIC.red }),
          k.pattern({ kind: "stripes", colour: BLACK, count: 7 }),
          k.pattern({ kind: "chief", colour: BLACK, height: 44 }),
          k.symbol(
            "eagle-raised",
            { x: 60, y: 26, size: 40 },
            { main: NIC.gold, accent: NIC.gold, ground: BLACK },
          ),
        ],
        small: (k) => [
          k.shield("heater", { rim: BLACK, field: NIC.red, rimWidth: 7 }),
          k.pattern({ kind: "stripes", colour: BLACK, count: 5 }),
          k.pattern({ kind: "chief", colour: BLACK, height: 44 }),
          k.symbol(
            "eagle-raised-lite",
            { x: 60, y: 26, size: 44 },
            { main: NIC.gold, accent: NIC.gold, ground: BLACK },
          ),
        ],
      },
    ],
  },
  {
    slug: "paris-fc",
    name: "Paris FC",
    leagueId: "ligue_1",
    nickname: "Le PFC",
    founded: 1969,
    short: "PFC",
    colours: [
      { name: "Navy", hex: PFC.navy },
      { name: "Sky blue", hex: PFC.sky },
      { name: "White", hex: WHITE },
    ],
    band: { bg: PFC.navy, ink: WHITE, muted: "#dcebf8", accent: PFC.sky },
    inspiration:
      "Paris FC's arched shield: the club's name over the Eiffel Tower drawn in white and sky blue on navy.",
    resemblance: {
      level: "high",
      note: "PARIS FC arched over a white and sky-blue Eiffel Tower on navy, in a sky-blue-edged arched shield, is the official badge's arrangement. The tower is TableTalk's drawing and solid rather than in lines. The PFC roundel is the lower-resemblance alternative.",
    },
    composition: "tower under an arched name",
    looks: {
      full: "A navy shield with a round arched top and a sky-blue edge: PARIS FC in white curving over the top and a white Eiffel Tower standing in the middle, with a small sky-blue disc at its foot.",
      small: "The sky-edged navy arched shield with a large white Eiffel Tower.",
    },
    full: (k) => [
      k.shield("egg", { rim: PFC.sky, field: PFC.navy, rimWidth: 5 }),
      arc("PARIS FC", { r: 37, cap: 10, side: "top", fill: WHITE, maxSweep: 100 }),
      k.symbol("eiffel", { x: 60, y: 70, size: 54 }, { main: WHITE, accent: WHITE, ground: PFC.navy }),
      k.disc(60, 103, 4, PFC.sky),
    ],
    small: (k) => [
      k.shield("egg", { rim: PFC.sky, field: PFC.navy, rimWidth: 7 }),
      k.symbol("eiffel", { x: 60, y: 62, size: 80 }, { main: WHITE, accent: WHITE, ground: PFC.navy }),
    ],
    alternatives: [
      {
        title: "PFC roundel",
        note: "The club's initials on a navy roundel with a sky-blue ring: the colours and the name without the tower or the arched shield.",
        looks: {
          full: "A navy roundel with a sky-blue ring lettered PARIS FC in white and white PFC in the middle.",
          small: "The navy roundel with the sky-blue ring and white PFC.",
        },
        full: (k) => [
          k.shield("roundel", { rim: PFC.sky, field: PFC.navy, rimWidth: 3 }),
          k.ring(47, 15, PFC.sky),
          arc("PARIS FC", { r: 47, cap: 9, side: "top", fill: WHITE, maxSweep: 110 }),
          text("PFC", { x: 60, baseline: 70, cap: 20, fill: WHITE, tracking: 0.06 }),
        ],
        small: (k) => [
          k.shield("roundel", { rim: PFC.sky, field: PFC.navy, rimWidth: 9 }),
          text("PFC", { x: 60, baseline: 75, cap: 30, fill: WHITE, maxWidth: 84, tracking: 0 }),
        ],
      },
    ],
  },
  {
    slug: "paris-saint-germain",
    name: "Paris Saint-Germain",
    leagueId: "ligue_1",
    nickname: "Les Parisiens",
    founded: 1970,
    short: "PSG",
    colours: [
      { name: "Navy", hex: PSG.navy },
      { name: "Red", hex: PSG.red },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#0b2f57", ink: WHITE, muted: "#e0e8f3", accent: "#ff8f85" },
    inspiration:
      "Paris's Eiffel Tower and Saint-Germain-en-Laye's fleur-de-lis (birthplace of Louis XIV) in a navy roundel with the city's red, PARIS large over the top. Drawn without a reference image.",
    resemblance: {
      level: "high",
      note: "The Eiffel Tower in a navy roundel with PARIS over the top, SAINT-GERMAIN below and a fleur-de-lis is the club's identity. The tower, fleur-de-lis and lettering are TableTalk's own drawing in the same arrangement, so the resemblance is close. Drawn from the club's well-known identity, not from a reference image. The Hechter stripe shield is the lower-resemblance alternative.",
    },
    composition: "tower in a lettered roundel",
    looks: {
      full: "A navy roundel with PARIS in widely spaced white capitals over the top and SAINT-GERMAIN in small white capitals under it; inside a thin red ring and a thin white ring, a navy field with a red Eiffel Tower and a small white fleur-de-lis beneath it.",
      small: "The navy roundel with a white ring and a large red Eiffel Tower.",
    },
    full: (k) => [
      k.shield("roundel", { rim: PSG.navy, field: PSG.navy, rimWidth: 3 }),
      arc("PARIS", { r: 45.5, cap: 11, side: "top", fill: WHITE, maxSweep: 80, tracking: 0.24 }),
      arc("SAINT-GERMAIN", { r: 45.5, cap: 6.5, side: "bottom", fill: WHITE, maxSweep: 120, tracking: 0.14 }),
      k.ring(37, 1.6, PSG.red),
      k.ring(34.5, 1.6, WHITE),
      k.symbol("eiffel", { x: 60, y: 56, size: 48 }, { main: PSG.red, accent: PSG.red, ground: PSG.navy }),
      k.symbol("fleur-de-lis", { x: 60, y: 85, size: 10 }, { main: WHITE, accent: WHITE, ground: PSG.navy }),
    ],
    small: (k) => [
      k.shield("roundel", { rim: PSG.navy, field: PSG.navy, rimWidth: 3 }),
      k.ring(46, 4, WHITE),
      k.symbol("eiffel", { x: 60, y: 58, size: 76 }, { main: PSG.red, accent: PSG.red, ground: PSG.navy }),
    ],
    alternatives: [
      {
        title: "First-gallery design",
        note: "The first-gallery design, kept for comparison: a white Eiffel Tower on a red disc inside the navy ring, a lower-resemblance colouring of the same elements.",
        looks: {
          full: "A navy roundel with PARIS in large white capitals over the top and SAINT-GERMAIN in small white capitals under it; inside a thin white ring, a red disc with a white Eiffel Tower and a small white fleur-de-lis at its foot.",
          small: "The navy roundel with the red disc and the white Eiffel Tower.",
        },
        full: (k) => [
          k.shield("roundel", { rim: PSG.navy, field: PSG.navy, rimWidth: 3 }),
          arc("PARIS", { r: 44, cap: 12, side: "top", fill: WHITE, maxSweep: 90 }),
          arc("SAINT-GERMAIN", { r: 45, cap: 7, side: "bottom", fill: WHITE, maxSweep: 130 }),
          k.disc(60, 60, 33, WHITE),
          k.disc(60, 60, 31, PSG.red),
          k.symbol("eiffel", { x: 60, y: 56, size: 46 }, { main: WHITE, accent: WHITE, ground: PSG.red }),
          k.symbol(
            "fleur-de-lis",
            { x: 60, y: 83, size: 11 },
            { main: WHITE, accent: WHITE, ground: PSG.red },
          ),
        ],
        small: (k) => [
          k.shield("roundel", { rim: PSG.navy, field: PSG.navy, rimWidth: 3 }),
          k.disc(60, 60, 40, WHITE),
          k.disc(60, 60, 37, PSG.red),
          k.symbol("eiffel", { x: 60, y: 58, size: 70 }, { main: WHITE, accent: WHITE, ground: PSG.red }),
        ],
      },
      {
        title: "Hechter stripe shield",
        note: "The shirt Daniel Hechter designed in 1973, navy with a red stripe edged in white down the middle, as a shield with PSG: the club's most famous colours without the tower or the roundel.",
        looks: {
          full: "A navy pointed shield with a red vertical stripe edged in white down the middle and white PSG across the top.",
          small: "The navy shield with the white-edged red stripe.",
        },
        full: (k) => [
          k.shield("heater", { rim: PSG.navy, field: PSG.navy }),
          cut("M44 0H76V120H44Z", WHITE, k.clip),
          cut("M48 0H72V120H48Z", PSG.red, k.clip),
          text("PSG", { x: 60, baseline: 34, cap: 16, fill: WHITE, tracking: 0.12 }),
        ],
        small: (k) => [
          k.shield("heater", { rim: PSG.navy, field: PSG.navy, rimWidth: 7 }),
          cut("M42 0H78V120H42Z", WHITE, k.clip),
          cut("M47 0H73V120H47Z", PSG.red, k.clip),
        ],
      },
    ],
  },
  {
    slug: "rennes",
    name: "Rennes",
    leagueId: "ligue_1",
    nickname: "Les Rouge et Noir",
    founded: 1901,
    short: "REN",
    colours: [
      { name: "Red", hex: REN.red },
      { name: "Black", hex: BLACK },
      { name: "Gold", hex: REN.gold },
    ],
    band: { bg: "#151515", ink: WHITE, muted: "#fbe9c8", accent: REN.gold },
    inspiration:
      "Brittany's ermines, two white stoats rampant facing each other with a ball between them, in a black and red octagon, on the rouge et noir halves of the club's gold-edged shield.",
    resemblance: {
      level: "high",
      note: "Two white ermines rampant with a ball in a black and red octagon, over STADE RENNAIS FOOTBALL CLUB and 1901 on black and red halves in a gold-edged shield, is the official badge's arrangement. The ermines are TableTalk's drawing. The SRFC shield is the lower-resemblance alternative.",
    },
    composition: "beasts in an octagon over lettering",
    reference:
      "Custom club-inspired artwork — user supplied, AI-generated design reference (29 Nov 2026). The image itself is the full crest in use (supplied/crests, described in supplied.ts); this TableTalk drawing is kept as its alternative and is the small crest. Not official, not licensed.",
    looks: {
      full: "A shield with raised top corners and a gold edge, black on the left and red on the right: a white-edged octagon, red on the left and black on the right, holding two white ermines rampant facing each other with a white ball between their heads; below, STADE RENNAIS and FOOTBALL CLUB in white and 1901 in gold.",
      small: "The gold-edged black and red shield with the octagon and the two white ermines.",
    },
    full: (k) => [
      k.shield("horned", { rim: REN.gold, field: BLACK }),
      k.pattern({ kind: "halves", colour: REN.red, side: "right" }),
      `<path d="${octagon(60, 46, 27)}" fill="${WHITE}"/>`,
      `<path d="${octagon(60, 46, 25)}" fill="${REN.red}"/>`,
      `<clipPath id="${k.clip}-o"><path d="${octagon(60, 46, 25)}"/></clipPath><path d="M60 0H120V120H60Z" fill="${BLACK}" clip-path="url(#${k.clip}-o)"/>`,
      k.symbol("ermines", { x: 60, y: 47, size: 40 }, { main: WHITE, accent: WHITE, ground: BLACK }),
      text("STADE RENNAIS", { x: 60, baseline: 85, cap: 8, fill: WHITE, maxWidth: 80, tracking: 0.04 }),
      text("FOOTBALL CLUB", { x: 60, baseline: 95, cap: 6, fill: WHITE, maxWidth: 52, tracking: 0.12 }),
      text("1901", { x: 60, baseline: 105, cap: 6, fill: REN.gold, tracking: 0.2 }),
    ],
    small: (k) => [
      k.shield("horned", { rim: REN.gold, field: BLACK, rimWidth: 7 }),
      k.pattern({ kind: "halves", colour: REN.red, side: "right" }),
      `<path d="${octagon(60, 52, 36)}" fill="${WHITE}"/>`,
      `<path d="${octagon(60, 52, 33)}" fill="${REN.red}"/>`,
      `<clipPath id="${k.clip}-o"><path d="${octagon(60, 52, 33)}"/></clipPath><path d="M60 0H120V120H60Z" fill="${BLACK}" clip-path="url(#${k.clip}-o)"/>`,
      k.symbol("ermines", { x: 60, y: 53, size: 56 }, { main: WHITE, accent: WHITE, ground: BLACK }),
    ],
    alternatives: [
      {
        title: "SRFC shield",
        note: "The rouge et noir halves with the club's initials in gold: the colours and the name without the ermines or the octagon.",
        looks: {
          full: "A pointed shield halved black and red with a gold edge, gold SRFC across the middle and a small white ermine spot above.",
          small: "The black and red halved shield with gold SRFC.",
        },
        full: (k) => [
          k.shield("heater", { rim: REN.gold, field: BLACK }),
          k.pattern({ kind: "halves", colour: REN.red, side: "right" }),
          k.symbol("ermine", { x: 60, y: 30, size: 22 }, { main: WHITE, accent: WHITE, ground: BLACK }),
          text("SRFC", { x: 60, baseline: 72, cap: 18, fill: REN.gold, tracking: 0.08 }),
        ],
        small: (k) => [
          k.shield("heater", { rim: REN.gold, field: BLACK, rimWidth: 7 }),
          k.pattern({ kind: "halves", colour: REN.red, side: "right" }),
          text("SRFC", { x: 60, baseline: 74, cap: 24, fill: REN.gold, maxWidth: 80, tracking: 0 }),
        ],
      },
    ],
  },
  {
    slug: "strasbourg",
    name: "Strasbourg",
    leagueId: "ligue_1",
    nickname: "Le Racing",
    founded: 1906,
    short: "STR",
    colours: [
      { name: "Blue", hex: RCS.blue },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#00587f", ink: WHITE, muted: "#e8f6fd", accent: "#9fdcf7" },
    inspiration:
      "Strasbourg and Alsace in one roundel: RC STRASBOURG and ALSACE round a blue disc crossed by a red band, with the white stork of Alsace, the single spire of Strasbourg's cathedral and the club's initials RCS.",
    resemblance: {
      level: "high",
      note: "A blue roundel lettered RC STRASBOURG and ALSACE round a disc with a red band, a white stork, the cathedral spire and RCS is the reference badge's arrangement. The stork, spire and lettering are TableTalk's own drawings. The first-gallery shield roundel is the lower-resemblance alternative.",
    },
    composition: "stork and spire in a lettered roundel",
    looks: {
      full: "A blue roundel with a thin white ring near its edge, RC STRASBOURG over the top and ALSACE under the bottom in white; inside a white ring, a lighter blue disc crossed by a red band from upper left to lower right, a white stork facing right with a long red beak, the white spire and gothic front of the cathedral on the right, and white RCS below the stork.",
      small:
        "The blue roundel with a white ring round the blue disc, the red band and the white stork with its red beak.",
    },
    full: (k) => [
      k.shield("roundel", { rim: RCS.navy, field: RCS.navy, rimWidth: 3 }),
      k.ring(52.5, 1.8, WHITE),
      arc("RC STRASBOURG", { r: 43.5, cap: 9.5, side: "top", fill: WHITE, maxSweep: 150 }),
      arc("ALSACE", { r: 43.5, cap: 9.5, side: "bottom", fill: WHITE, maxSweep: 70 }),
      k.disc(60, 60, 35, WHITE),
      k.disc(60, 60, 33, RCS.blue),
      `<defs><clipPath id="${k.clip}-d"><circle cx="60" cy="60" r="33"/></clipPath></defs>`,
      `<path d="M20 30L30 22L102 94L92 102Z" fill="${RCS.red}" clip-path="url(#${k.clip}-d)"/>`,
      k.symbol(
        "cathedral-spire",
        { x: 80, y: 58, size: 30 },
        { main: WHITE, accent: WHITE, ground: RCS.blue },
      ),
      k.symbol("stork", { x: 48, y: 56, size: 46 }, { main: WHITE, accent: RCS.red, ground: RCS.navy }),
      text("RCS", { x: 64, baseline: 86, cap: 11, fill: WHITE, tracking: 0.02 }),
    ],
    small: (k) => [
      k.shield("roundel", { rim: RCS.navy, field: RCS.navy, rimWidth: 3 }),
      k.disc(60, 60, 47, WHITE),
      k.disc(60, 60, 44, RCS.blue),
      `<defs><clipPath id="${k.clip}-d"><circle cx="60" cy="60" r="44"/></clipPath></defs>`,
      `<path d="M10 24L24 12L110 98L96 110Z" fill="${RCS.red}" clip-path="url(#${k.clip}-d)"/>`,
      k.symbol("stork", { x: 56, y: 58, size: 74 }, { main: WHITE, accent: RCS.red, ground: RCS.navy }),
    ],
    alternatives: [
      {
        title: "Bend on a shield (first gallery)",
        note: "The first-gallery design, drawn before the reference arrived and kept as the lower-resemblance option: the city's bend on a small white shield inside a lettered blue roundel, without the stork, the cathedral or RCS.",
        looks: {
          full: "A blue roundel with a white ring lettered RC STRASBOURG over the top and ALSACE under the bottom in blue, and inside it, on the blue disc, a small white shield crossed by a blue band from upper left to lower right: the city's bend in the club's colours.",
          small: "The blue roundel with a large white shield crossed by the blue band.",
        },
        full: (k) => [
          k.shield("roundel", { rim: RCS.blue, field: RCS.blue, rimWidth: 3 }),
          k.ring(46, 17, WHITE),
          arc("RC STRASBOURG", { r: 46, cap: 8.5, side: "top", fill: RCS.blue, maxSweep: 150 }),
          arc("ALSACE", { r: 46, cap: 8.5, side: "bottom", fill: RCS.blue, maxSweep: 80 }),
          `<defs><clipPath id="${k.clip}-s"><path d="${SMALL_SHIELD}"/></clipPath></defs>`,
          `<path d="${SMALL_SHIELD}" fill="${WHITE}"/>`,
          `<path d="M28 30L36 26L94 84L86 92Z" fill="${RCS.blue}" clip-path="url(#${k.clip}-s)"/>`,
        ],
        small: (k) => [
          k.shield("roundel", { rim: RCS.blue, field: RCS.blue, rimWidth: 7 }),
          `<defs><clipPath id="${k.clip}-s"><path d="${BIG_SHIELD}"/></clipPath></defs>`,
          `<path d="${BIG_SHIELD}" fill="${WHITE}"/>`,
          `<path d="M20 26L32 18L102 88L90 98Z" fill="${RCS.blue}" clip-path="url(#${k.clip}-s)"/>`,
        ],
      },
    ],
  },
  {
    slug: "toulouse",
    name: "Toulouse",
    leagueId: "ligue_1",
    nickname: "Les Violets",
    founded: 1970,
    short: "TOU",
    colours: [
      { name: "Violet", hex: TFC.violet },
      { name: "White", hex: WHITE },
    ],
    band: { bg: TFC.violet, ink: WHITE, muted: "#ece4fa", accent: "#c8b2f2" },
    inspiration:
      "Toulouse's arms in a violet roundel: under a blue chief of gold fleurs-de-lis, the gold Occitan cross of the Counts of Toulouse on red between two of the city's towers, ringed with TOULOUSE, FOOTBALL CLUB and the year 1937.",
    resemblance: {
      level: "high",
      note: "A violet roundel lettered TOULOUSE and FOOTBALL CLUB with 19 and 37 at the sides, round a darker disc holding the city's arms (a blue chief of fleurs-de-lis over a gold Occitan cross between towers on red), is the reference badge's arrangement. The arms are drawn new by TableTalk. The first-gallery cross roundel is the lower-resemblance alternative.",
    },
    composition: "city arms in a lettered roundel",
    looks: {
      full: "A violet roundel with a thin white ring near its edge, TOULOUSE over the top and FOOTBALL CLUB under the bottom in white, 19 and 37 at the sides; inside a white ring, a deep violet disc holding a white-edged shield: a blue chief with three gold fleurs-de-lis, and on red a gold Occitan cross between two cream towers.",
      small:
        "The violet roundel with a white ring round the deep violet disc and a large shield: a blue chief over red with the gold Occitan cross.",
    },
    full: (k) => [
      k.shield("roundel", { rim: TFC.violet, field: TFC.violet, rimWidth: 3 }),
      k.ring(53, 1.6, WHITE),
      arc("TOULOUSE", { r: 44, cap: 10, side: "top", fill: WHITE, maxSweep: 110, tracking: 0.2 }),
      arc("FOOTBALL CLUB", { r: 44, cap: 7, side: "bottom", fill: WHITE, maxSweep: 120, tracking: 0.1 }),
      text("19", { x: 16, baseline: 63.5, cap: 7, fill: WHITE, tracking: 0 }),
      text("37", { x: 104, baseline: 63.5, cap: 7, fill: WHITE, tracking: 0 }),
      k.disc(60, 60, 33, WHITE),
      k.disc(60, 60, 31.4, TFC.deep),
      ...TOULOUSE_ARMS(k, 1),
    ],
    small: (k) => [
      k.shield("roundel", { rim: TFC.violet, field: TFC.violet, rimWidth: 3 }),
      k.disc(60, 60, 47, WHITE),
      k.disc(60, 60, 44.5, TFC.deep),
      ...TOULOUSE_ARMS(k, 1.45, true),
    ],
    alternatives: [
      {
        title: "Occitan cross roundel (first gallery)",
        note: "The first-gallery design, drawn before the reference arrived and kept as the lower-resemblance option: a large white Occitan cross alone in a lettered violet roundel, without the city's arms on a shield.",
        looks: {
          full: "A violet roundel with a white ring lettered TOULOUSE over the top and FC under the bottom in violet, and a white Occitan cross, its arms ending in three balls each, in the middle.",
          small: "The violet roundel with the large white Occitan cross.",
        },
        full: (k) => [
          k.shield("roundel", { rim: TFC.violet, field: TFC.violet, rimWidth: 3 }),
          k.ring(46, 17, WHITE),
          arc("TOULOUSE", { r: 46, cap: 9, side: "top", fill: TFC.violet, maxSweep: 120 }),
          arc("FC", { r: 46, cap: 9, side: "bottom", fill: TFC.violet, maxSweep: 40 }),
          k.symbol(
            "occitan-cross",
            { x: 60, y: 60, size: 56 },
            { main: WHITE, accent: WHITE, ground: TFC.violet },
          ),
        ],
        small: (k) => [
          k.shield("roundel", { rim: TFC.violet, field: TFC.violet, rimWidth: 7 }),
          k.symbol(
            "occitan-cross",
            { x: 60, y: 60, size: 88 },
            { main: WHITE, accent: WHITE, ground: TFC.violet },
          ),
        ],
      },
    ],
  },
  {
    slug: "troyes",
    name: "Troyes",
    leagueId: "ligue_1",
    nickname: "L'ESTAC",
    founded: 1986,
    short: "TRO",
    colours: [
      { name: "Blue", hex: TRO.blue },
      { name: "Gold", hex: TRO.gold },
      { name: "White", hex: WHITE },
    ],
    band: { bg: "#005a94", ink: WHITE, muted: "#dceefa", accent: "#ffd47a" },
    inspiration:
      "ESTAC, Espérance Sportive Troyes Aube Champagne: the club's initials over TROYES in gold, with the 10 of the Aube département in a white ring, on blue in a gold-edged shield.",
    resemblance: {
      level: "high",
      note: "ESTAC over a gold TROYES with 10 in a ring, 1986 at the top, on blue in a gold-edged shield with a white inner line, is the official badge's arrangement. The lettering is TableTalk's condensed capitals. The halved shield is the lower-resemblance alternative.",
    },
    composition: "lettering and numerals on a shield",
    looks: {
      full: "A blue shield with rounded top corners, a gold edge and a thin white line inside it: 1986 in small white figures at the top, ESTAC in large white capitals, TROYES in spaced gold capitals, and a white ring round a white 10 near the point.",
      small: "The gold-edged blue shield with large white ESTAC and the ringed 10.",
    },
    full: (k) => [
      k.shield("rounded-heater", { rim: TRO.gold, field: TRO.blue, rimWidth: 6 }),
      k.inset("rounded-heater", 8.5, WHITE),
      k.inset("rounded-heater", 10, TRO.blue),
      text("1986", { x: 60, baseline: 26, cap: 7, fill: WHITE, tracking: 0.2 }),
      text("ESTAC", { x: 60, baseline: 52, cap: 19, fill: WHITE, maxWidth: 74, tracking: 0.04 }),
      text("TROYES", { x: 60, baseline: 64, cap: 7, fill: TRO.gold, tracking: 0.35 }),
      `<circle cx="60" cy="86" r="12" fill="none" stroke="${WHITE}" stroke-width="2.5"/>`,
      text("10", { x: 60, baseline: 92, cap: 12, fill: WHITE, tracking: 0.04 }),
    ],
    small: (k) => [
      k.shield("rounded-heater", { rim: TRO.gold, field: TRO.blue, rimWidth: 8 }),
      text("ESTAC", { x: 60, baseline: 56, cap: 24, fill: WHITE, maxWidth: 82, tracking: 0 }),
      `<circle cx="60" cy="85" r="13" fill="none" stroke="${WHITE}" stroke-width="4"/>`,
    ],
    alternatives: [
      {
        title: "Blue and white halves",
        note: "The club's blue and white as halves of a pointed shield under a gold chief with ESTAC: the colours and the initials without the numerals or the arrangement of the official badge.",
        looks: {
          full: "A pointed shield halved blue and white with a gold edge, under a gold chief lettered ESTAC in blue.",
          small: "The blue and white halved shield under a plain gold chief.",
        },
        full: (k) => [
          k.shield("heater", { rim: TRO.gold, field: TRO.blue }),
          k.pattern({ kind: "halves", colour: WHITE, side: "right" }),
          k.pattern({ kind: "chief", colour: TRO.gold, height: 36 }),
          text("ESTAC", { x: 60, baseline: 29, cap: 15, fill: TRO.blue, tracking: 0.08 }),
        ],
        small: (k) => [
          k.shield("heater", { rim: TRO.gold, field: TRO.blue, rimWidth: 7 }),
          k.pattern({ kind: "halves", colour: WHITE, side: "right" }),
          k.pattern({ kind: "chief", colour: TRO.gold, height: 34 }),
        ],
      },
    ],
  },
];
