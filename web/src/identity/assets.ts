// Where a club's crest comes from, at build time. The one place that knows
// about files: ClubCrest and LeagueMark only ask for "the crest of this club
// at this size" and get back an image address, or SVG to write into the page.
//
// Asset-agnostic on purpose. The crests are TableTalk's own drawings today.
// If official crests are licensed later, put each one in src/identity/crests/
// under the same name (<slug>.svg, or .png/.webp at 240 x 240 or larger) and
// nothing else changes: components, pages and layouts stay as they are.
//
// Supplied crests: artwork the site's owner chose as a club's full crest
// (src/identity/supplied/crests/<slug>, described in supplied.ts) takes the
// place of TableTalk's full crest. At 24 px and below the club's own small
// SVG crest is still used, unless a supplied <slug>-small file exists (every
// Premier League club has one, made from the same image, so the club looks
// the same at every size). Two files per club at most: a page asks for the
// same address wherever a club appears at the same variant, so it is
// downloaded once and then cached.
//
// Theme variants (generic, for crests and marks alike): a file may have
// <base>-dark beside it, shown on the dark themes, and <base>-light, shown on
// the light themes, each a contrast adaptation of the same artwork described
// in supplied.ts. themeFiles() turns a source into one file per theme kind;
// where the two differ, ClubCrest and LeagueMark write both and identity.css
// shows the one for the theme (the hidden one is lazy, so never fetched).
// Today: Juventus and Venezia (dark), Lazio (light), Ligue 1's mark (dark).
//
// What a build may use is decided before this module runs (chosen-artwork.ts,
// swapped by art-mode.ts):
//   private build   everything, exactly as approved; the lookup order below.
//   public build    only files authorised for publication. Any club or
//                   competition without one shows its neutral badge.
//   preview build   everything, with badges for what publication.ts switches
//                   off: how the owner looks at a change first.
// Public and preview builds take artwork from the one collection chosen in
// publication.ts and never fill a gap from the other. This is the only place
// that chooses, so a switch applies wherever a crest or mark appears.
//
// League marks come from one of three places, first match wins:
//   1. src/identity/licensed/marks/  genuinely official or licensed files
//                                    (none today; see the README there)
//   2. src/identity/supplied/marks/  artwork supplied by the site's owner
//                                    (supplied.ts: what it is, resemblance)
//   3. src/identity/marks/           TableTalk's own marks (make-crests.mjs,
//                                    which clears that folder of anything it
//                                    doesn't make, hence the separate folders)
// Each is <league-slug>.svg/.png/.webp, with an optional <league-slug>-dark
// file shown on dark themes instead (identity.css switches them).
//
// Files are imported through Vite, so they are copied to /_astro/ with a
// content hash in the name and cached for a year (public/_headers). Vite
// would normally write small files into the page as data: addresses instead;
// astro.config.mjs turns that off for this folder so every crest is fetched
// once and then comes from the cache on every page.
import { BADGES, BADGES_RAW } from "./badge-files.ts";
import { unknownBadge } from "./badge-shape.ts";
import { CHOSEN } from "./chosen-artwork.ts";
import { europeanBadge } from "./european-clubs.ts";
import type { CrestVariant } from "./sizes.ts";

const URLS = CHOSEN.urls;
const PRIVATE = CHOSEN.mode === "private";

export { CREST_MIN, MARK_MIN, SMALL_MAX, variantFor, type CrestVariant } from "./sizes.ts";

/** A file and its optional theme variants. `darkSrc` is shown on the dark
 *  themes instead of `src`, `lightSrc` on the light themes (contrast
 *  adaptations of the same artwork, <base>-dark and <base>-light beside the
 *  file; identity.css switches them). */
export interface ThemedFile {
  src: string;
  darkSrc?: string;
  lightSrc?: string;
  /** A neutral badge's reversed version, for a club's own band. */
  onSrc?: string;
}

