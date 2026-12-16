// What a build may contain (scripts/build-contents.mjs): every file must be
// one the site is meant to have, judged by its content. The planted files
// are stand-ins, so these tests run the same in CI, which has none of the
// owner's private files.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  authorise,
  authorisedScenes,
  checkContents,
  fingerprint,
  sniff,
  staticFiles,
} from "../../scripts/build-contents.mjs";
import { privateArt } from "../../scripts/check-build.mjs";

const temp = mkdtempSync(join(tmpdir(), "tabletalk-contents-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const PAGE = '<meta http-equiv="content-security-policy" content="default-src \'self\'">';
const PRIVATE_PAGE = `${PAGE}<meta name="tabletalk-artwork" content="private">`;
const WEBP = Buffer.concat([Buffer.from("RIFF\x10\0\0\0WEBPVP8 ", "latin1"), Buffer.alloc(600, 7)]);
const PNG = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(600, 7)]);
const JPEG = Buffer.concat([Buffer.from("ffd8ffe0", "hex"), Buffer.alloc(600, 7)]);
const PDF = Buffer.from("%PDF-1.7 a review");
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h9"/></svg>';
const sha = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");

/** What these small builds are allowed to have. */
const expected = {
  statics: new Map([
    ["icon-192.png", sha(PNG)],
    ["fonts/licence.txt", sha("A licence\n")],
  ]),
  own: new Set([sha(SVG)]),
  supplied: new Set([sha(WEBP)]),
};
const GOOD = {
  "index.html": PAGE,
  "404.html": PAGE,
  "about/index.html": PAGE,
  "premier-league/index.html": PAGE,
  "premier-league/matches/index.html": PAGE,
  "ligue-1/paris-saint-germain/index.html": PAGE,
  "_astro/arsenal.Ab3dE5f7.svg": SVG,
  "_astro/site.Ab3dE5f7.css": ".a{mask:url(\"data:image/svg+xml,%3Csvg xmlns='x'%3E\")}",
  "_astro/text-latin-400.Ab3dE5f7.woff2": "wOF2....",
  "icon-192.png": PNG,
  "fonts/licence.txt": "A licence\r\n", // a Windows checkout's line endings
  "robots.txt": "User-agent: *\n",
  _headers: "/*\n",
};

function check(
  extra: Record<string, string | Buffer>,
  mode: "public" | "private" = "public",
  allowTestPage = false,
): string[] {
  const dir = mkdtempSync(join(temp, "b-"));
  const base =
    mode === "public"
      ? GOOD
      : Object.fromEntries(Object.entries(GOOD).map(([n, c]) => [n, c === PAGE ? PRIVATE_PAGE : c]));
  for (const [name, content] of Object.entries({ ...base, ...extra })) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return checkContents(dir, { mode, allowTestPage, ...expected });
}

