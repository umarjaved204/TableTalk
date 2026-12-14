// Made-up artwork, for testing what happens once artwork is authorised.
// Nothing real is authorised (src/identity/authorised-artwork.json is empty),
// and no test changes that: these are plain drawings with their own names on
// them, written to a temporary folder, with their own made-up list of
// approved files. The real checks refuse every one of them (a test checks).
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { artworkSources, type ArtworkSources } from "../../src/identity/art-plugin.ts";
import {
  filesOf,
  type Authorisation,
  type Kind,
  type Publication,
} from "../../src/identity/artwork-policy.ts";
import { CLUBS } from "../../src/identity/clubs/index.ts";
import { LEAGUE_IDENTITIES } from "../../src/identity/leagues.ts";

export const sha = (content: string | Buffer) => createHash("sha256").update(content).digest("hex");

/** The theme variants the real approved artwork has. */
const VARIANTS: Record<string, string> = { juventus: "-dark", venezia: "-dark", lazio: "-light" };

const drawing = (name: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><title>Synthetic ${name}</title><rect width="120" height="120" fill="#c8c"/></svg>`;

/** Writes the files for these clubs and competitions (default: all) and lists them as approved. */
export function writeSyntheticArtwork(
  root: string,
  clubs: readonly string[] = CLUBS.map((c) => c.slug),
  competitions: readonly string[] = LEAGUE_IDENTITIES.map((l) => l.slug),
): Map<string, string> {
  const approved = new Map<string, string>();
  const add = (path: string) => {
    const content = drawing(path);
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
    approved.set(path, sha(content));
  };
  for (const slug of clubs) {
    const variant = VARIANTS[slug];
    for (const base of [slug, `${slug}-small`]) {
      add(`supplied/crests/${base}.svg`);
      if (variant) add(`supplied/crests/${base}${variant}.svg`);
    }
  }
  for (const slug of competitions) {
    add(slug === "serie-a" ? `marks/${slug}.svg` : `supplied/marks/${slug}.svg`);
    if (slug === "ligue-1") add(`supplied/marks/${slug}-dark.svg`);
  }
  return approved;
}

/** An authorisation for every approved file of one club or competition. */
export function entryFor(
  kind: Kind,
  slug: string,
  approved: ReadonlyMap<string, string>,
  over: Partial<Authorisation> = {},
): Authorisation {
  return {
    collection: "supplied",
    basis: "Synthetic test entry, not a real permission",
    scope: "website",
    from: "2026-01-01",
    files: Object.fromEntries(
      filesOf(kind, slug, "supplied", approved).map((p) => [p, approved.get(p) ?? ""]),
    ),
    ...over,
  };
}

export const PUBLIC_DEFAULT: Publication = {
  collection: "supplied",
  allNeutral: false,
  neutralClubs: [],
  neutralCompetitions: [],
};

/** Sources for a public build in which everything in `approved` is authorised. */
export function syntheticSources(
  root: string,
  approved: Map<string, string>,
  publication: Partial<Publication> = {},
  over: Partial<ArtworkSources> = {},
): ArtworkSources {
  const known = {
    clubs: new Set(CLUBS.map((c) => c.slug)),
    competitions: new Set(LEAGUE_IDENTITIES.map((l) => l.slug)),
    approved,
  };
  const entries = (kind: Kind, slugs: Iterable<string>) =>
    Object.fromEntries(
      [...slugs]
        .filter((slug) => filesOf(kind, slug, "supplied", approved).length > 0)
        .map((slug) => [slug, entryFor(kind, slug, approved)]),
    );
  return {
    publication: { ...PUBLIC_DEFAULT, ...publication },
    registry: {
      clubs: entries("club", known.clubs),
      competitions: entries("competition", known.competitions),
    },
    known,
    root,
    today: "2026-12-11",
    deployable: true,
    ...over,
  };
}

/** This repository's own files with nothing authorised or switched off, whatever its settings are today. */
export const nothingAuthorised = (): ArtworkSources => ({
  ...artworkSources(),
  publication: PUBLIC_DEFAULT,
  registry: { clubs: {}, competitions: {} },
});
