// The artwork-switch test site: what is switched off in it, and where it goes.
// Shared by tests/artwork.astro.config.mjs, playwright.artwork.config.ts and
// tests/e2e/artwork.spec.ts.
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import type { ArtworkSources } from "../../src/identity/art-plugin.ts";
import { syntheticSources, writeSyntheticArtwork } from "./synthetic-artwork.ts";

export const ARTWORK_DIR = ".artwork-data";
export const ARTWORK_OUT_DIR = "dist-artwork";
export const ARTWORK_PORT = 4324;

/** Two clubs in different leagues and one competition. Everything else is
 *  "authorised" with made-up artwork, except the two below. */
export const OFF = {
  neutralClubs: ["arsenal", "borussia-dortmund"],
  neutralCompetitions: ["premier-league"],
};
/** Authorised, but only until yesterday; and never authorised. Both show badges. */
export const ENDED = "chelsea";
export const NEVER = "everton";

export function artworkSite(): ArtworkSources {
  rmSync(resolve(ARTWORK_DIR), { recursive: true, force: true });
  // Laid out like the real folder: the site's rules go by src/identity/.
  const root = resolve(ARTWORK_DIR, "src/identity");
  const sources = syntheticSources(root, writeSyntheticArtwork(root), OFF, { deployable: false });
  const clubs = Object.fromEntries(Object.entries(sources.registry.clubs).filter(([slug]) => slug !== NEVER));
  clubs[ENDED] = { ...clubs[ENDED]!, until: "2026-12-10" };
  return { ...sources, registry: { ...sources.registry, clubs } };
}
