// The owner's supplied artwork, as the site sees it: nothing. This is the
// public version, and the default for every build (art-mode.ts). Only a
// private build (TABLETALK_ART=private) swaps in supplied-files.private.ts,
// which lists the files; the swap is done by privateArtPlugin, never by an
// import anyone could add by hand.

/** Supplied files by path relative to src/identity ("./supplied/crests/x.webp"), as URLs. */
export const SUPPLIED_URLS: Readonly<Record<string, string>> = {};
