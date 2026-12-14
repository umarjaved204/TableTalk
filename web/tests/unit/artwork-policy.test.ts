// Switching artwork off and on, and authorising it (publication.ts,
// authorised-artwork.json, artwork-policy.ts): the rules on their own, then
// real Vite builds with made-up artwork (fixtures/synthetic-artwork.ts).
// Nothing real is authorised here or anywhere else.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, type Rolldown } from "vite";
import { afterAll, describe, expect, it, vi } from "vitest";
import { checkContents, drawingOutlines, publishable } from "../../scripts/build-contents.mjs";
import type { ArtMode } from "../../src/identity/art-mode.ts";
import { artworkSources, privateArtPlugin, type ArtworkSources } from "../../src/identity/art-plugin.ts";
import {
  permittedArtwork,
  publicationProblems,
  readRegistry,
  type Publication,
  type Registry,
} from "../../src/identity/artwork-policy.ts";
import { unknownBadge } from "../../src/identity/badge-shape.ts";
import { badgeFiles } from "../../src/identity/badge.ts";
import { CLUBS } from "../../src/identity/clubs/index.ts";
import { LEAGUE_IDENTITIES } from "../../src/identity/leagues.ts";
import {
  entryFor,
  nothingAuthorised,
  sha,
  syntheticSources,
  writeSyntheticArtwork,
} from "../fixtures/synthetic-artwork.ts";

