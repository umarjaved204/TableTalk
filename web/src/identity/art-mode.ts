// Which artwork a build may contain (T2, approved 1 Dec 2026). Fail closed:
//
//   public   the default (TABLETALK_ART unset or empty): TableTalk's own
//            crests and marks only. CI, the nightly build and every deploy
//            use it, and set it explicitly as well.
//   private  TABLETALK_ART=private: the owner's supplied artwork as well, for
//            local review. Never deployed: every page of a private build
//            carries PRIVATE_MARKER, and the deploy job refuses a build that
//            has it.
//
// Any other value stops the build. Three safeguards, from first to last:
//   1. Resolution: the site reaches supplied artwork only through
//      supplied-files.ts, which is empty. Only privateArtPlugin("private")
//      swaps in supplied-files.private.ts, whose globs list the files.
//   2. The build graph: in public mode privateArtPlugin refuses to resolve or
//      load any file under src/identity/supplied/ (or the private module),
//      however it is imported, so a build that reaches one fails. Before
//      anything is written it also looks at the files the build is about to
//      emit, which catches what never passes through an import (a CSS url(),
//      new URL(), a copy elsewhere): a public build emits no photographs or
//      bitmaps at all.
//   3. The output: scripts/check-build.mjs looks through a public build for
//      private artwork by fingerprint, by the bytes of every private file on
//      disk and by file name, and for PRIVATE_MARKER; then
//      scripts/build-contents.mjs refuses every file, in either mode, that
//      isn't one the site is meant to have.
// And a build with a public address (SITE_URL: the deploy's own setting) can
// be neither private nor a test build (refuseUnsafeDeploy).
// Public release of any artwork, TableTalk's own drawings included, still
// needs a separate rights decision: public mode only keeps out what is known
// to be private.
import type { Plugin } from "vite";

export type ArtMode = "public" | "private";

/** The environment variable that picks the mode. */
export const ART_ENV = "TABLETALK_ART";

/** <meta name=...> on every page of a private build (Base.astro). */
export const PRIVATE_MARKER = "tabletalk-artwork";

/** The build's mode from the environment. Unset or empty means public; any
 *  value other than "public" or "private" throws, so a typo can never turn
 *  into a private build or a silently public one. */
export function artMode(env: Record<string, string | undefined> = process.env): ArtMode {
  const value = env[ART_ENV];
  if (value === undefined || value === "" || value === "public") return "public";
  if (value === "private") return "private";
  throw new Error(`${ART_ENV} must be "public" or "private" (or unset, which means public), got "${value}"`);
}

/** Stops a build that could be deployed (SITE_URL is set, as only the deploy
 *  workflow does) from being a private build, the browser tests' build or a
 *  build from test data. Each is harmless alone; with a public address it
 *  would be one step from the live site. */
export function refuseUnsafeDeploy(env: Record<string, string | undefined> = process.env): void {
  if (!env["SITE_URL"]) return;
  const unsafe = [
    artMode(env) === "private" && `${ART_ENV}=private (the owner's uncleared artwork)`,
    env["TABLETALK_IDENTITY_CHECK"] && "TABLETALK_IDENTITY_CHECK (test-only pages)",
    env["TABLETALK_DATA_DIR"] && "TABLETALK_DATA_DIR (other data than the published data)",
  ].filter(Boolean);
  if (unsafe.length > 0)
    throw new Error(`SITE_URL is set, so this build could be deployed: refused with ${unsafe.join(" and ")}`);
}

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

const PUBLIC_MODULE = /\/src\/identity\/supplied-files\.ts$/;

/** The Vite plugin that enforces the mode (astro.config.mjs; vitest.config.ts
 *  uses private, and tests/unit/art-mode.test.ts builds with both). */
export function privateArtPlugin(mode: ArtMode): Plugin {
  return {
    name: "tabletalk-private-art",
    enforce: "pre",
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const path = resolved.id.replace(/\?.*$/, "").replaceAll("\\", "/");
      if (mode === "private" && PUBLIC_MODULE.test(path))
        return { ...resolved, id: resolved.id.replace(/supplied-files\.ts/, "supplied-files.private.ts") };
      if (mode === "public" && isPrivateArt(resolved.id))
        this.error(`private artwork in a public build: ${path} (imported by ${importer ?? "?"})`);
      return null;
    },
    load(id) {
      if (mode === "public" && isPrivateArt(id)) this.error(`private artwork in a public build: ${id}`);
      return null;
    },
    generateBundle(_options, bundle) {
      if (mode !== "public") return;
      for (const id of this.getModuleIds())
        if (isPrivateArt(id)) this.error(`private artwork in a public build: ${id}`);
      for (const file of Object.values(bundle)) {
        if (file.type !== "asset") continue;
        const origin = file.originalFileNames.find((name) => isPrivateArt(`/${name}`));
        if (origin) this.error(`private artwork in a public build: ${origin}`);
        if (isBitmap(file.fileName, file.source))
          this.error(
            `private artwork in a public build? ${file.fileName} is a bitmap, and a public build has none (from ${file.originalFileNames.join(", ") || "?"})`,
          );
      }
    },
  };
}
