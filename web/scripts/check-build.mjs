// Checks on a finished build (run by `npm run build` after `astro build`).
//
//   1. No local address anywhere in the built files ("localhost",
//      "127.0.0.1"), e.g. a canonical link made from a local preview URL.
//      Only HTML was asked for; CSS, JavaScript and other text files are
//      checked too, since a local address in them would be just as wrong.
//   2. Fonts: WOFF2 only, and only the Latin and Latin Extended subsets
//      (see src/styles/fonts.css).
//   3. Response headers (public/_headers, read by Cloudflare): the file is
//      there, every line in it is "Name: value" or "! Name", and every
//      planned line is in its rule. Then, the way Cloudflare
//      combines rules (every matching rule adds its headers; a header set
//      twice gets both values joined with a comma; "! Name" removes it from
//      the rules before), every built file, and a page that doesn't exist
//      (the 404 page), gets each security header exactly once and exactly one
//      Cache-Control: "no-cache" for pages and other files,
//      "public, max-age=31536000, immutable" for /_astro/ (hashed names).
//      Share images (/share/) get Cross-Origin-Resource-Policy: cross-origin,
//      so other sites can show them; every other file same-origin.
//   4. Share images (src/data/share.ts): every page with a public address
//      (og:url) names an og:image, and every og:image is a PNG in the build,
//      1200 x 630, on the same site as the page.
//   5. Private artwork (decision T2, src/identity/art-mode.ts). In a public
//      build (the default, and every CI build), no file may be the owner's
//      supplied artwork: none may have the bytes of a fingerprinted supplied
//      file or of any file in the private folders on this machine (a renamed
//      copy), no hashed image may be named after one (a re-encoded copy), and
//      no page may carry the private-build marker. The test-only identity
//      check page (built only for the browser tests) may not be in it either.
//      This is the last of three safeguards; the first two keep private
//      artwork out of the build graph in the first place.
//      Looking for known files misses unknown ones, so check 7 also asks
//      whether every file is one the site is meant to have.
//   6. Crests and marks: every <img> of a crest or a mark comes from
//      ClubCrest or LeagueMark (class "crest" or "league-mark"), is a
//      same-origin /_astro/ file, is square with width and height set, at
//      least 20 px (crests) or 16 px (marks), and has an alt attribute
//      (empty when the name is written beside it).
//   7. Contents (scripts/build-contents.mjs): only the site's own pages and
//      files, judged by content, in both build modes. Refuses re-encoded or
//      embedded artwork, test-only pages, review documents and reports.
//
// Usage: node scripts/check-build.mjs [folder]   (default: dist)
// Exits with an error, listing every problem, if any check fails.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PRIVATE_MARKER, artMode, refuseUnsafeDeploy } from "../src/identity/art-mode.ts";
import { checkContents, publishable } from "./build-contents.mjs";

const WEB = fileURLToPath(new URL("..", import.meta.url));
const RASTER = new Set([".webp", ".png", ".jpg", ".jpeg", ".avif", ".gif"]);
const CREST_MIN = 20;
const MARK_MIN = 16;
// Built only for the browser tests (TABLETALK_IDENTITY_CHECK=1); never in a real build.
const TEST_PAGE = /(^|\/)identity-check\//;

const TEXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".xml", ".txt", ".svg", ".webmanifest"]);
const FONTS = new Set([".woff2", ".woff", ".ttf", ".otf", ".eot"]);
const LOCAL = /localhost|127\.0\.0\.1/;
const ALLOWED_SUBSETS = /-(latin|latin-ext)-/;

// The planned headers (docs/runbook.md, "Response headers"). deploy/check-live.sh checks the
// same values on the live site.
const SECURITY = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
};
// One day at first; a year once HTTPS on the domain is known to be stable.
const HSTS = /^max-age=(86400|31536000)$/;
const PAGE_CACHE = "no-cache";
const HASHED_CACHE = "public, max-age=31536000, immutable";
// Each rule's lines: exact text, or a pattern for the one value that may change.
const REQUIRED = {
  "/*": [
    ...Object.entries(SECURITY).map(([name, value]) => `${name}: ${value}`),
    /^Strict-Transport-Security: max-age=(86400|31536000)$/,
    `Cache-Control: ${PAGE_CACHE}`,
  ],
  "/_astro/*": ["! Cache-Control", `Cache-Control: ${HASHED_CACHE}`],
  "/share/*": ["! Cross-Origin-Resource-Policy", "Cross-Origin-Resource-Policy: cross-origin"],
};
// Stands for any address with no file: Cloudflare answers with 404.html.
const MISSING = "/no-such-page/";
const SHARE_SIZE = { width: 1200, height: 630 };
const PNG_SIGNATURE = "89504e470d0a1a0a";

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

