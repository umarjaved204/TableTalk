// Which artwork a build may contain (T2, approved 1 Dec 2026). Fail closed:
//
//   public   the default (TABLETALK_ART unset or empty): only artwork listed
//            in authorised-artwork.json and not switched off in
//            publication.ts (artwork-policy.ts), and neutral badges for the
//            rest. CI, the nightly build and every deploy use it, and set it
//            explicitly as well. TableTalk's own drawings need authorising too.
//   private  TABLETALK_ART=private: all the artwork, as approved, for local
//            review. publication.ts has no effect on it.
//   preview  TABLETALK_ART=preview: the same artwork with publication.ts's
//            switches applied, to look at a change before making it.
// Private and preview builds are never deployed: every page of one carries
// PRIVATE_MARKER, and the deploy job refuses a build that has it. No mode or
// other setting can publish artwork; only an entry in the list can.
//
// Any other value stops the build. Three safeguards, from first to last:
//   1. Resolution: the site reaches supplied artwork only through
//      supplied-files.ts and chosen-artwork.ts, which are empty. Only
//      privateArtPlugin fills them: with everything in a private or preview
//      build, and with just the permitted files in a public one.
//   2. The build graph: in public mode privateArtPlugin refuses to resolve or
//      load any file under src/identity/supplied/ (or the private module),
//      however it is imported, so a build that reaches one fails. Before
//      anything is written it also looks at the files the build is about to
//      emit, which catches what never passes through an import (a CSS url(),
//      new URL(), a copy elsewhere): a public build emits no bitmap
//      that isn't authorised by its exact bytes: crests and marks in
//      authorised-artwork.json, the four decorative scenes in
//      src/art/scenes/authorised.json.
//   3. The output: scripts/check-build.mjs looks through a public build for
//      private artwork by fingerprint, by the bytes of every private file on
//      disk and by file name, and for PRIVATE_MARKER; then
//      scripts/build-contents.mjs refuses every file, in either mode, that
//      isn't one the site is meant to have.
// And a build with a public address (SITE_URL: the deploy's own setting) can
// be neither private nor a test build (refuseUnsafeDeploy).
export type ArtMode = "public" | "private" | "preview";

/** The environment variable that picks the mode. */
export const ART_ENV = "TABLETALK_ART";

/** <meta name=...> on every page of a private or preview build (Base.astro). */
export const PRIVATE_MARKER = "tabletalk-artwork";

/** The build's mode from the environment. Unset or empty means public; any
 *  value other than the three modes throws, so a typo can never turn into a
 *  private build or a silently public one. */
export function artMode(env: Record<string, string | undefined> = process.env): ArtMode {
  const value = env[ART_ENV];
  if (value === undefined || value === "" || value === "public") return "public";
  if (value === "private" || value === "preview") return value;
  throw new Error(
    `${ART_ENV} must be "public" or "private" or "preview" (or unset, which means public), got "${value}"`,
  );
}

/** Stops a build that could be deployed (SITE_URL is set, as only the deploy
 *  workflow does) from being a private or preview build, the browser tests'
 *  build or a build from test data. Each is harmless alone; with a public address it
 *  would be one step from the live site. */
export function refuseUnsafeDeploy(env: Record<string, string | undefined> = process.env): void {
  if (!env["SITE_URL"]) return;
  const unsafe = [
    artMode(env) !== "public" && `${ART_ENV}=${artMode(env)} (the owner's uncleared artwork)`,
    env["TABLETALK_IDENTITY_CHECK"] && "TABLETALK_IDENTITY_CHECK (test-only pages)",
    env["TABLETALK_DATA_DIR"] && "TABLETALK_DATA_DIR (other data than the published data)",
  ].filter(Boolean);
  if (unsafe.length > 0)
    throw new Error(`SITE_URL is set, so this build could be deployed: refused with ${unsafe.join(" and ")}`);
}
