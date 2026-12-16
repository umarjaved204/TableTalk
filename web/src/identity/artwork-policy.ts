// Which clubs and competitions may show their artwork in a public build.
// Pure rules, with everything passed in, so tests can use made-up artwork.
//
// For each club and competition the first rule that applies wins:
//   1. a mistake in publication.ts or authorised-artwork.json stops the build;
//   2. allNeutral: badge;
//   3. on a neutral list: badge, even if it is authorised;
//   4. not authorised, not yet, or no longer (dates): badge;
//   5. otherwise its artwork, and only the exact files listed.
// So every setting can only take artwork away; only an entry in
// authorised-artwork.json, with a fingerprint for every file, can add it.
//
// art-mode.ts gives a public build just the files this returns.
// scripts/build-contents.mjs works out what is allowed again, on its own, and
// checks the finished build against that.

/** supplied: the owner's approved artwork. drawn: TableTalk's own SVG drawings.
 *  One never stands in for the other: the fallback is always a badge. */
export type Collection = "supplied" | "drawn";
export type Kind = "club" | "competition";

export interface Publication {
  collection: Collection;
  allNeutral: boolean;
  neutralClubs: readonly string[];
  neutralCompetitions: readonly string[];
}

export interface Authorisation {
  collection: Collection;
  /** A short, public reference to why this may be published. */
  basis: string;
  /** Where it may be published. The repository is a separate question. */
  scope: "website";
  /** First day it may be shown (YYYY-MM-DD), and the last, if it ends. */
  from: string;
  until?: string;
  /** Every approved file of this identity in the collection -> its SHA-256. */
  files: Record<string, string>;
}

export interface Registry {
  clubs: Record<string, Authorisation>;
  competitions: Record<string, Authorisation>;
}

/** What the rules are checked against. */
export interface Known {
  clubs: ReadonlySet<string>;
  competitions: ReadonlySet<string>;
  /** Approved files by path in src/identity ("supplied/crests/lazio.webp") -> SHA-256. */
  approved: ReadonlyMap<string, string>;
}

export interface Permitted {
  /** The only artwork files a public build may have: path -> SHA-256. */
  files: Map<string, string>;
  /** Entries that don't count today, for the build's log. */
  notes: string[];
}

/** Competitions whose approved mark in the supplied collection is TableTalk's
 *  own drawing (the owner's decision for Serie A, 28 Nov 2026). */
const APPROVED_DRAWN_MARKS = new Set(["serie-a"]);

/** The approved files of one identity in a collection: full, small and theme variants. */
export function filesOf(
  kind: Kind,
  slug: string,
  collection: Collection,
  approved: ReadonlyMap<string, string>,
): string[] {
  const drawn = collection === "drawn" || (kind === "competition" && APPROVED_DRAWN_MARKS.has(slug));
  const folder = `${drawn ? "" : "supplied/"}${kind === "club" ? "crests" : "marks"}`;
  const names = new Set(
    ["", "-small", "-dark", "-light", "-small-dark", "-small-light"].map((v) => slug + v),
  );
  return [...approved.keys()].filter((path) => {
    const at = path.lastIndexOf("/");
    return path.slice(0, at) === folder && names.has(path.slice(at + 1).replace(/\.\w+$/, ""));
  });
}

/** The fingerprints in tests/fixtures/approved-crests.json, by path in src/identity. */
export function approvedPaths(files: Readonly<Record<string, string>>): Map<string, string> {
  return new Map(Object.entries(files).map(([n, hash]) => [n.includes("/") ? n : `crests/${n}`, hash]));
}

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** Reads authorised-artwork.json. JSON.parse keeps the last of two entries
 *  with the same name without a word, so a repeated name is refused here. */
export function readRegistry(text: string): Registry {
  const data: unknown = JSON.parse(text);
  const compact = text.replace(/"(?:[^"\\]|\\.)*"|\s+/g, (m) => (m.startsWith('"') ? m : ""));
  if (compact !== JSON.stringify(data))
    throw new Error("authorised-artwork.json: a name appears twice, or a value is written in an unusual way");
  if (!isObject(data) || !isObject(data["clubs"]) || !isObject(data["competitions"]))
    throw new Error('authorised-artwork.json: needs "clubs" and "competitions"');
  return { clubs: data["clubs"], competitions: data["competitions"] } as unknown as Registry;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (x: unknown): x is string =>
  typeof x === "string" && DAY.test(x) && new Date(`${x}T00:00:00Z`).toISOString().startsWith(x);
