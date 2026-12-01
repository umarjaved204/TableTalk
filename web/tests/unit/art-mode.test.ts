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
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { build, type Rolldown } from "vite";
import {
  ART_ENV,
  artMode,
  isPrivateArt,
  privateArtPlugin,
  type ArtMode,
} from "../../src/identity/art-mode.ts";

const WEB = resolve(".").replaceAll("\\", "/");
const temp = mkdtempSync(join(tmpdir(), "tabletalk-art-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

/** Builds `code` as an entry with the plugin in `mode`; the emitted file names, or the error. */
async function bundle(mode: ArtMode, code: string, root = WEB): Promise<{ assets: string[]; code: string }> {
  const dir = mkdtempSync(join(temp, "entry-"));
  const entry = join(dir, "entry.ts");
  writeFileSync(entry, code);
  const result = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [privateArtPlugin(mode)],
    build: {
      write: false,
      assetsInlineLimit: 0,
      rollupOptions: { input: entry },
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
    expect(isPrivateArt("/site/web/src/identity/supplied/crests/README.md")).toBe(false);
    expect(isPrivateArt("/site/web/src/identity/supplied-files.ts")).toBe(false);
    expect(isPrivateArt("/site/web/src/identity/crests/lazio.svg?url")).toBe(false);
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
    const out = await bundle("public", ALL_CRESTS);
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