/** A _headers file: its rules in order ({ pattern, lines, set: [[name, value]], detach: [name] }),
 *  and every indented line that is neither "Name: value" nor "! Name" (or comes before any rule). */
export function parseHeaders(text) {
  const rules = [];
  const malformed = [];
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === "" || raw.trim().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      rules.push({ pattern: raw.trim(), lines: [], set: [], detach: [] });
      continue;
    }
    const rule = rules.at(-1);
    const line = raw.trim();
    const detach = /^!\s+([A-Za-z0-9-]+)$/.exec(line);
    const set = /^([A-Za-z0-9-]+):\s*(\S.*)$/.exec(line);
    if (!rule || (!detach && !set)) {
      malformed.push(rule ? `${rule.pattern}: "${line}"` : `before any rule: "${line}"`);
      continue;
    }
    rule.lines.push(line);
    if (detach) rule.detach.push(detach[1].toLowerCase());
    else if (set) rule.set.push([set[1].toLowerCase(), set[2].trim()]);
  }
  return { rules, malformed };
}

/** Whether a path pattern ("*" any characters, ":name" any but "/") matches a path. */
function matches(pattern, path) {
  const source = pattern
    .split(/(\*|:[A-Za-z]\w*)/)
    .map((part) =>
      part === "*" ? ".*" : part.startsWith(":") ? "[^/]+" : part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"),
    )
    .join("");
  return new RegExp(`^${source}$`).test(path);
}

/** The headers a path gets: header name (lower case) -> every value set, in order. */
export function headersFor(rules, path) {
  const headers = new Map();
  for (const rule of rules.filter((r) => matches(r.pattern, path))) {
    for (const name of rule.detach) headers.delete(name);
    for (const [name, value] of rule.set) headers.set(name, [...(headers.get(name) ?? []), value]);
  }
  return headers;
}

/** The address each built file is served at (folders for index.html, the 404 page for any missing address). */
function urlPath(name) {
  if (name === "404.html") return MISSING;
  if (name === "index.html") return "/";
  if (name.endsWith("/index.html")) return `/${name.slice(0, -"index.html".length)}`;
  return `/${name}`;
}

function checkHeaders(dir, names) {
  const file = join(dir, "_headers");
  if (!existsSync(file)) return ["_headers: missing (public/_headers must be copied into the build)"];
  const { rules, malformed } = parseHeaders(readFileSync(file, "utf8"));
  const problems = malformed.map((line) => `_headers: not "Name: value" or "! Name", in ${line}`);
  for (const [pattern, required] of Object.entries(REQUIRED)) {
    const rule = rules.find((r) => r.pattern === pattern);
    for (const line of required) {
      const found = rule?.lines.some((l) => (typeof line === "string" ? l === line : line.test(l)));
      if (!found) problems.push(`_headers: rule ${pattern} is missing "${line}"`);
    }
  }
  const paths = [...new Set([...names.filter((n) => n !== "_headers").map(urlPath), MISSING])];
  for (const path of paths) {
    const headers = headersFor(rules, path);
    const one = (name) => {
      const values = headers.get(name.toLowerCase()) ?? [];
      return values.length === 1 ? values[0] : `${values.length} values: ${values.join(" + ")}`;
    };
    const expected = path.startsWith("/share/")
      ? { ...SECURITY, "Cross-Origin-Resource-Policy": "cross-origin" }
      : SECURITY;
    for (const [name, value] of Object.entries(expected))
      if (one(name) !== value)
        problems.push(`_headers: ${path} gets ${name} "${one(name)}", expected "${value}"`);
    if (!HSTS.test(one("Strict-Transport-Security")))
      problems.push(`_headers: ${path} gets Strict-Transport-Security "${one("Strict-Transport-Security")}"`);
    const cache = path.startsWith("/_astro/") ? HASHED_CACHE : PAGE_CACHE;
    if (one("Cache-Control") !== cache)
      problems.push(`_headers: ${path} gets Cache-Control "${one("Cache-Control")}", expected "${cache}"`);
  }
  return problems;
}

/** A PNG's width and height (from its IHDR chunk), or null if the file isn't a PNG. */
function pngSize(file) {
  const head = readFileSync(file).subarray(0, 24);
  if (head.length < 24 || head.subarray(0, 8).toString("hex") !== PNG_SIGNATURE) return null;
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

/** A meta tag's content, by property (og:...) or name (twitter:...). */
function meta(html, key) {
  const match = new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html);
  return match ? match[1] : null;
}

