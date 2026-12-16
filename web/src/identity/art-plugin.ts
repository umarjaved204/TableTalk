// The build plugin that enforces the artwork mode (art-mode.ts says what the
// modes are and lists the safeguards). Apart from art-mode.ts because every
// page reads the mode, and this knows every club and the files of both
// collections. Runs only while a site is built.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import {
  approvedPaths,
  permittedArtwork,
  readRegistry,
  type Known,
  type Publication,
  type Registry,
} from "./artwork-policy.ts";
import { CLUBS } from "./clubs/index.ts";
import { LEAGUE_IDENTITIES } from "./leagues.ts";
import { PUBLICATION } from "./publication.ts";
import type { ArtMode } from "./art-mode.ts";

/** A module id (file path, maybe with ?query) that holds private artwork:
 *  anything under src/identity/supplied/, at any depth and of any type,
 *  except the README files. */
export function isPrivateArt(id: string): boolean {
  const path = id.replace(/\?.*$/, "").replaceAll("\\", "/");
  return (
    (/\/src\/identity\/supplied\//i.test(path) && !/\.md$/i.test(path)) ||
    /\/src\/identity\/supplied-files\.private\.ts$/.test(path)
  );
}

/** A bitmap picture, by its first bytes (WebP, PNG, JPEG, GIF, AVIF, BMP) or its name. */
function isBitmap(name: string, source: string | Uint8Array): boolean {
  if (/\.(webp|png|jpe?g|gif|avif|bmp|tiff?|heic)$/i.test(name)) return true;
  const head = typeof source === "string" ? source.slice(0, 12) : String.fromCharCode(...source.slice(0, 12));
  return (
    /^RIFF[\s\S]{4}WEBP|^\x89PNG|^\xff\xd8\xff|^GIF8/.test(head) || /^[\s\S]{4}ftyp(avif|heic)/.test(head)
  );
}

/** TableTalk's own drawings and licensed files, and the modules that list all
 *  artwork: none may be in a public build unless the files are permitted. */
function isUnlistedArt(id: string): boolean {
  const path = id.replace(/\?.*$/, "").replaceAll("\\", "/");
  return (
    (/\/src\/identity\/(crests|marks|licensed)\//i.test(path) && !/\.md$/i.test(path)) ||
    /\/src\/identity\/chosen-artwork\.(private|preview)\.ts$/.test(path)
  );
}

/** What a public build's permitted artwork is worked out from. The defaults
 *  are this repository's own files; only tests pass anything else, as code. */
export interface ArtworkSources {
  publication: Publication;
  registry: Registry;
  known: Known;
  /** The folder the file paths start from (src/identity). */
  root: string;
  today: string;
  /** True for a build that could be deployed: a missing file stops it. */
  deployable: boolean;
}

const IDENTITY = fileURLToPath(new URL(".", import.meta.url));

export function artworkSources(): ArtworkSources {
  const fixture = fileURLToPath(new URL("../../tests/fixtures/approved-crests.json", import.meta.url));
  return {
    publication: PUBLICATION,
    registry: readRegistry(readFileSync(join(IDENTITY, "authorised-artwork.json"), "utf8")),
    known: {
      clubs: new Set(CLUBS.map((club) => club.slug)),
      competitions: new Set(LEAGUE_IDENTITIES.map((league) => league.slug)),
      approved: approvedPaths(
        (JSON.parse(readFileSync(fixture, "utf8")) as { files: Record<string, string> }).files,
      ),
    },
    root: IDENTITY,
    today: new Date().toISOString().slice(0, 10),
    deployable: Boolean(process.env["SITE_URL"]),
  };
}

/** The decorative scene images any build may have: these exact files only. */
const SCENES: readonly string[] = Object.values(
  (
    JSON.parse(readFileSync(new URL("../art/scenes/authorised.json", import.meta.url), "utf8")) as {
      files: Record<string, string>;
    }
  ).files,
);

const hashOf = (bytes: string | Uint8Array) => createHash("sha256").update(bytes).digest("hex");

/** The permitted files that are here and unchanged: absolute path -> its name
 *  in src/identity. An authorised file that is missing or different stops a
 *  build that could be deployed. A check build goes on without any of that
 *  club's files, so it shows a badge, and says so. */
export function availableArtwork(sources: ArtworkSources): Map<string, string> {
  const { files, notes } = permittedArtwork(
    sources.publication,
    sources.registry,
    sources.known,
    sources.today,
  );
  for (const note of notes) console.warn(`[tabletalk] ${note}`);
  const bad: string[] = [];
  for (const [name, hash] of files) {
    const path = join(sources.root, name);
    if (!existsSync(path)) bad.push(`${name} is missing`);
    else if (hashOf(readFileSync(path)) !== hash) bad.push(`${name} is not the authorised file`);
  }
  if (bad.length > 0 && sources.deployable)
    throw new Error(`Authorised artwork can't be used, so nothing was built:\n  ${bad.join("\n  ")}`);
  const dropped = new Set(bad.map((line) => identityOf(line)));
  for (const line of bad) console.warn(`[tabletalk] authorised artwork: ${line}; showing a neutral badge`);
  return new Map(
    [...files.keys()]
      .filter((name) => !dropped.has(identityOf(name)))
      .map((name) => [join(sources.root, name).replaceAll("\\", "/"), name]),
  );
}

/** "supplied/crests/lazio-small-light.webp ..." -> "crests/lazio": one club's files together. */
function identityOf(name: string): string {
  const m = /(crests|marks)\/([a-z0-9-]+?)(?:-small)?(?:-dark|-light)?\.\w+/.exec(name);
  return m ? `${m[1]}/${m[2]}` : name;
}

const PUBLIC_MODULE = /\/src\/identity\/(supplied-files|chosen-artwork)\.ts$/;
const BADGE_MODULE = /\/src\/identity\/badge-files\.ts$/;

/** chosen-artwork.ts for a public build with permitted artwork: those files and no others. */
function chosenModule(available: ReadonlyMap<string, string>, publication: Publication): string {
  const names = [...available].sort(([, a], [, b]) => (a < b ? -1 : 1));
  return [
    ...names.map(([path], i) => `import a${i} from ${JSON.stringify(`${path}?url`)};`),
    `export const CHOSEN = { mode: "public", collection: ${JSON.stringify(publication.collection)}, raw: {},`,
    `  neutral: { all: false, clubs: [], competitions: [] },`,
    `  urls: {${names.map(([, name], i) => `${JSON.stringify(`./${name}`)}: a${i}`).join(", ")}} };`,
  ].join("\n");
}

/** The Vite plugin that enforces the mode (astro.config.mjs; vitest.config.ts
 *  uses private, and tests/unit/art-mode.test.ts builds with each). `sources`:
 *  tests only. */
export function privateArtPlugin(mode: ArtMode, sources?: ArtworkSources): Plugin {
  const from = mode === "public" ? (sources ?? artworkSources()) : undefined;
  // Worked out once, as the build starts, so a mistake stops it at once.
  const available = from ? availableArtwork(from) : new Map<string, string>();
  const bytes = new Set([...SCENES, ...[...available.keys()].map((path) => hashOf(readFileSync(path)))]);
  const clean = (id: string) => id.replace(/\?.*$/, "").replaceAll("\\", "/");
  const refused = (id: string) => (isPrivateArt(id) || isUnlistedArt(id)) && !available.has(clean(id));
  return {
    name: "tabletalk-private-art",
    enforce: "pre",
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const path = clean(resolved.id);
      if (mode !== "public" && PUBLIC_MODULE.test(path)) {
        const kind = path.endsWith("/chosen-artwork.ts") ? mode : "private";
        return {
          ...resolved,
          id: resolved.id.replace(/(supplied-files|chosen-artwork)\.ts/, `$1.${kind}.ts`),
        };
      }
      if (mode === "public" && refused(resolved.id))
        this.error(`private artwork in a public build: ${path} (imported by ${importer ?? "?"})`);
      return null;
    },
    load(id) {
      if (mode === "public" && refused(id)) this.error(`private artwork in a public build: ${id}`);
      if (from && available.size > 0 && /\/src\/identity\/chosen-artwork\.ts$/.test(clean(id)))
        return chosenModule(available, from.publication);
      // The private build has no badges: it is the approved look, unchanged.
      if (mode === "private" && BADGE_MODULE.test(clean(id)))
        return "export const BADGES = {};\nexport const BADGES_RAW = {};";
      return null;
    },
    generateBundle(_options, bundle) {
      if (mode !== "public") return;
      for (const id of this.getModuleIds())
        if (refused(id)) this.error(`private artwork in a public build: ${id}`);
      for (const file of Object.values(bundle)) {
        if (file.type !== "asset" || bytes.has(hashOf(file.source))) continue;
        const origin = file.originalFileNames.find((name) => refused(`/${name}`));
        if (origin) this.error(`private artwork in a public build: ${origin}`);
        if (isBitmap(file.fileName, file.source))
          this.error(
            `private artwork in a public build? ${file.fileName} is a bitmap that isn't authorised (from ${file.originalFileNames.join(", ") || "?"})`,
          );
      }
    },
  };
}
