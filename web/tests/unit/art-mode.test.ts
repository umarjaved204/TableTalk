// Public and private builds (T2, src/identity/art-mode.ts). Fail closed:
// public is the default, any other value than "public" or "private" stops
// the build, and a public build can never contain the owner's supplied
// artwork, whichever way it is reached. These tests run real Vite builds
// (in memory, nothing written) with the site's plugin in each mode.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { build, type Rolldown } from "vite";
import { ART_ENV, artMode, refuseUnsafeDeploy, type ArtMode } from "../../src/identity/art-mode.ts";
import { isPrivateArt, privateArtPlugin, type ArtworkSources } from "../../src/identity/art-plugin.ts";
import { nothingAuthorised } from "../fixtures/synthetic-artwork.ts";

const WEB = resolve(".").replaceAll("\\", "/");
const temp = mkdtempSync(join(tmpdir(), "tabletalk-art-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

/** Builds `code` as an entry with the plugin in `mode`; the emitted file names, or the error. */
async function bundle(
  mode: ArtMode,
  code: string,
  root = WEB,
  sources?: ArtworkSources,
): Promise<{ assets: string[]; code: string }> {
  const dir = mkdtempSync(join(temp, "entry-"));
  const entry = join(dir, "entry.ts");
  writeFileSync(entry, code);
  return bundleFile(mode, entry, root, sources);
}

/** Builds an entry file that is already on disk. */
async function bundleFile(
  mode: ArtMode,
  entry: string,
  root: string,
  sources?: ArtworkSources,
): Promise<{ assets: string[]; code: string }> {
  const result = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [privateArtPlugin(mode, sources)],
    build: {
      write: false,
      assetsInlineLimit: 0,
      rollupOptions: { input: entry, preserveEntrySignatures: "strict" },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]).flatMap(
    (r) => (r as Rolldown.RolldownOutput).output,
  );
  return {
    // Emitted files by their own name ("assets/lazio-light-B3x9.webp" -> "lazio-light-B3x9.webp").
    assets: outputs.filter((o) => o.type === "asset").map((o) => o.fileName.replace(/^.*\//, "")),
    code: outputs
      .filter((o) => o.type === "chunk")
      .map((o) => (o as Rolldown.OutputChunk).code)
      .join("\n"),
  };
}

const ALL_CRESTS = `
import { crestSource, leagueMark } from "${WEB}/src/identity/assets.ts";
import { CLUBS } from "${WEB}/src/identity/clubs/index.ts";
export const crests = CLUBS.flatMap((c) => [crestSource(c.slug, c.name, "small"), crestSource(c.slug, c.name, "full")]);
export const marks = ["premier-league", "bundesliga", "la-liga", "serie-a", "ligue-1"].map(leagueMark);
`;

const suppliedPresent = existsSync(resolve("src/identity/supplied/crests/lazio.webp"));

describe("the build mode", () => {
  it("is public when TABLETALK_ART is unset or empty, and only then without saying so", () => {
    expect(ART_ENV).toBe("TABLETALK_ART");
    expect(artMode({})).toBe("public");
    expect(artMode({ TABLETALK_ART: "" })).toBe("public");
    expect(artMode({ TABLETALK_ART: "public" })).toBe("public");
    expect(artMode({ TABLETALK_ART: "private" })).toBe("private");
  });

  it.each(["Private", "PRIVATE", "true", "1", "yes", "owner", " private", "public "])(
    'stops the build for anything else ("%s")',
    (value) => {
      expect(() => artMode({ TABLETALK_ART: value })).toThrow(/must be "public" or "private"/);
    },
  );

  it("knows which files are private artwork, by place, whatever the query or separator", () => {
    expect(isPrivateArt("C:\\site\\web\\src\\identity\\supplied\\crests\\lazio.webp?url")).toBe(true);
    expect(isPrivateArt("/site/web/src/identity/supplied/marks/ligue-1-dark.webp")).toBe(true);
    expect(isPrivateArt("/site/web/src/identity/supplied-files.private.ts")).toBe(true);
    // Any depth and any type, not only the folders and types used today.
    expect(isPrivateArt("/site/web/src/identity/supplied/crests/new/lazio.webp")).toBe(true);
    expect(isPrivateArt("/site/web/src/identity/supplied/photos/ground.bmp")).toBe(true);
    expect(isPrivateArt("/site/web/src/identity/supplied/crests/README.md")).toBe(false);
    expect(isPrivateArt("/site/web/src/identity/supplied-files.ts")).toBe(false);
    expect(isPrivateArt("/site/web/src/identity/crests/lazio.svg?url")).toBe(false);
  });

  it("with a public address, refuses a private build, a test build and test data", () => {
    const SITE_URL = "https://tabletalk.fyi";
    expect(() => refuseUnsafeDeploy({ SITE_URL })).not.toThrow();
    expect(() => refuseUnsafeDeploy({ SITE_URL, TABLETALK_ART: "public" })).not.toThrow();
    for (const [name, value] of [
      ["TABLETALK_ART", "private"],
      ["TABLETALK_IDENTITY_CHECK", "1"],
      ["TABLETALK_IDENTITY_CHECK", "0"], // set at all is a mistake here
      ["TABLETALK_DATA_DIR", ".e2e-data"],
    ] as const) {
      expect(() => refuseUnsafeDeploy({ SITE_URL, [name]: value })).toThrow(`refused with ${name}`);
      // Without a public address each is an ordinary local build.
      expect(() => refuseUnsafeDeploy({ [name]: value })).not.toThrow();
    }
    expect(() => refuseUnsafeDeploy({ SITE_URL, TABLETALK_ART: "Private" })).toThrow(/must be "public"/);
    expect(readText("astro.config.mjs")).toContain("refuseUnsafeDeploy();");
  });

  it("is read by the site's build config and every page's head, and CI sets public explicitly", () => {
    const config = readText("astro.config.mjs");
    expect(config).toContain("artMode()");
    expect(config).toContain("privateArtPlugin(");
    expect(readText("src/layouts/Base.astro")).toContain("PRIVATE_MARKER");
    for (const file of ["../.github/workflows/site.yml", "../.github/workflows/pr-checks.yml"])
      expect(readText(file), file).toMatch(/TABLETALK_ART: public/);
    // The deploy job refuses a build carrying the private marker.
    expect(readText("../.github/workflows/site.yml")).toContain('name="tabletalk-artwork"');
  });
});

describe("a public build", () => {
  it("resolves every crest and mark to TableTalk's own files and emits no supplied artwork", async () => {
    const out = await bundle("public", ALL_CRESTS, WEB, nothingAuthorised());
    expect(out.assets.filter((n) => /\.(webp|png|jpe?g|avif)$/.test(n))).toEqual([]);
    expect(out.assets.filter((n) => n.endsWith(".svg")).length).toBeGreaterThanOrEqual(96 * 2 + 5);
    // No address of an image file other than TableTalk's SVGs anywhere in the code.
    expect(out.code).not.toMatch(/\/assets\/[\w.-]+\.(webp|png|jpe?g|avif)/);
  }, 120_000);

  it("fails on a private file imported directly, planted where supplied art lives", async () => {
    const root = mkdtempSync(join(temp, "planted-"));
    mkdirSync(join(root, "src/identity/supplied/crests"), { recursive: true });
    writeFileSync(join(root, "src/identity/supplied/crests/planted.webp"), "RIFF0000WEBPVP8X planted");
    const code = `import url from "${root.replaceAll("\\", "/")}/src/identity/supplied/crests/planted.webp?url";\nexport default url;`;
    await expect(bundle("public", code, root)).rejects.toThrow(/private artwork in a public build/);
    // The same file is allowed in a private build.
    const priv = await bundle("private", code, root);
    expect(priv.assets.some((n) => n.startsWith("planted"))).toBe(true);
  }, 120_000);

  // Every way a file can get into a build without a plain import of its path.
  const ART = "src/identity/supplied/crests/planted.webp";
  it.each([
    [
      "through a chain of modules",
      ART,
      { "a.ts": `export { u } from "./b";`, "b.ts": `import u from "./${ART}?url";\nexport { u };` },
      `export { u } from "./a";`,
    ],
    ["by a dynamic import", ART, {}, `export default () => import("./${ART}?url");`],
    [
      "by a glob",
      ART,
      {},
      `export default import.meta.glob("./src/identity/supplied/crests/*.webp", { eager: true });`,
    ],
    ["from a stylesheet", ART, { "s.css": `.x { background: url("./${ART}"); }` }, `import "./s.css";`],
    [
      "from a stylesheet's @import",
      ART,
      { "s.css": `@import "./t.css";`, "t.css": `.x { background: url("./${ART}"); }` },
      `import "./s.css";`,
    ],
    ["by new URL()", ART, {}, `export default new URL("./${ART}", import.meta.url).href;`],
    [
      "from a new subfolder",
      "src/identity/supplied/crests/new/planted.webp",
      {},
      `import u from "./src/identity/supplied/crests/new/planted.webp?url";\nexport default u;`,
    ],
    [
      "copied elsewhere and renamed",
      "src/assets/photo.webp",
      {},
      `import u from "./src/assets/photo.webp?url";\nexport default u;`,
    ],
    [
      "copied elsewhere under another type",
      "src/assets/data.bin",
      {},
      `import u from "./src/assets/data.bin?url";\nexport default u;`,
    ],
  ] as [string, string, Record<string, string>, string][])(
    "fails on a private file reached %s",
    async (_how, art, modules, entry) => {
      const root = mkdtempSync(join(temp, "route-"));
      const put = (name: string, content: string | Buffer) => {
        mkdirSync(dirname(join(root, name)), { recursive: true });
        writeFileSync(join(root, name), content);
      };
      put(art, Buffer.from("RIFF0000WEBPVP8X planted", "latin1"));
      for (const [name, content] of Object.entries(modules)) put(name, content);
      put("entry.ts", entry);
      await expect(bundleFile("public", join(root, "entry.ts"), root)).rejects.toThrow(
        /private artwork in a public build/,
      );
    },
    120_000,
  );

  it("may have a decorative scene the owner authorised, and fails on a changed copy of it", async () => {
    const scene = resolve("src/art/scenes/league-stadium.webp");
    const root = mkdtempSync(join(temp, "scene-"));
    writeFileSync(join(root, "league-stadium.webp"), Buffer.concat([readFileSync(scene), Buffer.from([0])]));
    const use = (dir: string) =>
      `import url from "${dir.replaceAll("\\", "/")}/league-stadium.webp?url";\nexport default url;`;
    const out = await bundle("public", use(dirname(scene)));
    expect(out.assets).toHaveLength(1);
    await expect(bundle("public", use(root), root)).rejects.toThrow(/is a bitmap that isn't authorised/);
  }, 120_000);

  it("fails on the private module imported by hand", async () => {
    const code = `import { SUPPLIED_URLS } from "${WEB}/src/identity/supplied-files.private.ts";\nexport default SUPPLIED_URLS;`;
    await expect(bundle("public", code)).rejects.toThrow(/private artwork in a public build/);
  }, 120_000);
});

describe("a private build", () => {
  it.runIf(suppliedPresent)(
    "takes the supplied files, theme variants included, where they are present",
    async () => {
      const out = await bundle("private", ALL_CRESTS);
      const webps = out.assets.filter((n) => n.endsWith(".webp"));
      const onDisk = readdirSync(resolve("src/identity/supplied/crests")).filter((n) => n.endsWith(".webp"));
      expect(webps.length).toBeGreaterThanOrEqual(onDisk.length);
      for (const stem of ["lazio-light", "lazio-small-light", "juventus-dark", "venezia-small-dark"])
        expect(
          webps.some((n) => n.startsWith(`${stem}-`) || n.startsWith(`${stem}.`)),
          stem,
        ).toBe(true);
    },
    120_000,
  );
});

function readText(path: string): string {
  return readFileSync(resolve(path), "utf8");
}
