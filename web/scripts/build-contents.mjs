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
//   3. /_astro/: CSS, JavaScript, WOFF2 fonts and TableTalk's own crest and
//      mark SVGs, byte for byte. A private build may also have the owner's
//      supplied artwork, byte for byte.
//   4. Nothing hidden inside a file: no picture under another file type, no
//      picture written into text (data: addresses, long encoded runs), no
//      <image> in a drawing.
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

const WEB = fileURLToPath(new URL("..", import.meta.url));
const MANIFEST = join(WEB, "scripts/static-files.json");
const TEXT = new Set([".html", ".css", ".js", ".json", ".svg", ".txt", ".xml", ".webmanifest"]);
/** Built from data or settings, so their text changes; everything else fixed is fingerprinted. */
const GENERATED = new Set(["robots.txt", "sitemap.xml", "_headers"]);

const leagues = LEAGUES.map((l) => l.slug).join("|");
const PAGES = new RegExp(
  `^(404\\.html|(?:(?:about|methodology|track-record|(?:${leagues})(?:/[a-z0-9-]+)?)/)?index\\.html)$`,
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
 *   statics?: Map<string, string>, own?: Set<string>, supplied?: Set<string> }} options
 *   allowTestPage: the browser tests' own build. The rest: what is expected
 *   (default: from this repository).
 */
export function checkContents(
  dir,
  {
    mode,
    allowTestPage = false,
    statics = staticFiles(),
    own = identityFiles(WEB, ["crests", "marks"]),
    supplied = identityFiles(WEB, ["supplied"]),
  },
) {
  const problems = [];
  for (const path of files(dir)) {
    const name = relative(dir, path).replaceAll("\\", "/");
    const extension = extname(name).toLowerCase();
    const bytes = readFileSync(path);
    const kind = sniff(bytes);

    if (extension === ".html") {
      const text = bytes.toString("utf8");
      if (TEST_PAGES.test(name)) {
        if (!allowTestPage) problems.push(`${name}: a test-only page in a real build`);
      } else if (!PAGES.test(name)) problems.push(`${name}: not one of the site's pages`);
      if (!text.includes('http-equiv="content-security-policy"'))
        problems.push(`${name}: not a page this site built (no Content Security Policy)`);
      if (mode === "private" && !text.includes(`name="${PRIVATE_MARKER}"`))
        problems.push(`${name}: a page of a private build without the private marker`);
    } else if (name.startsWith("_astro/")) {
      if (extension === ".svg") {
        const hash = fingerprint(name, bytes);
        if (!own.has(hash) && !(mode === "private" && supplied.has(hash)))
          problems.push(`${name}: a drawing that isn't one of TableTalk's crests or marks`);
      } else if (extension === ".woff2") {
        if (bytes.subarray(0, 4).toString("latin1") !== "wOF2") problems.push(`${name}: not a WOFF2 font`);
      } else if (extension !== ".css" && extension !== ".js") {
        if (!(mode === "private" && supplied.has(fingerprint(name, bytes))))
          problems.push(`${name}: not expected in a ${mode} build${kind ? ` (a ${kind} file)` : ""}`);
      } else if (kind) problems.push(`${name}: a ${kind} file named ${extension}`);
    } else if (statics.has(name)) {
      if (statics.get(name) !== fingerprint(name, bytes))
        problems.push(
          `${name}: not the file in scripts/static-files.json (changed on purpose? node scripts/build-contents.mjs --update <file>)`,
        );
    } else if (!GENERATED.has(name))
      problems.push(`${name}: not expected in a build${kind ? ` (a ${kind} file)` : ""}`);
    else if (kind) problems.push(`${name}: a ${kind} file named ${name}`);

    if (TEXT.has(extension) || GENERATED.has(name)) problems.push(...hidden(name, bytes.toString("utf8")));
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