/** A page's share image: named if the page has a public address, and a 1200 x 630 PNG in the build. */
function checkShareImage(dir, name, html) {
  const image = meta(html, "og:image");
  const page = meta(html, "og:url");
  if (!image) return page ? [`${name}: has og:url but no og:image (share image)`] : [];
  let address;
  try {
    address = new URL(image);
  } catch {
    return [`${name}: og:image "${image}" is not a full address`];
  }
  const problems = [];
  if (page && new URL(page).origin !== address.origin)
    problems.push(`${name}: og:image "${image}" is not on the page's site (${new URL(page).origin})`);
  const file = join(dir, decodeURIComponent(address.pathname));
  if (!existsSync(file)) return [...problems, `${name}: og:image ${address.pathname} is not in the build`];
  const size = pngSize(file);
  if (!size) problems.push(`${name}: og:image ${address.pathname} is not a PNG`);
  else if (size.width !== SHARE_SIZE.width || size.height !== SHARE_SIZE.height)
    problems.push(
      `${name}: og:image ${address.pathname} is ${size.width} x ${size.height}, expected ${SHARE_SIZE.width} x ${SHARE_SIZE.height}`,
    );
  return problems;
}

/** Every problem found in the build folder, as readable lines. */
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
/** A file's original name: "lazio-small.Bx3_k9aQ.webp" (hashed by the build) or "lazio-small.webp" -> "lazio-small". */
const stemOf = (name) =>
  basename(name)
    .replace(/\.[\w-]{8}(\.\w+)$/, "$1")
    .replace(/\.\w+$/, "");

/** What is known to be private artwork: the supplied files' fingerprints, and
 *  the bytes and names of every file in the private folders on this machine. */
export function privateArt(web = WEB) {
  const hashes = new Map();
  const stems = new Set();
  const fixture = join(web, "tests/fixtures/approved-crests.json");
  if (existsSync(fixture)) {
    for (const [name, hash] of Object.entries(JSON.parse(readFileSync(fixture, "utf8")).files)) {
      if (!name.startsWith("supplied/")) continue;
      hashes.set(hash, name);
      stems.add(stemOf(name));
    }
  }
  // Scene artwork (supplied/art: the photographs) is private too, but it is
  // not a crest or a mark, so its names are kept apart (check 6). Its
  // fingerprints are in their own file, so CI, which has no copy of the
  // photographs, knows them as well.
  const artStems = new Set();
  const scenes = join(web, "tests/fixtures/private-scene-art.json");
  if (existsSync(scenes)) {
    for (const [name, hash] of Object.entries(JSON.parse(readFileSync(scenes, "utf8")).files)) {
      hashes.set(hash, name);
      artStems.add(stemOf(name));
    }
  }
  for (const folder of ["crests", "marks", "art"]) {
    const dir = join(web, "src/identity/supplied", folder);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      if (file === "README.md") continue;
      hashes.set(sha256(readFileSync(join(dir, file))), `supplied/${folder}/${file}`);
      (folder === "art" ? artStems : stems).add(stemOf(file));
    }
  }
  return { hashes, stems, artStems };
}

/** The names of the site's own crest and mark files and of the private ones:
 *  any image named like this is a crest or a mark. */
function identityStems(known) {
  const stems = new Set(known.stems);
  for (const folder of ["crests", "marks", "badges"]) {
    const dir = join(WEB, "src/identity", folder);
    if (existsSync(dir)) for (const file of readdirSync(dir)) stems.add(stemOf(file));
  }
  return stems;
}

/** Problems with private artwork in a public build (check 5). */
function checkPrivateArt(name, path, known, allowTestPage, allowed) {
  const problems = [];
  const hash = sha256(readFileSync(path));
  const hit = known.hashes.get(hash);
  if (allowed.has(hash)) return problems; // authorised for publication, and not switched off
  if (hit) problems.push(`${name}: private artwork in a public build (same bytes as ${hit})`);
  else if (
    name.startsWith("_astro/") &&
    RASTER.has(extname(name).toLowerCase()) &&
    (known.stems.has(stemOf(name)) || known.artStems?.has(stemOf(name)))
  )
    problems.push(`${name}: private artwork in a public build (named like supplied ${stemOf(name)})`);
  if (!allowTestPage && TEST_PAGE.test(name))
    problems.push(`${name}: the test-only identity check page is in the build`);
  return problems;
}

/** An attribute's value; a bare attribute (Astro writes alt="" as `alt`) is "". */
const attr = (tag, key) => {
  const m = new RegExp(`\\s${key}(?:="([^"]*)")?(?=[\\s/>])`).exec(tag);
  return m ? (m[1] ?? "") : undefined;
};