const WEB = resolve(".").replaceAll("\\", "/");
const temp = mkdtempSync(join(tmpdir(), "tabletalk-policy-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
const root = join(temp, "identity");
const approved = writeSyntheticArtwork(root);
const sources = (publication: Partial<Publication> = {}, over: Partial<ArtworkSources> = {}) =>
  syntheticSources(root, approved, publication, over);
const permitted = (s: ArtworkSources) => permittedArtwork(s.publication, s.registry, s.known, s.today);
const withEntry = (slug: string, entry: unknown): Registry =>
  ({ clubs: { [slug]: entry }, competitions: {} }) as unknown as Registry;

describe("this repository's own settings", () => {
  it("have no mistakes, and the build and its check permit the same files", () => {
    const real = artworkSources();
    expect(publicationProblems(real.publication, real.registry, real.known)).toEqual([]);
    const ours = [...permitted(real).files].map(([path, hash]) => `${path} ${hash}`).sort();
    expect([...publishable()].map(([hash, path]) => `${path} ${hash}`).sort()).toEqual(ours);
    // Only files in an entry, and never a test's entry.
    const entries = [...Object.values(real.registry.clubs), ...Object.values(real.registry.competitions)];
    const listed = new Set(entries.flatMap((entry) => Object.keys(entry.files)));
    for (const path of permitted(real).files.keys()) expect(listed.has(path), path).toBe(true);
    for (const entry of entries) expect(entry.basis).not.toMatch(/synthetic|\btest\b/i);
  });

  it("with nothing authorised, permit nothing, whatever is or isn't switched off", () => {
    const none = nothingAuthorised();
    for (const change of [{}, { allNeutral: true }, { neutralClubs: ["arsenal"] }]) {
      const from = { ...none, publication: { ...none.publication, ...change } };
      expect(permitted(from).files.size).toBe(0);
      expect(publishable({ ...from, approved: none.known.approved }).size).toBe(0);
    }
  });

  it("know all 400 approved files, each belonging to one club or competition", () => {
    const { known } = artworkSources();
    expect(known.approved.size).toBe(400);
    const all = syntheticSources(root, new Map(known.approved));
    const listed = [...Object.values(all.registry.clubs), ...Object.values(all.registry.competitions)];
    // Supplied crests (198), supplied marks (5) and the approved Serie A drawing.
    expect(listed.flatMap((entry) => Object.keys(entry.files))).toHaveLength(198 + 5 + 1);
  });
});

describe("the rules, in order", () => {
  it("an authorised club or competition has every one of its files, variants included", () => {
    const { files } = permitted(sources());
    expect(files.size).toBe(approved.size);
    for (const path of ["juventus.svg", "juventus-small.svg", "juventus-dark.svg", "juventus-small-dark.svg"])
      expect(files.has(`supplied/crests/${path}`), path).toBe(true);
  });

  it("one club switched off loses all its files, and nothing else does", () => {
    const { files } = permitted(sources({ neutralClubs: ["juventus"] }));
    expect([...approved.keys()].filter((path) => !files.has(path)).sort()).toEqual([
      "supplied/crests/juventus-dark.svg",
      "supplied/crests/juventus-small-dark.svg",
      "supplied/crests/juventus-small.svg",
      "supplied/crests/juventus.svg",
    ]);
  });

  it("one competition switched off loses its files, and no club does", () => {
    const { files } = permitted(sources({ neutralCompetitions: ["ligue-1"] }));
    expect([...approved.keys()].filter((path) => !files.has(path)).sort()).toEqual([
      "supplied/marks/ligue-1-dark.svg",
      "supplied/marks/ligue-1.svg",
    ]);
  });

  it("several at once, in any order, give the same answer", () => {
    const one = permitted(
      sources({ neutralClubs: ["arsenal", "lazio"], neutralCompetitions: ["serie-a", "premier-league"] }),
    );
    const two = permitted(
      sources({ neutralClubs: ["lazio", "arsenal"], neutralCompetitions: ["premier-league", "serie-a"] }),
    );
    expect([...one.files].sort()).toEqual([...two.files].sort());
    expect(one.files.size).toBe(approved.size - 2 - 4 - 1 - 1);
  });

  it("allNeutral wins over everything", () => {
    expect(permitted(sources({ allNeutral: true })).files.size).toBe(0);
    expect(permitted(sources({ allNeutral: true, neutralClubs: ["arsenal"] })).files.size).toBe(0);
  });

  it("switching a club off doesn't authorise it, and switching it on again restores only what is authorised", () => {
    const none = { clubs: {}, competitions: {} };
    expect(permitted(sources({ neutralClubs: ["arsenal"] }, { registry: none })).files.size).toBe(0);
    expect(permitted(sources({}, { registry: none })).files.size).toBe(0);
    expect([...permitted(sources()).files]).toEqual([...permitted(sources({ neutralClubs: [] })).files]);
  });

  it("dates: not before the first day, and not after the last", () => {
    const registry = withEntry(
      "arsenal",
      entryFor("club", "arsenal", approved, { from: "2027-01-10", until: "2027-06-30" }),
    );
    const on = (today: string) => permitted(sources({}, { registry, today }));
    expect(on("2027-01-09").files.size).toBe(0);
    expect(on("2027-01-09").notes).toEqual(["arsenal: authorised from 2027-01-10, so a badge until then"]);
    expect(on("2027-01-10").files.size).toBe(2);
    expect(on("2027-06-30").files.size).toBe(2);
    expect(on("2027-07-01").files.size).toBe(0);
    expect(on("2027-07-01").notes).toEqual(["arsenal: authorisation ended on 2027-06-30, so a badge"]);
  });
});

describe("mistakes stop the build", () => {
  const good = () => entryFor("club", "arsenal", approved);
  const files = (change: (f: Record<string, string>) => void) => {
    const entry = good();
    change(entry.files);
    return entry;
  };
  it.each([
    ["an unknown club", { neutralClubs: ["arsenol"] }, 'neutralClubs has an unknown name, "arsenol"'],
    ["a competition among the clubs", { neutralClubs: ["premier-league"] }, "unknown name"],
    ["the data's id, not the slug", { neutralCompetitions: ["premier_league"] }, "unknown name"],
    ["a name twice", { neutralClubs: ["arsenal", "arsenal"] }, "a name twice"],
    ["an unknown collection", { collection: "official" }, 'must be "supplied" or "drawn"'],
    ["allNeutral as text", { allNeutral: "false" }, "must be true or false"],
    ["a name instead of a list", { neutralClubs: "arsenal" }, "must be a list"],
  ])("publication.ts: %s", (_what, change, reason) => {
    const s = sources(change as unknown as Partial<Publication>);
    expect(publicationProblems(s.publication, s.registry, s.known).join()).toContain(reason);
    expect(() => permitted(s)).toThrow("Artwork settings refused");
  });

  it.each([
    ["an unknown club", "arsenol", good, "is unknown"],
    [
      "the other collection",
      "arsenal",
      () => ({ ...good(), collection: "drawn" }),
      'publication.ts shows "supplied"',
    ],
    ["no basis", "arsenal", () => ({ ...good(), basis: " " }), "needs a basis"],
    [
      "a contact address",
      "arsenal",
      () => ({ ...good(), basis: "Agreed by someone@example.com" }),
      "no contact details",
    ],
    ["no scope", "arsenal", () => ({ ...good(), scope: undefined }), '"scope": "website"'],
    ["no start date", "arsenal", () => ({ ...good(), from: undefined }), '"from" date'],
    ["an impossible date", "arsenal", () => ({ ...good(), from: "2026-02-31" }), '"from" date'],
    ["an end before the start", "arsenal", () => ({ ...good(), until: "2025-01-01" }), 'wrong "until"'],
    [
      "a field nobody reads",
      "arsenal",
      () => ({ ...good(), expires: "2027-01-01" }),
      'unknown field, "expires"',
    ],
    ["no files", "arsenal", () => ({ ...good(), files: {} }), "doesn't list supplied/crests/arsenal.svg"],
    [
      "a missing variant",
      "lazio",
      () => {
        const entry = entryFor("club", "lazio", approved);
        delete entry.files["supplied/crests/lazio-small-light.svg"];
        return entry;
      },
      "doesn't list supplied/crests/lazio-small-light.svg",
    ],
    [
      "another club's file",
      "arsenal",
      () => files((f) => (f["supplied/crests/chelsea.svg"] = approved.get("supplied/crests/chelsea.svg")!)),
      "not one of its approved files",
    ],
    [
      "a photograph",
      "arsenal",
      () => files((f) => (f["supplied/art/home-stadium.webp"] = "0".repeat(64))),
      "not one of its approved files",
    ],
    [
      "a changed fingerprint",
      "arsenal",
      () => files((f) => (f["supplied/crests/arsenal.svg"] = sha("another picture"))),
      "isn't the approved one",
    ],
  ] as const)("authorised-artwork.json: %s", (_what, slug, entry, reason) => {
    const s = sources({}, { registry: withEntry(slug, entry()) });
    expect(publicationProblems(s.publication, s.registry, s.known).join()).toContain(reason);
    expect(() => permitted(s)).toThrow("Artwork settings refused");
    // The check on the finished build doesn't rely on that: it allows nothing extra either.
    const extra = [...publishable({ ...s, approved }).values()].filter((p) => !p.includes(`/${slug}`));
    expect(extra).toEqual([]);
  });

  it("authorised-artwork.json: the same club twice (JSON would keep the last without a word)", () => {
    expect(() => readRegistry('{ "clubs": { "a": {}, "a": {} }, "competitions": {} }')).toThrow(
      /appears twice/,
    );
    expect(() => readRegistry('{ "clubs": {} }')).toThrow(/needs "clubs" and "competitions"/);
    expect(readRegistry('{\n "about": "a  b", "clubs": {}, "competitions": {}\n}').clubs).toEqual({});
  });

  it("a file added to the approved list later isn't authorised by an old entry", () => {
    const more = new Map(approved).set("supplied/crests/arsenal-dark.svg", sha("new"));
    const s = sources();
    const problems = publicationProblems(s.publication, s.registry, { ...s.known, approved: more });
    expect(problems).toEqual([
      'authorised-artwork.json: club "arsenal" doesn\'t list supplied/crests/arsenal-dark.svg',
    ]);
  });
});

describe("the check on the finished build works it out again, and agrees", () => {
  it.each([
    [{}],
    [{ allNeutral: true }],
    [{ neutralClubs: ["arsenal"] }],
    [{ neutralCompetitions: ["premier-league"] }],
    [{ neutralClubs: ["lazio", "juventus", "venezia"], neutralCompetitions: ["serie-a", "ligue-1"] }],
  ])("%j", (change) => {
    const s = sources(change);
    const theirs = [...publishable({ ...s, approved })].map(([hash, path]) => `${path} ${hash}`).sort();
    const ours = [...permitted(s).files].map(([path, hash]) => `${path} ${hash}`).sort();
    expect(theirs).toEqual(ours);
  });
});

// Real builds -------------------------------------------------------------

const ENTRY = `
import { crestSource, crestInline, leagueMark, themeFiles } from "${WEB}/src/identity/assets.ts";
const clubs = ["arsenal", "chelsea", "juventus", "lazio", "new-club"];
export const shown = JSON.stringify({
  crests: Object.fromEntries(clubs.map((s) => [s, crestSource(s, s === "new-club" ? "New Club" : s, "small")])),
  hero: Object.fromEntries(clubs.map((s) => [s, crestInline(s, s === "new-club" ? "New Club" : s, "dark") ?? "file"])),
  band: themeFiles(crestSource("arsenal", "Arsenal", "full"), "dark"),
  marks: Object.fromEntries(["premier-league", "bundesliga", "serie-a", "ligue-1"].map((s) => [s, leagueMark(s)])),
});
globalThis.__shown = shown;
`;

interface Shown {
  crests: Record<string, { kind: string; src?: string; darkSrc?: string; lightSrc?: string; svg?: string }>;
  hero: Record<string, string>;
  band: { light: string };
  marks: Record<string, { source: string; src: string; darkSrc?: string }>;
}

/** Builds the selector with the plugin, runs it, and says what it chose and what was emitted. */
async function run(
  mode: ArtMode,
  from?: ArtworkSources,
): Promise<{ shown: Shown; assets: string[]; code: string }> {
  const dir = mkdtempSync(join(temp, "entry-"));
  writeFileSync(join(dir, "entry.ts"), ENTRY);
  const result = await build({
    root: WEB,
    configFile: false,
    logLevel: "silent",
    plugins: [privateArtPlugin(mode, from)],
    build: {
      write: false,
      ssr: true, // the selector runs while the site is built, not in a browser
      ssrEmitAssets: true,
      assetsInlineLimit: 0,
      minify: false,
      rollupOptions: { input: join(dir, "entry.ts"), preserveEntrySignatures: "strict" },
    },
  });
  const output = [result].flat().flatMap((r) => (r as Rolldown.RolldownOutput).output);
  const chunk = output.find((o) => o.type === "chunk") as Rolldown.OutputChunk;
  const file = join(dir, "out.mjs");
  writeFileSync(file, chunk.code);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { shown } = (await import(/* @vite-ignore */ `file:///${file.replaceAll("\\", "/")}`)) as {
    shown: string;
  };
  warn.mockRestore();
  return {
    shown: JSON.parse(shown) as Shown,
    // "assets/arsenal-small-B3x9Zz_1.svg" -> its content, so a file is known by what it is.
    assets: output.flatMap((o) => (o.type === "asset" ? [String(o.source)] : [])),
    code: chunk.code,
  };
}
const synthetic = (assets: string[]) =>
  assets.flatMap((a) => /<title>Synthetic ([^<]+)<\/title>/.exec(a)?.[1] ?? []).sort();

describe("a public build", () => {
  it("with nothing authorised: badges for all, no artwork file or drawing in it", async () => {
    const { shown, assets, code } = await run("public", nothingAuthorised());
    expect(assets).toHaveLength((CLUBS.length + LEAGUE_IDENTITIES.length) * 2);
    expect(new Set(assets)).toEqual(new Set(badgeFiles().values()));
    expect(shown.marks["premier-league"]?.source).toBe("badge");
    // The hero is the reversed badge, written into the page.
    expect(shown.hero["arsenal"]).toBe(badgeFiles().get("src/identity/badges/arsenal-on.svg")?.trim());
    expect(shown.band.light).toMatch(/arsenal-on/);
    // No crest or mark drawing in the code either.
    const drawings = drawingOutlines();
    expect(drawings.size).toBeGreaterThan(300);
    expect([...drawings].filter(([d]) => code.includes(d))).toEqual([]);
  }, 120_000);

  it("with made-up artwork authorised: that artwork, each theme's version, and no drawing of ours", async () => {
    const { shown, assets } = await run("public", sources());
    expect(synthetic(assets)).toEqual([...approved.keys()].sort());
    expect(shown.hero["arsenal"]).toBe("file");
    expect(shown.crests["juventus"]?.darkSrc).toMatch(/juventus-small-dark/);
    expect(shown.crests["lazio"]?.lightSrc).toMatch(/lazio-small-light/);
    expect(shown.marks["ligue-1"]).toMatchObject({ source: "supplied" });
    expect(shown.marks["ligue-1"]?.darkSrc).toMatch(/ligue-1-dark/);
    expect(shown.marks["serie-a"]?.source).toBe("generated");
  }, 120_000);

  it("Arsenal switched off: its badge, none of its files, everyone else's kept", async () => {
    const { shown, assets, code } = await run("public", sources({ neutralClubs: ["arsenal"] }));
    expect(synthetic(assets)).toEqual([...approved.keys()].filter((p) => !p.includes("/arsenal")).sort());
    expect(shown.hero["arsenal"]).toContain("<rect"); // the badge's rounded square
    expect(shown.crests["chelsea"]?.src).toMatch(/chelsea-small/);
    expect(shown.marks["premier-league"]?.source).toBe("supplied");
    expect(code).not.toContain("supplied/crests/arsenal");
  }, 120_000);

  it("the Premier League switched off: its badge, other marks and every club kept", async () => {
    const { shown, assets } = await run("public", sources({ neutralCompetitions: ["premier-league"] }));
    expect(synthetic(assets)).toEqual(
      [...approved.keys()].filter((p) => !p.includes("premier-league")).sort(),
    );
    expect(shown.marks["premier-league"]?.source).toBe("badge");
    expect(shown.marks["bundesliga"]?.source).toBe("supplied");
    expect(shown.hero["arsenal"]).toBe("file");
  }, 120_000);

  it("a club nobody has drawn: its initials in grey, never another club's artwork", async () => {
    for (const from of [undefined, sources()]) {
      const { shown } = await run("public", from);
      expect(shown.crests["new-club"]).toEqual({ kind: "fallback", svg: unknownBadge("New Club") });
    }
  }, 120_000);

  it("an authorised file missing or changed: a build for the live site stops, a check build shows a badge", async () => {
    const other = join(temp, "broken");
    const list = writeSyntheticArtwork(other, ["arsenal", "chelsea", "lazio"], ["premier-league"]);
    rmSync(join(other, "supplied/crests/arsenal-small.svg"));
    writeFileSync(join(other, "supplied/crests/lazio-light.svg"), "<svg>changed</svg>");
    const live = syntheticSources(other, list);
    expect(() => privateArtPlugin("public", live)).toThrow(
      /arsenal-small.svg is missing[\s\S]*lazio-light.svg is not the authorised file/,
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const check = syntheticSources(other, list, {}, { deployable: false });
    const plugin = privateArtPlugin("public", check);
    expect(plugin.name).toBe("tabletalk-private-art");
    expect(warn.mock.calls.flat().join()).toContain("arsenal-small.svg is missing; showing a neutral badge");
    warn.mockRestore();
    const { assets } = await run("public", check);
    // None of either club's files, not only the bad one.
    expect(synthetic(assets)).toEqual([
      "supplied/crests/chelsea-small.svg",
      "supplied/crests/chelsea.svg",
      "supplied/marks/premier-league.svg",
    ]);
  }, 120_000);

  it.each([
    ["a drawing", "src/identity/crests/arsenal.svg?url"],
    ["a drawing's text", "src/identity/crests/arsenal.svg?raw"],
    ["a mark", "src/identity/marks/premier-league.svg?url"],
    ["the private list", "src/identity/chosen-artwork.private.ts"],
    ["the preview list", "src/identity/chosen-artwork.preview.ts"],
  ])("refuses %s imported by hand", async (_what, path) => {
    const dir = mkdtempSync(join(temp, "hand-"));
    writeFileSync(join(dir, "entry.ts"), `import * as x from "${WEB}/${path}";\nexport default x;`);
    await expect(
      build({
        root: WEB,
        configFile: false,
        logLevel: "silent",
        plugins: [privateArtPlugin("public")],
        build: {
          write: false,
          rollupOptions: { input: join(dir, "entry.ts"), preserveEntrySignatures: "strict" },
        },
      }),
    ).rejects.toThrow(/private artwork in a public build/);
  });
});

describe("the finished build's check, with artwork", () => {
  const PAGE = '<meta http-equiv="content-security-policy" content="x">';
  const arsenal = readFileSync("src/identity/crests/arsenal.svg", "utf8");
  const problems = (name: string, content: string, allowed?: Map<string, string>) => {
    const dir = mkdtempSync(join(temp, "out-"));
    mkdirSync(join(dir, "_astro"));
    writeFileSync(join(dir, "index.html"), PAGE);
    writeFileSync(join(dir, name), content);
    return checkContents(dir, { mode: "public", ...(allowed ? { allowed } : {}) }).join("\n");
  };

  it("finds a drawing however it is put in: a file, another type, a page, a script, a stylesheet", () => {
    expect(problems("_astro/x.Ab3dE5f7.svg", arsenal)).toContain("may not be published (crests/arsenal.svg)");
    expect(problems("_astro/x.Ab3dE5f7.js", arsenal)).toContain("may not be published (crests/arsenal.svg)");
    expect(problems("index.html", `${PAGE}${arsenal}`)).toContain(
      "written into it that may not be published",
    );
    expect(problems("_astro/a.Ab3dE5f7.js", `const s=${JSON.stringify(arsenal)}`)).toContain(
      "crests/arsenal.svg",
    );
    const url = `.a{background:url("data:image/svg+xml,${encodeURIComponent(arsenal).replaceAll("%2C", ",")}")}`;
    expect(problems("_astro/a.Ab3dE5f7.css", url)).toContain("crests/arsenal.svg");
  });

  it("refuses made-up artwork: no test entry can open the real check", () => {
    const made = readFileSync(join(root, "supplied/crests/arsenal.svg"), "utf8");
    expect(problems("_astro/arsenal.Ab3dE5f7.svg", made)).toContain("a drawing that isn't one of");
    expect(problems("_astro/arsenal.Ab3dE5f7.svg", made, new Map([[sha(made), "x"]]))).toBe("");
  });
});

describe("the badges", () => {
  const files = badgeFiles();
  it("are the committed files: a normal and a reversed one for every club and competition", () => {
    expect(files.size).toBe((96 + 5) * 2);
    for (const [path, text] of files)
      expect(readFileSync(path, "utf8").replaceAll("\r\n", "\n"), path).toBe(text);
  });

  const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const light = (hex: string) => {
    const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1);
    const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16) / 255));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) =>
    (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

  it("have letters at 4.5:1 or more, and show on every theme's cards and rows at 3:1 or more", () => {
    const surfaces = [
      "matchday",
      "programme",
      "floodlights",
      "tactics",
      "nightgame",
      "terrace",
      "contrast",
    ].flatMap((theme) => {
      const css = readFileSync(`src/styles/themes/${theme}.css`, "utf8");
      return ["surface", "surface-2"].map((n) => new RegExp(`--${n}: (#\\w+);`).exec(css)![1]!);
    });
    expect(surfaces).toHaveLength(14);
    for (const { slug, band } of [...CLUBS, ...LEAGUE_IDENTITIES]) {
      expect(contrast(band.bg, band.ink), slug).toBeGreaterThanOrEqual(4.5);
      for (const surface of surfaces)
        expect(
          Math.max(contrast(band.bg, surface), contrast(band.accent, surface)),
          `${slug} on ${surface}`,
        ).toBeGreaterThanOrEqual(3);
    }
  });

  it("have a code unique in their league, and for a club without one its initials in grey", () => {
    const codes = CLUBS.map((c) => `${c.leagueId} ${c.short}`);
    expect(new Set(codes).size).toBe(codes.length);
    expect(unknownBadge("New Club")).toContain("#e6e8ea");
    expect(unknownBadge("---")).not.toContain("<path");
  });
});
