// What a build downloads from the private artwork repository
// (scripts/artwork-files.mjs), with made-up artwork.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ARTWORK_COMMIT, differences, outputs, supplied } from "../../scripts/artwork-files.mjs";
import { approvedArtwork, publishable } from "../../scripts/build-contents.mjs";
import type { Publication } from "../../src/identity/artwork-policy.ts";
import { nothingAuthorised, syntheticSources, writeSyntheticArtwork } from "../fixtures/synthetic-artwork.ts";

const temp = mkdtempSync(join(tmpdir(), "tabletalk-files-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));
const COMMIT = "a".repeat(40);

describe("the files a build downloads", () => {
  const approved = writeSyntheticArtwork(join(temp, "list"));
  const wanted = (change: Partial<Publication> = {}) =>
    supplied(publishable({ ...syntheticSources("", approved, change), approved }).values());

  it("are none while nothing is authorised, or with everything switched off: no commit, no key needed", () => {
    const none = nothingAuthorised();
    expect(outputs(supplied(publishable({ ...none, approved: none.known.approved }).values()), "")).toBe("");
    expect(outputs(wanted({ allNeutral: true }), "")).toBe("");
  });

  it("are exactly the authorised supplied ones, never a drawing already in this repository", () => {
    expect(wanted()).toEqual([...approved.keys()].filter((path) => path !== "marks/serie-a.svg").sort());
  });

  it("leave out a club or a competition that is switched off", () => {
    const files = wanted({ neutralClubs: ["juventus"], neutralCompetitions: ["ligue-1"] });
    expect(files).toHaveLength(wanted().length - 4 - 2);
    expect(files.filter((path) => /juventus|ligue-1/.test(path))).toEqual([]);
  });

  it("are written as whole paths, from one full commit", () => {
    expect(outputs(["supplied/crests/lazio.webp"], COMMIT)).toBe(
      `commit=${COMMIT}\nfiles<<END\n/supplied/crests/lazio.webp\nEND\n`,
    );
    for (const commit of ["", "main", "abc1234"])
      expect(() => outputs(["supplied/crests/lazio.webp"], commit)).toThrow(/full commit/);
  });

  it("number 203 when all are authorised, and the real commit is a full one", () => {
    expect(supplied(approvedArtwork().keys())).toHaveLength(203);
    expect(ARTWORK_COMMIT).toMatch(/^[0-9a-f]{40}$/);
  });
});

describe("the check on the private repository", () => {
  it("passes exactly the approved files, and names one that is missing, changed or extra", () => {
    const dir = join(temp, "check");
    const approved = writeSyntheticArtwork(dir, ["arsenal", "lazio"], ["ligue-1"]);
    expect(differences(dir, approved)).toEqual([]);
    rmSync(join(dir, "supplied/crests/arsenal.svg"));
    writeFileSync(join(dir, "supplied/crests/lazio.svg"), "<svg/>");
    mkdirSync(join(dir, "supplied/art"));
    writeFileSync(join(dir, "supplied/art/home.webp"), "x");
    expect(differences(dir, approved).sort()).toEqual([
      "supplied/art/home.webp is not an approved file",
      "supplied/crests/arsenal.svg is missing",
      "supplied/crests/lazio.svg is not the approved file",
    ]);
  });
});

describe("the workflows", () => {
  const read = (name: string) =>
    readFileSync(`../.github/workflows/${name}`, "utf8").replaceAll("\r\n", "\n");
  /** The step that downloads, from `uses:` to the next step. */
  const download = (text: string) => /uses: [^\n]+\n +with:\n +repository: [\s\S]+?\n\n/.exec(text)?.[0];

  it("the check downloads exactly as the live build does, with a key that isn't kept", () => {
    expect(download(read("site.yml"))).toContain("persist-credentials: false");
    expect(download(read("artwork-check.yml"))).toBe(download(read("site.yml")));
  });

  it("the key is used before any package is installed, and never for a pull request", () => {
    const site = read("site.yml");
    expect(site.indexOf("ssh-key:")).toBeLessThan(site.indexOf("run: npm ci"));
    expect(read("pr-checks.yml")).not.toContain("ARTWORK_DEPLOY_KEY");
    expect(read("artwork-check.yml")).not.toMatch(/pull_request|upload-artifact|npm /);
  });
});
