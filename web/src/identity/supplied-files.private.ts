// The owner's supplied artwork (private, git-ignored), for private builds only.
// A public build never loads this module: privateArtPlugin refuses it, and
// assets.ts imports supplied-files.ts, which is empty. See art-mode.ts.

/** Supplied files by path relative to src/identity ("./supplied/crests/x.webp"), as URLs. */
export const SUPPLIED_URLS: Readonly<Record<string, string>> = import.meta.glob<string>(
  "./supplied/{crests,marks,art}/*.{svg,png,webp}",
  { query: "?url", import: "default", eager: true },
);
