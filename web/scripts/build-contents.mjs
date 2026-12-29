// What a finished build may contain: an allowlist, judged by content.
//
// check-build.mjs looks for known private files (by fingerprint and name).
// That misses anything it doesn't know: a crest saved again as a JPEG, a
// photograph written into a stylesheet, a review document copied in by
// mistake. So this asks the opposite question: is every file one that the
// site is meant to have? Anything else is refused, whatever it is called.
//
//   1. Pages: only the site's own addresses, and only pages Astro built
//      (they carry the site's Content Security Policy). The test-only pages
//      are refused in every real build, public or private.
//   2. Fixed files (icons, share images, font licences, the manifest): the
//      exact files listed, by fingerprint, in static-files.json.
//   3. /_astro/: CSS, JavaScript, WOFF2 fonts and pictures, byte for byte.
//      In a public build the pictures are the neutral badges and artwork
//      that is both authorised and not switched off. That is worked out here
//      from publication.ts and authorised-artwork.json, not taken from the
//      build, so a mistake in one of the two is caught by the other. A
//      private or preview build may have all the artwork. Every build may
//      have the decorative scenes in src/art/scenes/authorised.json.
//   4. Nothing hidden inside a file: no picture under another file type, no
//      picture written into text (data: addresses, long encoded runs), no
//      <image> in a drawing, and in a public build no crest or mark drawing
//      written into a page, stylesheet or script.
//   5. A private build says so on every page (PRIVATE_MARKER), as the deploy
//      job refuses it by that mark.
//
// Guards against mistakes, not against someone with write access to this
// repository who sets out to get round it.
//
// After changing a file in public/ on purpose, look at it, then authorise it
// by name: node scripts/build-contents.mjs --update share/la-liga.png
// Files not named are reported and left alone, so nothing is let in unseen.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { LEAGUES } from "../src/data/leagues.ts";
import { PRIVATE_MARKER } from "../src/identity/art-mode.ts";
import { PUBLICATION } from "../src/identity/publication.ts";

const WEB = fileURLToPath(new URL("..", import.meta.url));
const MANIFEST = join(WEB, "scripts/static-files.json");
const TEXT = new Set([".html", ".css", ".js", ".json", ".svg", ".txt", ".xml", ".webmanifest"]);
/** Built from data or settings, so their text changes; everything else fixed is fingerprinted. */
const GENERATED = new Set(["robots.txt", "sitemap.xml", "_headers"]);

const leagues = LEAGUES.map((l) => l.slug).join("|");
// champions-league/: one page, no team or matches pages under it (src/data/champions-league.ts).
const PAGES = new RegExp(
  `^(404\\.html|(?:(?:about|methodology|track-record|champions-league|(?:${leagues})(?:/[a-z0-9-]+)?)/)?index\\.html)$`,
);
const TEST_PAGES = /^identity-check\/[a-z0-9-]+(?:\/[a-z0-9-]+)?\/index\.html$/;
/** Letters, digits and base64 or hex signs without a break: an encoded file, never prose or code. */
const ENCODED = /[A-Za-z0-9+/=_-]{400,}/;

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

/** A file's fingerprint. Text is compared with Unix line endings, as a
 *  Windows checkout has others. */
export function fingerprint(name, bytes) {
  return sha256(
    TEXT.has(extname(name).toLowerCase()) ? bytes.toString("utf8").replaceAll("\r\n", "\n") : bytes,
  );
}

/** What a file is by its first bytes, whatever its name: "WebP", "PNG", ... or null. */
export function sniff(bytes) {
  const ascii = (from, to) => bytes.subarray(from, to).toString("latin1");
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "WebP";
  if (ascii(1, 4) === "PNG" && bytes[0] === 0x89) return "PNG";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "JPEG";
  if (/^GIF8[79]a/.test(ascii(0, 6))) return "GIF";
  if (ascii(4, 8) === "ftyp") return "AVIF, HEIC or video";
  if (/^(II\*\0|MM\0\*)/.test(ascii(0, 4))) return "TIFF";
  if (ascii(0, 2) === "BM") return "BMP";
  if (ascii(0, 4) === "\0\0\x01\0") return "ICO";
  if (ascii(0, 5) === "%PDF-") return "PDF";
  if (ascii(0, 2) === "PK") return "ZIP or Office";
  return null;
}