describe("what a build may contain", () => {
  it("accepts the site's own pages and files, in both modes", () => {
    expect(check({})).toEqual([]);
    expect(check({ "_astro/lazio.Ab3dE5f7.webp": WEBP }, "private")).toEqual([]);
  });

  it.each([
    ["a private file, its own name", "_astro/lazio.Ab3dE5f7.webp", WEBP, "(a WebP file)"],
    ["re-encoded and renamed", "_astro/photo.Ab3dE5f7.jpg", JPEG, "(a JPEG file)"],
    ["in the share images", "share/banner.png", PNG, "(a PNG file)"],
    ["with no extension", "_astro/blob", WEBP, "(a WebP file)"],
    ["under a script's extension", "_astro/code.Ab3dE5f7.js", WEBP, "a WebP file named .js"],
    ["under an allowed file's name", "robots.txt", JPEG, "a JPEG file named robots.txt"],
    ["in place of an icon", "icon-192.png", JPEG, "not the file in scripts/static-files.json"],
  ])("refuses a picture %s", (_what, name, bytes, reason) => {
    const problems = check({ [name]: bytes });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(name);
    expect(problems[0]).toContain(reason);
  });

  it.each([
    ["a page", "about/index.html", `${PAGE}<img src="data:image/webp;base64,AAAA">`, "data:image/webp"],
    [
      "a stylesheet",
      "_astro/a.Ab3dE5f7.css",
      ".a{background:url(data:image/png;base64,AA)}",
      "data:image/png",
    ],
    ["a script", "_astro/a.Ab3dE5f7.js", `x="${WEBP.toString("base64")}"`, "long encoded run"],
    ["a script, as hex", "_astro/a.Ab3dE5f7.js", `x="${WEBP.toString("hex")}"`, "long encoded run"],
  ])("refuses a picture written into %s", (_what, name, text, reason) => {
    expect(check({ [name]: text }).join()).toContain(reason);
  });

  it("refuses a drawing it doesn't know, and a picture inside a drawing", () => {
    const wrapped = '<svg xmlns="http://www.w3.org/2000/svg"><image href="/x"/></svg>';
    expect(check({ "_astro/new.Ab3dE5f7.svg": wrapped })).toEqual([
      "_astro/new.Ab3dE5f7.svg: a drawing that isn't one of TableTalk's crests or marks",
      "_astro/new.Ab3dE5f7.svg: has a picture inside a drawing",
    ]);
  });

  it.each(["public", "private"] as const)("refuses the test-only pages in a real %s build", (mode) => {
    const page = mode === "public" ? PAGE : PRIVATE_PAGE;
    const tests = {
      "identity-check/crests/index.html": page,
      "identity-check/track-record/few/index.html": page,
    };
    expect(check(tests, mode)).toEqual([
      "identity-check/crests/index.html: a test-only page in a real build",
      "identity-check/track-record/few/index.html: a test-only page in a real build",
    ]);
    expect(check(tests, mode, true), "the browser tests' own build").toEqual([]);
    // Under another name, or deeper, it is simply not one of the site's pages.
    expect(check({ "preview/few/index.html": page }, mode, true)).toEqual([
      "preview/few/index.html: not one of the site's pages",
    ]);
  });

  it.each(["public", "private"] as const)("refuses review documents and reports in a %s build", (mode) => {
    for (const [name, content] of [
      ["review.html", "<h1>Review</h1>"],
      ["about/review/index.html", "<h1>Review</h1>"],
      ["lighthouse-log.txt", "LCP"],
      ["audit.json", "{}"],
      ["_astro/report.Ab3dE5f7.json", "{}"],
      ["plan.pdf", PDF],
    ] as const)
      expect(check({ [name]: content }, mode).join(), name).toContain(name);
    // A review saved over a real page isn't a page this site built.
    expect(check({ "about/index.html": "<h1>Review</h1>" })).toEqual([
      "about/index.html: not a page this site built (no Content Security Policy)",
    ]);
  });

  it("wants the private marker on every page of a private build (the deploy job looks for it)", () => {
    expect(check({ "about/index.html": PAGE }, "private")).toEqual([
      "about/index.html: a page of a private build without the private marker",
    ]);
  });

  it("in a private build, allows only the owner's approved files, byte for byte", () => {
    expect(check({ "_astro/lazio.Ab3dE5f7.webp": JPEG }, "private")).toEqual([
      "_astro/lazio.Ab3dE5f7.webp: not expected in a private build (a JPEG file)",
    ]);
  });
});

describe("authorising a fixed file", () => {
  const listed = new Map([
    ["a.png", "1"],
    ["b.png", "2"],
    ["c.png", "3"],
  ]);
  const actual = new Map([
    ["a.png", "1"],
    ["b.png", "changed"],
    ["new.png", "4"],
  ]);

  it("accepts nothing that isn't named", () => {
    const { next, pending } = authorise(listed, actual, []);
    expect(next).toEqual(listed);
    expect(pending).toEqual(["changed: b.png", "removed: c.png", "new: new.png"]);
  });

  it("accepts only the named files, and still reports the rest", () => {
    const { next, pending } = authorise(listed, actual, ["b.png", "c.png"]);
    expect([...next]).toEqual([
      ["a.png", "1"],
      ["b.png", "changed"],
    ]);
    expect(pending).toEqual(["new: new.png"]);
  });
});