const ENTRY_KEYS = new Set(["collection", "basis", "scope", "from", "until", "files"]);

/** Everything wrong with the two files, as readable lines. */
export function publicationProblems(publication: Publication, registry: Registry, known: Known): string[] {
  const problems: string[] = [];
  const { collection, allNeutral } = publication;
  if (collection !== "supplied" && collection !== "drawn")
    problems.push(`publication.ts: collection must be "supplied" or "drawn", got "${String(collection)}"`);
  if (typeof allNeutral !== "boolean") problems.push("publication.ts: allNeutral must be true or false");
  for (const [name, list, slugs] of [
    ["neutralClubs", publication.neutralClubs, known.clubs],
    ["neutralCompetitions", publication.neutralCompetitions, known.competitions],
  ] as const) {
    if (!Array.isArray(list)) {
      problems.push(`publication.ts: ${name} must be a list`);
      continue;
    }
    for (const slug of new Set(list))
      if (!slugs.has(slug)) problems.push(`publication.ts: ${name} has an unknown name, "${String(slug)}"`);
    if (new Set(list).size !== list.length) problems.push(`publication.ts: ${name} has a name twice`);
  }

  for (const [kind, entries, slugs] of [
    ["club", registry.clubs, known.clubs],
    ["competition", registry.competitions, known.competitions],
  ] as const) {
    for (const [slug, entry] of Object.entries(entries)) {
      const at = `authorised-artwork.json: ${kind} "${slug}"`;
      if (!slugs.has(slug)) {
        problems.push(`${at} is unknown`);
        continue;
      }
      if (!isObject(entry) || !isObject(entry.files)) {
        problems.push(`${at} has no list of files`);
        continue;
      }
      for (const key of Object.keys(entry))
        if (!ENTRY_KEYS.has(key)) problems.push(`${at} has an unknown field, "${key}"`);
      if (entry.collection !== collection)
        problems.push(`${at} is for "${String(entry.collection)}", but publication.ts shows "${collection}"`);
      if (typeof entry.basis !== "string" || entry.basis.trim().length < 10 || entry.basis.length > 200)
        problems.push(`${at} needs a basis of 10 to 200 characters`);
      else if (entry.basis.includes("@"))
        problems.push(`${at}: no contact details in the basis (public file)`);
      if (entry.scope !== "website") problems.push(`${at} needs "scope": "website"`);
      if (!isDay(entry.from)) problems.push(`${at} needs a "from" date (YYYY-MM-DD)`);
      if (entry.until !== undefined && (!isDay(entry.until) || entry.until < entry.from))
        problems.push(`${at} has a wrong "until" date`);
      // Exactly the approved files: none missing (a theme would show the wrong
      // version), none extra, and each the approved bytes.
      const expected = filesOf(kind, slug, collection, known.approved);
      if (expected.length === 0) problems.push(`${at} has no approved files in "${collection}"`);
      for (const path of expected)
        if (!Object.hasOwn(entry.files, path)) problems.push(`${at} doesn't list ${path}`);
      for (const [path, hash] of Object.entries(entry.files)) {
        if (!expected.includes(path)) problems.push(`${at} lists ${path}, not one of its approved files`);
        else if (known.approved.get(path) !== hash)
          problems.push(`${at}: the fingerprint of ${path} isn't the approved one`);
      }
    }
  }
  return problems;
}

/** The artwork a public build may have on a day. Throws if either file has a mistake. */
export function permittedArtwork(
  publication: Publication,
  registry: Registry,
  known: Known,
  today: string,
): Permitted {
  const problems = publicationProblems(publication, registry, known);
  if (problems.length > 0) throw new Error(`Artwork settings refused:\n  ${problems.join("\n  ")}`);
  const files = new Map<string, string>();
  const notes: string[] = [];
  for (const [entries, neutral] of [
    [registry.clubs, publication.neutralClubs],
    [registry.competitions, publication.neutralCompetitions],
  ] as const) {
    for (const [slug, entry] of Object.entries(entries)) {
      if (publication.allNeutral || neutral.includes(slug)) continue;
      if (today < entry.from) notes.push(`${slug}: authorised from ${entry.from}, so a badge until then`);
      else if (entry.until !== undefined && today > entry.until)
        notes.push(`${slug}: authorisation ended on ${entry.until}, so a badge`);
      else for (const [path, hash] of Object.entries(entry.files)) files.set(path, hash);
    }
  }
  return { files, notes };
}