/** The fingerprints of the files in some folders under src/identity/. */
function identityFiles(web, folders) {
  const hashes = new Set();
  for (const folder of folders) {
    const dir = join(web, "src/identity", folder);
    if (!existsSync(dir)) continue;
    for (const path of files(dir))
      if (!path.endsWith(".md")) hashes.add(fingerprint(path, readFileSync(path)));
  }
  return hashes;
}

/** A path in src/identity -> the club or competition it belongs to ("crests/lazio"). */
const owner = (path) =>
  path.replace(/^.*?(crests|marks)\//, "$1/").replace(/(-small)?(-dark|-light)?\.\w+$/, "");

/**
 * The artwork a public build may have, as fingerprint -> path, worked out from
 * the two files alone. Deliberately not artwork-policy.ts's answer: this is
 * the check on it. Anything doubtful is left out, so the check refuses it.
 * @param {{ publication?: import("../src/identity/artwork-policy.ts").Publication,
 *   registry?: import("../src/identity/artwork-policy.ts").Registry,
 *   approved?: ReadonlyMap<string, string>, today?: string }} [from]  (tests pass made-up artwork)
 * @returns {Map<string, string>}
 */
export function publishable({
  publication = PUBLICATION,
  registry = JSON.parse(readFileSync(join(WEB, "src/identity/authorised-artwork.json"), "utf8")),
  approved = approvedArtwork(),
  today = new Date().toISOString().slice(0, 10),
} = {}) {
  const allowed = new Map();
  if (publication.allNeutral !== false) return allowed;
  for (const [entries, off, folder] of [
    [registry.clubs, publication.neutralClubs, "crests"],
    [registry.competitions, publication.neutralCompetitions, "marks"],
  ]) {
    for (const [slug, entry] of Object.entries(entries)) {
      const current = entry.from <= today && (entry.until === undefined || today <= entry.until);
      if (off.includes(slug) || !current || entry.collection !== publication.collection) continue;
      for (const [path, hash] of Object.entries(entry.files))
        if (approved.get(path) === hash && owner(path) === `${folder}/${slug}`) allowed.set(hash, path);
    }
  }
  return allowed;
}

/** The decorative scene images any build may have: fingerprint -> file name. */
export function authorisedScenes() {
  const { files: listed } = JSON.parse(readFileSync(join(WEB, "src/art/scenes/authorised.json"), "utf8"));
  return new Map(Object.entries(listed).map(([name, hash]) => [hash, name]));
}

/** Every approved artwork file: path in src/identity -> fingerprint. */
export function approvedArtwork() {
  const { files: listed } = JSON.parse(
    readFileSync(join(WEB, "tests/fixtures/approved-crests.json"), "utf8"),
  );
  return new Map(
    Object.entries(listed).map(([name, hash]) => [name.includes("/") ? name : `crests/${name}`, hash]),
  );
}

/** Long outlines in an SVG or a page: what makes one drawing different from another. */
const outlines = (text) => [...text.matchAll(/[Mm]-?[\d.][-\d.,\sA-Za-z]{58,}/g)].map(([d]) => d.trim());

/** The outlines of TableTalk's crest and mark drawings that aren't permitted:
 *  outline -> path. Outlines a badge has too (a letter, say) don't count. */
export function drawingOutlines(web = WEB, allowed = new Map()) {
  const read = (folder) => {
    const dir = join(web, "src/identity", folder);
    return existsSync(dir)
      ? files(dir)
          .filter((path) => path.endsWith(".svg"))
          .map((path) => [path, readFileSync(path)])
      : [];
  };
  const shared = new Set(read("badges").flatMap(([, bytes]) => outlines(bytes.toString("utf8"))));
  const found = new Map();
  for (const folder of ["crests", "marks"])
    for (const [path, bytes] of read(folder)) {
      if (allowed.has(fingerprint(path, bytes))) continue;
      const name = relative(join(web, "src/identity"), path).replaceAll("\\", "/");
      for (const d of outlines(bytes.toString("utf8"))) if (!shared.has(d)) found.set(d, name);
    }
  return found;
}

/** The fixed files and their fingerprints (static-files.json). */
export function staticFiles() {
  return new Map(Object.entries(JSON.parse(readFileSync(MANIFEST, "utf8")).files));
}

/** Pictures and encoded files hidden inside a text file. */
function hidden(name, text) {
  const problems = [];
  const data = /data:(?:image\/(?!svg\+xml)[\w.+-]+|application\/[\w.+-]+)/i.exec(text);
  if (data) problems.push(`${name}: has a file written into it (${data[0]})`);
  else if (ENCODED.test(text)) problems.push(`${name}: has a long encoded run in it (a hidden file?)`);
  if (/<(?:image|foreignObject)\b/i.test(text)) problems.push(`${name}: has a picture inside a drawing`);
  return problems;
}

/**
 * Everything in a finished build that shouldn't be there, as readable lines.
 * @param {string} dir
 * @param {{ mode: import("../src/identity/art-mode.ts").ArtMode, allowTestPage?: boolean,
 *   statics?: Map<string, string>, own?: Set<string>, supplied?: Set<string>,
 *   scenes?: Map<string, string>, allowed?: Map<string, string>, refused?: Map<string, string>, drawings?: Map<string, string> }} options
 *   allowTestPage: the browser tests' own build. The rest: what is expected
 *   (default: from this repository). own: the drawings this mode may have.
 *   scenes: the decorative images every mode may have.
 *   allowed: artwork a public build may have besides; refused: known artwork
 *   by fingerprint, to say whose it is; drawings: outlines not to be found.
 */
export function checkContents(
  dir,
  {
    mode,
    allowTestPage = false,
    statics = staticFiles(),
    own = identityFiles(WEB, mode === "public" ? ["badges"] : ["badges", "crests", "marks"]),
    supplied = identityFiles(WEB, ["supplied"]),
    scenes = authorisedScenes(),
    allowed = mode === "public" ? publishable() : new Map(),
    refused = new Map([...approvedArtwork()].map(([path, hash]) => [hash, path])),
    drawings = mode === "public" ? drawingOutlines(WEB, allowed) : new Map(),
  },
) {
  const everything = mode !== "public";
  const problems = [];
  for (const path of files(dir)) {
    const name = relative(dir, path).replaceAll("\\", "/");
    const extension = extname(name).toLowerCase();
    const bytes = readFileSync(path);
    const kind = sniff(bytes);
    const hash = fingerprint(name, bytes);
    const artwork = allowed.has(hash);
    const whose = refused.get(hash);
    // Known artwork that isn't permitted, wherever it is and whatever it is called.
    if (!everything && whose && !artwork)
      problems.push(`${name}: artwork that may not be published (${whose})`);

    if (extension === ".html") {
      const text = bytes.toString("utf8");
      if (TEST_PAGES.test(name)) {
        if (!allowTestPage) problems.push(`${name}: a test-only page in a real build`);
      } else if (!PAGES.test(name)) problems.push(`${name}: not one of the site's pages`);
      if (!text.includes('http-equiv="content-security-policy"'))
        problems.push(`${name}: not a page this site built (no Content Security Policy)`);
      if (everything && !text.includes(`name="${PRIVATE_MARKER}"`))
        problems.push(`${name}: a page of a private build without the private marker`);
    } else if (name.startsWith("_astro/")) {
      if (extension === ".svg") {
        if (!own.has(hash) && !artwork && !(everything && supplied.has(hash)))
          problems.push(`${name}: a drawing that isn't one of TableTalk's crests or marks`);
      } else if (extension === ".woff2") {
        if (bytes.subarray(0, 4).toString("latin1") !== "wOF2") problems.push(`${name}: not a WOFF2 font`);
      } else if (extension !== ".css" && extension !== ".js") {
        if (!artwork && !scenes.has(hash) && !(everything && supplied.has(hash)))
          problems.push(`${name}: not expected in a ${mode} build${kind ? ` (a ${kind} file)` : ""}`);
      } else if (kind) problems.push(`${name}: a ${kind} file named ${extension}`);
    } else if (statics.has(name)) {
      if (statics.get(name) !== hash)
        problems.push(
          `${name}: not the file in scripts/static-files.json (changed on purpose? node scripts/build-contents.mjs --update <file>)`,
        );
    } else if (!GENERATED.has(name))
      problems.push(`${name}: not expected in a build${kind ? ` (a ${kind} file)` : ""}`);
    else if (kind) problems.push(`${name}: a ${kind} file named ${name}`);

    if (TEXT.has(extension) || GENERATED.has(name)) {
      const text = bytes.toString("utf8");
      problems.push(...hidden(name, text));
      // Plain, or written for an address (%20 for a space) as in a CSS url().
      if (drawings.size > 0 && !artwork) {
        const plain = text.includes("%20") ? text.replaceAll("%20", " ") : text;
        const found = new Set(outlines(plain).flatMap((d) => drawings.get(d) ?? []));
        for (const path of found)
          problems.push(`${name}: has a drawing written into it that may not be published (${path})`);
      }
    }
  }
  return problems;
}

/**
 * The list of fixed files after authorising `named`, and what is still not
 * authorised. Only named files change: a new, changed or removed file that
 * isn't named is reported, never accepted.
 * @param {Map<string, string>} listed @param {Map<string, string>} actual @param {string[]} named
 */
export function authorise(listed, actual, named) {
  const next = new Map(listed);
  const pending = [];
  for (const name of [...new Set([...listed.keys(), ...actual.keys()])].sort()) {
    if (listed.get(name) === actual.get(name)) continue;
    const change = !listed.has(name) ? "new" : actual.has(name) ? "changed" : "removed";
    if (!named.includes(name)) pending.push(`${change}: ${name}`);
    else if (actual.has(name)) next.set(name, actual.get(name) ?? "");
    else next.delete(name);
  }
  return { next: new Map([...next].sort(([a], [b]) => (a < b ? -1 : 1))), pending };
}

/** The fixed files in public/ as they are now, by fingerprint. */
export function publicFiles(root = join(WEB, "public")) {
  return new Map(
    files(root)
      .map((path) => /** @type {const} */ ([relative(root, path).replaceAll("\\", "/"), path]))
      .filter(([name]) => !GENERATED.has(name))
      .map(([name, path]) => [name, fingerprint(name, readFileSync(path))]),
  );
}

// Run from the command line: authorise the named files.
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === "--update") {
  const named = process.argv.slice(3);
  const { next, pending } = authorise(staticFiles(), publicFiles(), named);
  const about = JSON.parse(readFileSync(MANIFEST, "utf8")).about;
  if (named.length > 0)
    writeFileSync(MANIFEST, `${JSON.stringify({ about, files: Object.fromEntries(next) }, null, 2)}\n`);
  for (const change of pending) console.log(`[build-contents] not authorised, ${change}`);
  console.log(
    `[build-contents] ${next.size} fixed files listed${named.length > 0 ? `; authorised: ${named.join(", ")}` : ". Nothing changed: name the files to authorise"}`,
  );
}
