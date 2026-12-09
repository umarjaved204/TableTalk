// The shared identity architecture (identity-foundation, Phase 5): every club
// crest on a page goes through ClubCrest and every league mark through
// LeagueMark. No other file may reach crest or mark files, the asset lookup
// (assets.ts) or the owner's supplied artwork. Checked here on the source;
// scripts/check-build.mjs checks the same on every built page.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve("src");
/** The only files outside src/identity/ that may use the asset lookup. */
const COMPONENTS = new Set(["components/ClubCrest.astro", "components/LeagueMark.astro"]);
/** What may be imported from src/identity/ by anything else. scene-art: the
 *  home page's private photographs (SceneArt.astro); it reaches no crest or mark. */
const SHARED = /identity\/(art-mode|sizes|types|clubs\/index|leagues|scene-art)\.ts$/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(astro|ts|tsx|js|mjs|css)$/.test(entry.name) ? [path] : [];
  });
}

const files = sources(SRC)
  .map((path) => ({ path, name: relative(SRC, path).replaceAll("\\", "/") }))
  .filter(({ name }) => !name.startsWith("identity/"));

/** Every module specifier a file imports (import ... from, import(), CSS @import, url()). */
function specifiers(text: string): string[] {
  return [
    ...text.matchAll(/\bfrom\s+["']([^"']+)["']/g),
    ...text.matchAll(/\bimport\s*\(\s*["']([^"']+)["']/g),
    ...text.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
    ...text.matchAll(/@import\s+["']([^"']+)["']/g),
    ...text.matchAll(/url\(\s*["']?([^"')]+)/g),
  ].map((m) => m[1] ?? "");
}

describe("the identity architecture", () => {
  it("has files to check", () => {
    expect(files.length).toBeGreaterThan(30);
    expect(files.some((f) => f.name === "components/ClubCrest.astro")).toBe(true);
  });

  it.each(files.map((f) => [f.name, f.path]))(
    "%s reaches crests and marks only through ClubCrest and LeagueMark",
    (name, path) => {
      const text = readFileSync(path, "utf8");
      for (const spec of specifiers(text).filter((s) => s.includes("identity/"))) {
        // No file of artwork, supplied or not, and no private module, ever.
        expect(spec, `${name} imports ${spec}`).not.toMatch(
          /identity\/(crests|marks|supplied|licensed)\/|supplied-files|\.(svg|webp|png)(\?|$)/,
        );
        if (COMPONENTS.has(name)) continue;
        expect(spec, `${name} imports ${spec}: use ClubCrest, LeagueMark or TeamName`).toMatch(SHARED);
      }
      if (!COMPONENTS.has(name))
        expect(text, name).not.toMatch(
          /\b(crestSource|crestInline|leagueMark|leagueMarkUrl|themeFiles)\s*\(/,
        );
    },
  );

  it("draws every crest beside a name with TeamName, from ClubCrest and FavName", () => {
    const team = readFileSync(join(SRC, "components/TeamName.astro"), "utf8");
    expect(team).toContain('import ClubCrest from "./ClubCrest.astro";');
    expect(team).toContain('import FavName from "./FavName.astro";');
    expect(team).toContain("slug={teamSlug(name)}");
    expect(team).toContain('class:list={["crest-row", extra]}');
    // Sizes from decision V1 only: rows and tables, cards and the picker, panels.
    expect(team).toContain("size?: 20 | 24 | 48;");
    const blocks = readFileSync(join(SRC, "styles/blocks.css"), "utf8");
    const row = /\.crest-row \{([^}]*)\}/.exec(blocks)?.[1] ?? "";
    expect(row).toContain("align-items: center;");
    expect(row).toContain("gap: var(--space-2);");
    expect(/\.crest,\s*\.league-mark \{([^}]*)\}/.exec(blocks)?.[1]).toContain("flex: none;");
  });

  it("loads the identity stylesheet on every page, after the blocks it overrides", () => {
    const global = readFileSync(join(SRC, "styles/global.css"), "utf8");
    const blocks = global.indexOf('@import "./blocks.css";');
    const identity = global.indexOf('@import "./identity.css";');
    expect(blocks).toBeGreaterThan(-1);
    expect(identity).toBeGreaterThan(blocks);
    expect(readFileSync(join(SRC, "layouts/Base.astro"), "utf8")).toContain('import "../styles/global.css";');
  });
});