/** The file for the light themes and the file for the dark themes. They are
 *  the same file unless the artwork has a variant: then a page writes both
 *  (ClubCrest, LeagueMark) and each visitor fetches only the visible one. */
export function themeFiles(
  file: ThemedFile,
  on?: "dark" | "light",
): { light: string; dark: string; pair: boolean } {
  if (on === "dark" && file.onSrc) return { light: file.onSrc, dark: file.onSrc, pair: false };
  const light = file.lightSrc ?? file.src;
  const dark = file.darkSrc ?? file.src;
  return { light, dark, pair: light !== dark };
}

/** A file's theme variants, where they exist beside it. */
function withVariants(folder: Folder, base: string, src: string): ThemedFile {
  const darkSrc = fileUrl(folder, `${base}-dark`);
  const lightSrc = fileUrl(folder, `${base}-light`);
  return { src, ...(darkSrc ? { darkSrc } : {}), ...(lightSrc ? { lightSrc } : {}) };
}

export type CrestSource =
  /** A file, shown with <img src>, with its theme variants (ThemedFile). */
  | ({ kind: "file" } & ThemedFile)
  /** No file: the fallback crest, written into the page. */
  | { kind: "fallback"; svg: string };

/** A neutral badge's two files, if the registry knows the club or competition. */
function badge(slug: string): ThemedFile | undefined {
  const src = BADGES[`./badges/${slug}.svg`];
  const onSrc = BADGES[`./badges/${slug}-on.svg`];
  return src && onSrc ? { src, onSrc } : undefined;
}

const EXTENSIONS = ["svg", "png", "webp"] as const;

type Folder = "crests" | "marks" | "licensed/marks" | "supplied/marks" | "supplied/crests";

function fileUrl(folder: Folder, base: string): string | undefined {
  for (const ext of EXTENSIONS) {
    const url = URLS[`./${folder}/${base}.${ext}`];
    if (url) return url;
  }
  return undefined;
}

const warned = new Set<string>();

/** Say once per build that a club has no crest yet. In GitHub Actions the
 *  message becomes a warning on the run's summary page. Never fails the build. */
function warnMissing(slug: string, name: string): void {
  if (warned.has(slug)) return;
  warned.add(slug);
  const text = `no crest for "${name}" (${slug}): using the fallback crest. Add the club to src/identity/clubs/ and run node scripts/make-crests.mjs.`;
  console.warn(process.env["GITHUB_ACTIONS"] ? `::warning::${text}` : `[tabletalk] ${text}`);
}

/** A club's artwork outside a private build, from the chosen collection only;
 *  undefined if it is switched off or this build has no file for it. */
function chosenCrest(slug: string, base: string): ThemedFile | undefined {
  if (CHOSEN.neutral.all || CHOSEN.neutral.clubs.includes(slug)) return undefined;
  const folder = CHOSEN.collection === "supplied" ? "supplied/crests" : "crests";
  const src = fileUrl(folder, base);
  return src ? withVariants(folder, base, src) : undefined;
}

/** The crest to show for a club. A club with no file gets the fallback crest
 *  (its initials in grey) and a build warning; the build carries on. */
export function crestSource(slug: string, name: string, variant: CrestVariant): CrestSource {
  const base = variant === "small" ? `${slug}-small` : slug;
  if (!PRIVATE) {
    const file = chosenCrest(slug, base) ?? badge(slug);
    if (file) return { kind: "file", ...file };
    const guest = europeanBadge(slug);
    if (guest) return { kind: "fallback", svg: guest };
    warnMissing(slug, name);
    return { kind: "fallback", svg: unknownBadge(name) };
  }
  // Supplied artwork first, then TableTalk's own file for this size; a club
  // with only a full crest (an official file, say) uses it at every size.
  // Theme variants, if any, sit beside whichever file was chosen.
  const candidates: readonly [Folder, string][] = [
    ["supplied/crests", base],
    ["crests", base],
    ["supplied/crests", slug],
    ["crests", slug],
  ];
  for (const [folder, file] of candidates) {
    const src = fileUrl(folder, file);
    if (!src) continue;
    return { kind: "file", ...withVariants(folder, file, src) };
  }
  const guest = europeanBadge(slug);
  if (guest) return { kind: "fallback", svg: guest };
  warnMissing(slug, name);
  return { kind: "fallback", svg: CHOSEN.fallback?.(slug, name, variant) ?? unknownBadge(name) };
}

