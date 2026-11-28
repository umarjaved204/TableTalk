// Ligue 1 symbols (28 Nov 2026): original drawings for the French clubs'
// heritage, each in its own 100 x 100 box and coloured by role (main,
// accent, ground) like every other symbol. None is traced from, or measured
// off, an official badge; the owner's reference images were used for the
// broad structure of each crest only (clubs/ligue-1.ts).
import { outline, type OutlinePoint } from "./outline.ts";
import { limb } from "./symbols-detail.ts";
import type { Ink } from "./symbols.ts";

type Draw = (ink: Ink) => string;

/** Whole units: these drawings are placed at half size or less (as in
 *  symbols-detail.ts and symbols-serie-a.ts), for a smaller file. */
const coarse = (d: string) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n))));
const path = (d: string, fill: string) => `<path d="${coarse(d)}" fill="${fill}"/>`;
const line = (d: string, stroke: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = (cx: number, cy: number, r: number, fill: string) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const shape = (points: readonly OutlinePoint[], fill: string, tension = 1) =>
  path(outline(points, tension), fill);
const mirror = (points: readonly OutlinePoint[]): OutlinePoint[] =>
  points.map((p) => (p.length === 3 ? [100 - p[0], p[1], 1] : [100 - p[0], p[1]]));
/** Path data turned by `deg` about the box centre. */
const turn = (d: string, deg: number) => `<g transform="rotate(${deg} 50 50)">${d}</g>`;

// --- The French fleur-de-lis (Angers, Lille, Lens) ---------------------------

function fleurDeLis({ main }: Ink): string {
  const centre: OutlinePoint[] = [
    [50, 3, 1],
    [57, 15],
    [59, 30],
    [55, 45],
    [50, 54, 1],
    [45, 45],
    [41, 30],
    [43, 15],
  ];
  const side: OutlinePoint[] = [
    [53, 53, 1],
    [56, 40],
    [64, 30],
    [76, 28],
    [87, 34],
    [89, 46],
    [82, 53, 1],
    [82, 44],
    [76, 38],
    [68, 40],
    [62, 50],
    [58, 56, 1],
  ];
  const foot: OutlinePoint[] = [
    [53, 63, 1],
    [64, 64],
    [72, 72],
    [68, 79, 1],
    [64, 71],
    [56, 68, 1],
  ];
  return (
    shape(centre, main) +
    shape(side, main) +
    shape(mirror(side), main) +
    path("M30 55H70Q72 58 70 61H30Q28 58 30 55Z", main) +
    shape(
      [
        [46, 62],
        [54, 62],
        [52, 72],
        [50, 79, 1],
        [48, 72],
      ],
      main,
    ) +
    shape(foot, main) +
    shape(mirror(foot), main)
  );
}

// --- Brittany's ermine spot (Brest, Lorient) ----------------------------------

function ermine({ main }: Ink): string {
  return (
    // Three studs over a tail that spreads into three points.
    path("M50 2L57 11L50 20L43 11Z", main) +
    circle(37, 24, 6, main) +
    circle(63, 24, 6, main) +
    circle(50, 30, 6, main) +
    path("M50 34C47 54 36 74 24 94L37 86L43 98L50 86L57 98L63 86L76 94C64 74 53 54 50 34Z", main)
  );
}

// --- Auxerre's notched cross round a football --------------------------------

function auxerreCross({ main }: Ink): string {
  // One arm pointing up, notched like an arrowhead at its end; turned four times.
  const arm = path("M43 34L31 4L50 16L69 4L57 34Z", main);
  return [0, 90, 180, 270].map((deg) => turn(arm, deg)).join("");
}

// --- Lens: the tower between fleurs-de-lis is drawn by the club; the tower ----

function belfry({ main, ground }: Ink): string {
  return (
    // Stepped base, a tall body, a crenellated gallery and a lantern.
    path("M26 90H74V98H26Z", main) +
    path("M32 82H68V90H32Z", main) +
    path("M37 34H63V82H37Z", main) +
    path("M31 26H69V34H31ZM31 20H37V26H31ZM41 20H47V26H41ZM53 20H59V26H53ZM63 20H69V26H63Z", main) +
    path("M43 10H57V20H43Z", main) +
    path("M42 10Q50 0 58 10Z", main) +
    path("M46 40H54V50H46ZM46 58H54V68H46Z", ground) +
    path("M44 82V76Q50 70 56 76V82Z", ground)
  );
}

// --- The Eiffel Tower (PSG, Paris FC) ------------------------------------------

function eiffel({ main, ground }: Ink): string {
  return (
    path("M50 2L52 14L55 34Q58 56 72 78L82 96H67Q60 82 50 80Q40 82 33 96H18L28 78Q42 56 45 34L48 14Z", main) +
    // Platforms, and the arch between the legs.
    path("M40 33H60V37H40ZM31 60H69V65H31Z", main) +
    path("M38 96Q42 84 50 83Q58 84 62 96Z", ground) +
    line("M47 40L53 58M53 40L47 58", ground, 1.2)
  );
}

// --- Toulouse: the Occitan cross ---------------------------------------------

function occitanCross({ main }: Ink): string {
  const arm =
    path("M50 50L40 12Q50 16 60 12Z", main) +
    circle(39, 9, 4, main) +
    circle(50, 6, 4, main) +
    circle(61, 9, 4, main);
  return [0, 90, 180, 270].map((deg) => turn(arm, deg)).join("") + circle(50, 50, 9, main);
}

// --- Lille: the mastiff's head in profile, facing right ------------------------

function mastiff({ main, ground }: Ink): string {
  const head: OutlinePoint[] = [
    [18, 98, 1],
    [13, 74],
    [15, 52],
    [22, 34],
    [34, 18],
    [48, 12],
    [61, 14],
    [68, 22],
    [72, 30],
    [88, 31],
    [96, 35, 1],
    [98, 46],
    [94, 52],
    [93, 60],
    [85, 67],
    [76, 64, 1],
    [75, 73],
    [67, 79],
    [58, 87],
    [52, 98, 1],
  ];
  // The ear folds forward over the side of the skull.
  const ear: OutlinePoint[] = [
    [30, 24],
    [42, 18],
    [48, 26],
    [46, 40],
    [38, 50],
    [30, 42],
  ];
  return (
    shape(head, main) +
    `<path d="${coarse(outline(ear))}" fill="${main}" stroke="${ground}" stroke-width="1.6"/>` +
    // Eye under a heavy brow, the broad nose, the flews and the folds of the jowl.
    path("M60 26Q65 23 69 27Q65 30 60 26Z", ground) +
    line("M58 22Q64 18 70 22", ground, 1.4) +
    path("M90 33Q97 34 97 41Q92 42 89 38Z", ground) +
    line("M97 47Q90 52 86 60Q81 64 76 64", ground, 1.6) +
    line("M72 32Q74 44 80 50M56 40Q62 54 58 70M44 60Q48 74 44 88", ground, 1.4)
  );
}

// --- Lorient: the hake, facing left, mouth open --------------------------------

function hake({ main, accent, ground }: Ink): string {
  const body: OutlinePoint[] = [
    [5, 48, 1],
    [14, 40],
    [26, 34],
    [48, 32],
    [70, 38],
    [84, 46],
    [97, 34, 1],
    [91, 50, 1],
    [97, 66, 1],
    [84, 54],
    [66, 62],
    [40, 64],
    [20, 60],
    [12, 54],
    [6, 55, 1],
    [12, 50],
  ];
  return (
    path("M40 33L50 22L58 33ZM62 36L72 28L76 41Z", main) +
    shape(body, main) +
    path("M40 63L48 72L54 62Z", main) +
    circle(22, 42, 5.5, ground) +
    circle(22, 42, 2.6, accent) +
    line("M30 36Q36 48 30 60", ground, 1.6) +
    line("M6 51L16 50", ground, 1.2)
  );
}

// --- Le Havre: the crowned salamander, facing left ------------------------------

function salamander({ main, ground }: Ink, lite = false): string {
  const body = limb([
    [24, 52, 10],
    [40, 56, 13],
    [56, 52, 12],
    [70, 56, 9],
    [82, 54, 6],
    [90, 46, 4],
    [88, 38, 3],
  ]);
  const head: OutlinePoint[] = [
    [26, 46],
    [16, 42],
    [6, 44, 1],
    [12, 48],
    [6, 52, 1],
    [16, 54],
    [28, 58],
  ];
  const legs =
    limb([
      [30, 58, 6],
      [24, 68, 5],
      [18, 70, 4],
    ]) +
    limb([
      [38, 60, 6],
      [42, 70, 5],
      [48, 72, 4],
    ]) +
    limb([
      [58, 58, 6],
      [54, 68, 5],
      [48, 70, 4],
    ]) +
    limb([
      [66, 58, 6],
      [72, 68, 5],
      [78, 70, 4],
    ]);
  // A small crown on its head.
  const crown = "M12 40L11 30L15 34L18 27L21 34L25 30L24 40Z";
  return (
    path(legs, main) +
    path(body, main) +
    shape(head, main) +
    path(crown, main) +
    (lite ? "" : circle(17, 46, 1.4, ground) + line("M36 52Q44 50 50 52M58 50Q64 48 70 52", ground, 1.2))
  );
}

// --- Le Mans: a horse's head drawn in sweeping bands ----------------------------

function horseHead({ main, accent, ground }: Ink): string {
  const head: OutlinePoint[] = [
    [22, 98, 1],
    [22, 66],
    [30, 40],
    [42, 22],
    [46, 6, 1],
    [52, 18],
    [62, 20],
    [74, 32],
    [86, 50],
    [93, 64, 1],
    [86, 72],
    [76, 70],
    [68, 64],
    [62, 72],
    [60, 98, 1],
  ];
  return (
    shape(head, main) +
    // The mane and the bands that sweep through the head, in the second colour.
    line("M26 92Q24 60 40 34M34 94Q32 66 46 42M44 96Q42 72 54 52M54 30Q70 40 82 58", accent, 4) +
    circle(66, 36, 2.2, ground)
  );
}

// --- Lyon: Lyon's lion is the Frosinone lion (symbols-serie-a.ts) ---------------

// --- Nice: the eagle, wings spread round a shield --------------------------------

function eagleSupporter({ main, accent, ground }: Ink): string {
  // The wings and head stand outside a shield the crest draws in the middle
  // (28 to 72 across, 30 to 88 down, in this box).
  const wing: OutlinePoint[] = [
    [36, 32],
    [30, 18],
    [22, 9],
    [12, 7],
    [4, 13],
    [2, 26],
    [7, 28],
    [3, 38, 1],
    [9, 40],
    [4, 52, 1],
    [11, 52],
    [7, 64, 1],
    [14, 62],
    [12, 75, 1],
    [19, 70],
    [20, 82, 1],
    [27, 74],
    [30, 60],
  ];
  const head: OutlinePoint[] = [
    [56, 34],
    [44, 34],
    [42, 22],
    [38, 18],
    [33, 21, 1],
    [37, 13],
    [45, 8],
    [53, 9],
    [58, 16],
  ];
  return (
    shape(wing, main) +
    shape(mirror(wing), main) +
    line(
      "M28 28Q20 22 10 20M28 40Q18 36 8 36M27 52Q18 50 10 52M72 28Q80 22 90 20M72 40Q82 36 92 36M73 52Q82 50 90 52",
      ground,
      1.3,
    ) +
    shape(head, main) +
    path("M33 21L38 19L37 23Z", accent) +
    circle(46, 15, 1.4, ground) +
    // A crown over the head.
    path("M41 6L40 -1L44 2L47 -4L50 2L54 -1L53 6Z", main) +
    // Talons gripping the foot of the shield.
    line("M34 90L30 96M34 90L36 97M66 90L70 96M66 90L64 97", main, 3)
  );
}

// --- Rennes: two ermines rampant facing each other, a ball between them --------

function ermines({ main, ground }: Ink): string {
  const one: OutlinePoint[] = [
    [36, 26],
    [30, 18],
    [24, 16, 1],
    [27, 22],
    [30, 30],
    [28, 46],
    [30, 62],
    [26, 76],
    [28, 92, 1],
    [34, 92, 1],
    [34, 78],
    [40, 68],
    [44, 80],
    [44, 92, 1],
    [49, 92, 1],
    [47, 66],
    [44, 50],
    [44, 36],
    [48, 30],
    [44, 22],
    [40, 20],
  ];
  const tail = limb([
    [30, 60, 6],
    [18, 52, 5],
    [14, 38, 4],
    [20, 28, 3],
  ]);
  const paw = limb([
    [42, 38, 5],
    [48, 30, 4],
  ]);
  return (
    path(tail, main) +
    shape(one, main) +
    path(paw, main) +
    `<g transform="translate(100 0) scale(-1 1)">${path(tail, main)}${shape(one, main)}${path(paw, main)}</g>` +
    circle(50, 18, 6, main) +
    circle(38, 24, 1.3, ground) +
    circle(62, 24, 1.3, ground)
  );
}

// --- Monaco: the princely crown --------------------------------------------

function princelyCrown({ main, accent, ground }: Ink): string {
  // A red cap under three arches, a jewelled band, fleurons on the rim,
  // and an orb with a cross on top.
  const fleuron = (x: number) =>
    path(`M${x} 56L${x + 4} 62L${x} 68L${x - 4} 62Z`, main) + circle(x, 54, 2.6, main);
  return (
    path("M16 66Q20 34 50 30Q80 34 84 66Z", accent) +
    line("M18 66Q22 38 50 31M82 66Q78 38 50 31M50 66V31", main, 4) +
    [30, 40, 60, 70]
      .map((x) => circle(x, x < 50 ? 44 - (x - 30) * 0.4 : 44 - (70 - x) * 0.4, 2.2, main))
      .join("") +
    [18, 34, 50, 66, 82].map(fleuron).join("") +
    path("M12 68H88V84H12Z", main) +
    circle(26, 76, 3, accent) +
    path("M47 72H53V80H47Z", ground) +
    circle(74, 76, 3, accent) +
    circle(50, 25, 6, main) +
    path("M48 6H52V19H48ZM44 10H56V14H44Z", main)
  );
}

// --- Strasbourg: the stork and the cathedral's spire --------------------------

function stork({ main, accent, ground }: Ink): string {
  // Facing right: the body low on the left, the neck in an S, the long beak.
  const neck = limb([
    [38, 70, 13],
    [33, 54, 10],
    [38, 38, 9],
    [50, 27, 8],
    [60, 22, 7],
  ]);
  const head: OutlinePoint[] = [
    [52, 18],
    [60, 12],
    [68, 15],
    [71, 21],
    [64, 27],
    [55, 25],
  ];
  const body: OutlinePoint[] = [
    [32, 60],
    [50, 60],
    [60, 72],
    [56, 88],
    [42, 98, 1],
    [30, 95],
    [16, 86],
    [8, 72, 1],
    [20, 74],
    [26, 66],
  ];
  return (
    shape(body, main) +
    path(neck, main) +
    shape(head, main) +
    path("M68 17L99 42L66 25Z", accent) +
    // The dark flight feathers along the wing, and the eye.
    line("M16 80Q30 78 46 66M22 88Q36 86 50 74M30 94Q42 92 54 82", ground, 2.4) +
    path("M60 17Q63 15 66 17Q63 19 60 17Z", ground)
  );
}

function cathedralSpire({ main, ground }: Ink): string {
  return (
    // A single tall spire over a tower and a gothic front.
    path("M50 1L54 24H46Z", main) +
    path("M42 24H58V50H42Z", main) +
    path("M26 50H74V98H26Z", main) +
    path("M40 24L42 16L44 24ZM56 24L58 16L60 24Z", main) +
    path(
      "M47 30H53V44H47ZM32 62Q35 56 38 62V80H32ZM62 62Q65 56 68 62V80H62ZM44 66Q50 56 56 66V98H44Z",
      ground,
    ) +
    circle(50, 56, 4, ground)
  );
}

// --- Toulouse: a tower of the city's arms --------------------------------------

function cityTower({ main, ground }: Ink): string {
  return path("M28 98V46H36V32L50 14L64 32V46H72V98Z", main) + path("M44 98V82Q50 72 56 82V98Z", ground);
}

/** A compact fleur-de-lis for placements under about 12 units, where the
 *  full drawing's curves are below a pixel: one short path. */
function fleurSimple({ main }: Ink): string {
  return path(
    "M50 4L58 28L55 52H45L42 28ZM55 50C60 30 82 26 90 42C82 38 70 40 60 58ZM45 50C40 30 18 26 10 42C18 38 30 40 40 58ZM28 56H72V64H28ZM44 64L50 86L56 64Z",
    main,
  );
}

export const LIGUE_1_SYMBOLS = {
  "fleur-de-lis": fleurDeLis,
  "fleur-simple": fleurSimple,
  /** Strasbourg's stork, facing right, with its long beak. */
  stork,
  /** The single spire of Strasbourg's cathedral over its gothic front. */
  "cathedral-spire": cathedralSpire,
  /** A tower of Toulouse's arms. */
  "city-tower": cityTower,
  /** Monaco's princely crown: arches over a red cap, a jewelled band, orb and cross. */
  "princely-crown": princelyCrown,
  /** Brittany's ermine spot. */
  ermine,
  /** Auxerre's white cross with notched arms. */
  "auxerre-cross": auxerreCross,
  /** A belfry tower (Lens). */
  belfry,
  /** The Eiffel Tower (PSG, Paris FC). */
  eiffel,
  /** The Occitan cross (Toulouse). */
  "occitan-cross": occitanCross,
  /** Lille's mastiff, the dogue, in profile facing right. */
  mastiff,
  /** Lorient's hake, the merlu, facing left. */
  hake,
  /** Le Havre's crowned salamander, facing left. */
  salamander,
  "salamander-lite": (ink: Ink) => salamander(ink, true),
  /** Le Mans's horse's head, facing right. */
  "horse-head": horseHead,
  /** Nice's eagle: wings and crowned head round a shield the crest draws. */
  "eagle-supporter": eagleSupporter,
  /** Rennes's two ermines rampant with a ball between them. */
  ermines,
} satisfies Record<string, Draw>;
