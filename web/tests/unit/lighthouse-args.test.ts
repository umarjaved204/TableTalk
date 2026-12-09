import { describe, expect, it } from "vitest";
import { lighthouseTarget } from "../../scripts/lighthouse-args.mjs";

/** Every folder exists except "missing". */
const exists = (path: string) => path !== "missing";

describe("what npm run lighthouse measures", () => {
  it("measures dist/ when no folder is named", () => {
    expect(lighthouseTarget([], exists)).toEqual({ live: null, folder: "dist", gzip: true, target: "dist" });
  });

  // The bug found in December 2026: a folder named first was skipped and dist/ measured instead.
  it("measures the folder named, given first", () => {
    expect(lighthouseTarget(["dist-private"], exists).folder).toBe("dist-private");
  });

  it("measures the folder named, wherever it is among the options", () => {
    expect(lighthouseTarget(["--uncompressed", "dist-private"], exists)).toMatchObject({
      folder: "dist-private",
      gzip: false,
      target: "dist-private",
    });
    expect(lighthouseTarget(["dist-private", "--uncompressed"], exists).folder).toBe("dist-private");
  });

  it("stops when the named folder doesn't exist, instead of measuring another", () => {
    expect(() => lighthouseTarget(["missing"], exists)).toThrow(/no build folder missing/);
  });

  it("measures the live site with --live, and nothing local", () => {
    expect(lighthouseTarget(["--live", "https://tabletalk.fyi/page"], exists)).toEqual({
      live: "https://tabletalk.fyi",
      folder: null,
      gzip: true,
      target: "https://tabletalk.fyi",
    });
  });

  it("refuses a folder and --live together, and --uncompressed with --live", () => {
    expect(() => lighthouseTarget(["dist-private", "--live", "https://tabletalk.fyi"], exists)).toThrow(
      /both/,
    );
    expect(() => lighthouseTarget(["--live", "https://tabletalk.fyi", "--uncompressed"], exists)).toThrow(
      /--uncompressed/,
    );
  });
});