/** The crest's SVG markup, for writing straight into a page (the team-page
 *  hero: no extra request before it paints). Undefined if the club's crest
 *  isn't an SVG of ours (a supplied or official image file): use crestSource
 *  instead. `on`: the background, for a neutral badge's reversed version. */
export function crestInline(slug: string, name: string, on?: "dark" | "light"): string | undefined {
  if (!PRIVATE) {
    if (chosenCrest(slug, slug)) return undefined;
    const raw = BADGES_RAW[`./badges/${slug}${on === "dark" ? "-on" : ""}.svg`];
    if (raw) return raw.trim();
    const source = crestSource(slug, name, "full");
    return source.kind === "fallback" ? source.svg : undefined;
  }
  // A supplied full crest is an image file: never write TableTalk's SVG instead.
  if (fileUrl("supplied/crests", slug)) return undefined;
  const raw = CHOSEN.raw[`./crests/${slug}.svg`];
  if (raw) return raw.trim();
  const source = crestSource(slug, name, "full");
  return source.kind === "fallback" ? source.svg : undefined;
}

/**
 * An SVG document as an element for the page: drawn at `size` px, and either
 * hidden from screen readers (decorative, the usual case: the club's name is
 * written next to it) or announced as one image with `label`.
 */
export function svgElement(svg: string, size: number, cls: string, label?: string): string {
  const a11y = label
    ? `role="img" aria-label="${label.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"`
    : `aria-hidden="true"`;
  return svg
    .replace(/ width="\d+" height="\d+"/, ` width="${size}" height="${size}"`)
    .replace("<svg ", `<svg class="${cls}" ${a11y} focusable="false" `);
}

/** Where a league mark's file came from. */
export type MarkSource = "licensed" | "supplied" | "generated" | "badge";

export interface LeagueMarkFile extends ThemedFile {
  source: MarkSource;
}

const MARK_FOLDERS: readonly [MarkSource, Folder][] = [
  ["licensed", "licensed/marks"],
  ["supplied", "supplied/marks"],
  ["generated", "marks"],
];

/** A league's mark. In a private build: a licensed file, else supplied artwork,
 *  else TableTalk's own mark; undefined for a league with none. Otherwise the
 *  chosen collection's file, or the league's neutral badge. (The approved Serie
 *  A mark is TableTalk's own in both collections: artwork-policy.ts.) */
export function leagueMark(leagueSlug: string): LeagueMarkFile | undefined {
  const off = CHOSEN.neutral.all || CHOSEN.neutral.competitions.includes(leagueSlug);
  const suppliedHere = CHOSEN.collection === "supplied" && leagueSlug !== "serie-a";
  const folders = PRIVATE
    ? MARK_FOLDERS
    : off
      ? []
      : MARK_FOLDERS.filter(([source]) => source === (suppliedHere ? "supplied" : "generated"));
  for (const [source, folder] of folders) {
    const src = fileUrl(folder, leagueSlug);
    if (!src) continue;
    return { source, ...withVariants(folder, leagueSlug, src) };
  }
  const file = badge(leagueSlug);
  return file ? { source: "badge", ...file } : undefined;
}

/** The address of a league's default mark file (see leagueMark, themeFiles). */
export function leagueMarkUrl(leagueSlug: string): string | undefined {
  return leagueMark(leagueSlug)?.src;
}