describe("the lists the check uses", () => {
  it("static-files.json is public/ as it is now (node scripts/build-contents.mjs --update)", () => {
    const root = resolve("public");
    const names = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => relative(root, join(e.parentPath, e.name)).replaceAll("\\", "/"))
      .filter((name) => name !== "_headers");
    expect(new Map(names.map((n) => [n, fingerprint(n, readFileSync(join(root, n)))]))).toEqual(
      new Map([...staticFiles()].sort(([a], [b]) => names.indexOf(a) - names.indexOf(b))),
    );
  });

  // The owner authorised these four files and no others (16 Dec 2026). Written
  // out here too, so the list can't grow without this test changing.
  const SCENES = {
    "home-goal-net.webp": "e27a68e6b80aefd038b305ccb9874e7e9091d70cf7253d21337f072c2faafa99",
    "home-stadium.webp": "b3db0434bd51beb736e5dd4db414bc1211bcd9037092eccde89f327872d632aa",
    "league-stadium.webp": "ef7d57632bf74bbccc9ad0bb99a601d7534ddf7d0d9ea0cebdcca1c217f1dd5f",
    "team-stadium.webp": "b08c8ca37cb1ec61f8bfaef1af2a698df1caf6b727a5a2c28af5bbe0cdc6db8e",
  };
  const scene = (name: string) => readFileSync(join("src/art/scenes", name));

  it("exactly four decorative scenes are authorised, and the files are exactly those", () => {
    expect(Object.fromEntries([...authorisedScenes()].map(([hash, name]) => [name, hash]))).toEqual(SCENES);
    const onDisk = readdirSync("src/art/scenes").filter((name) => !/\.(md|json)$/.test(name));
    expect(Object.fromEntries(onDisk.map((name) => [name, sha(scene(name))]))).toEqual(SCENES);
  });

  it.each(["public", "private"] as const)("a %s build may have those scenes, byte for byte", (mode) => {
    for (const name of Object.keys(SCENES)) {
      const built = `_astro/${name.replace(".webp", ".Ab3dE5f7.webp")}`;
      expect(check({ [built]: scene(name) }, mode)).toEqual([]);
      const changed = Buffer.concat([scene(name), Buffer.from([0])]);
      expect(check({ [built]: changed }, mode)).toEqual([
        `${built}: not expected in a ${mode} build (a WebP file)`,
      ]);
      expect(check({ [`share/${name}`]: scene(name) }, mode), "only where the build puts it").toHaveLength(1);
    }
  });

  it("the deploy job's own look at the pictures uses the same two lists", () => {
    const workflow = readFileSync("../.github/workflows/site.yml", "utf8");
    for (const list of ["web/src/identity/authorised-artwork.json", "web/src/art/scenes/authorised.json"]) {
      expect(workflow.match(/checkout --quiet FETCH_HEAD -- .*/)?.[0]).toContain(list);
      expect(workflow.match(/grep -qF .*/)?.[0]).toContain(`../${list}`);
    }
  });
});

describe("the public repository", () => {
  const root = resolve("..");
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);

  it("tracks only the READMEs in the private artwork folders", () => {
    expect(tracked.filter((f) => f.startsWith("web/src/identity/supplied/")).sort()).toEqual([
      "web/src/identity/supplied/crests/README.md",
      "web/src/identity/supplied/marks/README.md",
    ]);
  });

  it("ignores anything put in those folders, whatever its type or depth, but not the READMEs", () => {
    const at = (name: string) => `web/src/identity/supplied/${name}`;
    const ignored = (name: string) =>
      spawnSync("git", ["check-ignore", "--no-index", "-q", at(name)], { cwd: root }).status === 0;
    for (const name of [
      "crests/a.webp",
      "crests/a.png",
      "marks/a.svg",
      "art/a.jpg",
      "art/new/a.psd",
      "new/a.webp",
    ])
      expect(ignored(name), name).toBe(true);
    for (const folder of ["crests", "marks"]) expect(ignored(`${folder}/README.md`), folder).toBe(false);
  });

  it("tracks no private file under any name, and no pictures but the site's, the charts' and the authorised scenes", () => {
    const { hashes } = privateArt();
    const problems: string[] = [];
    for (const name of tracked) {
      let bytes: Buffer;
      try {
        bytes = readFileSync(join(root, name));
      } catch {
        continue; // deleted here, not yet committed
      }
      if (hashes.has(sha(bytes))) problems.push(`${name}: same bytes as ${hashes.get(sha(bytes))}`);
      const kind = sniff(bytes);
      const known =
        /^reports\/figures\/[\w-]+\.png$/.test(name) ||
        staticFiles().has(name.slice("web/public/".length)) ||
        (name.startsWith("web/src/art/scenes/") && authorisedScenes().has(sha(bytes)));
      if (kind && !known) problems.push(`${name}: a ${kind} file`);
    }
    expect(problems).toEqual([]);
  });
});