/** Every crest and mark image comes from ClubCrest or LeagueMark (check 6). */
function checkIdentityImages(name, html, stems) {
  const problems = [];
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    const src = attr(tag, "src") ?? "";
    const cls = (attr(tag, "class") ?? "").split(/\s+/);
    const crest = cls.includes("crest");
    const mark = cls.includes("league-mark");
    if (!crest && !mark) {
      if (src.startsWith("/_astro/") && stems.has(stemOf(src)))
        problems.push(`${name}: ${src} is a crest or mark not drawn by ClubCrest or LeagueMark`);
      continue;
    }
    const what = `${name}: ${crest ? "crest" : "mark"} ${src}`;
    if (!src.startsWith("/_astro/")) problems.push(`${what} is not a same-origin /_astro/ file`);
    const width = Number(attr(tag, "width"));
    const height = Number(attr(tag, "height"));
    const min = crest ? CREST_MIN : MARK_MIN;
    if (!width || width !== height) problems.push(`${what} has no square width and height`);
    else if (width < min) problems.push(`${what} is ${width} px, under the ${min} px minimum`);
    if (attr(tag, "alt") === undefined) problems.push(`${what} has no alt attribute`);
  }
  return problems;
}

/**
 * Checks a finished build. `mode`: the build's artwork mode (default: from
 * TABLETALK_ART, as the build read it); private artwork is looked for in a
 * public build. `known`: what is private (default: privateArt()).
 * `allowTestPage`: the browser tests' build may hold the identity check page.
 * `allowed`: private artwork a public build may have (default: publishable()).
 * @param {string} dir
 * @param {{ mode?: import("../src/identity/art-mode.ts").ArtMode,
 *   known?: { hashes: Map<string, string>, stems: Set<string>, artStems?: Set<string> },
 *   allowTestPage?: boolean, allowed?: Map<string, string> }} [options]
 */
export function checkBuild(
  dir,
  {
    mode = artMode(),
    known = privateArt(),
    allowTestPage = process.env["TABLETALK_IDENTITY_CHECK"] === "1",
    allowed = publishable(),
  } = {},
) {
  const problems = [];
  const names = [];
  const stems = identityStems(known);
  for (const path of files(dir)) {
    const name = relative(dir, path).replaceAll("\\", "/");
    names.push(name);
    const extension = extname(path).toLowerCase();
    if (mode === "public") problems.push(...checkPrivateArt(name, path, known, allowTestPage, allowed));
    if (TEXT.has(extension)) {
      const text = readFileSync(path, "utf8");
      if (extension === ".html") {
        problems.push(...checkShareImage(dir, name, text));
        problems.push(...checkIdentityImages(name, text, stems));
        if (mode === "public" && text.includes(`name="${PRIVATE_MARKER}"`))
          problems.push(`${name}: marked as a private build, in a public build`);
      }
      const lines = text.split("\n");
      lines.forEach((line, i) => {
        const match = LOCAL.exec(line);
        if (match) problems.push(`${name}:${i + 1}: contains "${match[0]}"`);
      });
    }
    if (FONTS.has(extension)) {
      if (extension !== ".woff2") problems.push(`${name}: font is not WOFF2`);
      else if (!ALLOWED_SUBSETS.test(name))
        problems.push(`${name}: font subset is not Latin or Latin Extended`);
    }
  }
  return [...problems, ...checkHeaders(dir, names)];
}

// Run from the command line.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? "dist";
  refuseUnsafeDeploy();
  const mode = artMode();
  const allowTestPage = process.env["TABLETALK_IDENTITY_CHECK"] === "1";
  const problems = [...checkBuild(dir, { mode }), ...checkContents(dir, { mode, allowTestPage })];
  // With a public address the build writes a sitemap. One without it was made
  // some other way (the browser tests' sites, a local build): not for the live site.
  if (process.env["SITE_URL"] && !existsSync(join(dir, "sitemap.xml")))
    problems.push("sitemap.xml: missing, so this build wasn't made for the live site (SITE_URL)");
  if (problems.length > 0) {
    console.error(`[check-build] ${dir}: ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(
    `[check-build] ${dir}: no local addresses, fonts are Latin/Latin Extended WOFF2 only, ` +
      "_headers complete with one Cache-Control per file, share images in place, " +
      "crests and marks only through ClubCrest and LeagueMark, only the site's own pages and files, " +
      (mode === "public"
        ? "no private artwork (public build)"
        : `${mode.toUpperCase()} build: contains the owner's uncleared artwork, never deploy it`),
  );
}
