import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkBuild, headersFor, parseHeaders, privateArt } from "../../scripts/check-build.mjs";

/** The real public/_headers, which Astro copies into every build. */
const HEADERS = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8");

let dir = "";
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = "";
});

/** A fake build folder with the given files (and the real _headers unless one is given; null leaves it out). */
function build(files: Record<string, string | Uint8Array | null>): string {
  dir = mkdtempSync(join(tmpdir(), "tabletalk-build-"));
  for (const [name, content] of Object.entries({ _headers: HEADERS, ...files })) {
    if (content === null) continue;
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

describe("build check", () => {
  it("a clean build passes", () => {
    const clean = build({
      "index.html": '<link rel="canonical" href="https://tabletalk.example/">',
      "_astro/barlow-condensed-latin-700-normal.abc.woff2": "",
      "_astro/source-sans-3-latin-ext-wght-normal.abc.woff2": "",
    });
    expect(checkBuild(clean)).toEqual([]);
  });

  it("fails on a local address in any page (the old canonical link)", () => {
    const local = build({
      "index.html": '<html>\n<link rel="canonical" href="http://localhost:4321/">',
      "la-liga/index.html": '<meta property="og:url" content="http://127.0.0.1:4321/la-liga/">',
    });
    expect(checkBuild(local)).toEqual([
      'index.html:2: contains "localhost"',
      "la-liga/index.html: has og:url but no og:image (share image)",
      'la-liga/index.html:1: contains "127.0.0.1"',
    ]);
  });

  describe("share images", () => {
    /** The first 24 bytes of a PNG: signature, then the IHDR chunk's length, type, width and height. */
    const png = (width: number, height: number) => {
      const bytes = Buffer.alloc(24);
      Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").copy(bytes);
      bytes.writeUInt32BE(width, 16);
      bytes.writeUInt32BE(height, 20);
      return bytes;
    };
    const page = (image: string) =>
      `<meta property="og:url" content="https://tabletalk.example/la-liga/">\n<meta property="og:image" content="${image}">`;

    it("pass when the page's image is a 1200 x 630 PNG in the build", () => {
      const ok = build({
        "la-liga/index.html": page("https://tabletalk.example/share/la-liga.png"),
        "share/la-liga.png": png(1200, 630),
      });
      expect(checkBuild(ok)).toEqual([]);
    });

    it("fail when the image is missing, the wrong size, not a PNG, elsewhere, or not a full address", () => {
      const problems = checkBuild(
        build({
          "a/index.html": page("https://tabletalk.example/share/none.png"),
          "b/index.html": page("https://tabletalk.example/share/small.png"),
          "c/index.html": page("https://tabletalk.example/share/fake.png"),
          "d/index.html": page("https://other.example/share/la-liga.png"),
          "e/index.html": page("/share/la-liga.png"),
          "share/small.png": png(600, 315),
          "share/fake.png": "not an image",
          "share/la-liga.png": png(1200, 630),
        }),
      );
      expect(problems).toEqual([
        "a/index.html: og:image /share/none.png is not in the build",
        "b/index.html: og:image /share/small.png is 600 x 315, expected 1200 x 630",
        "c/index.html: og:image /share/fake.png is not a PNG",
        'd/index.html: og:image "https://other.example/share/la-liga.png" is not on the page\'s site (https://tabletalk.example)',
        'e/index.html: og:image "/share/la-liga.png" is not a full address',
      ]);
    });
  });

  it("fails on .woff fallbacks and on Cyrillic, Greek or Vietnamese subsets", () => {
    const fonts = build({
      "_astro/barlow-condensed-latin-700-normal.abc.woff": "",
      "_astro/source-sans-3-cyrillic-wght-normal.abc.woff2": "",
      "_astro/source-sans-3-greek-wght-normal.abc.woff2": "",
      "_astro/source-sans-3-vietnamese-wght-normal.abc.woff2": "",
    });
    expect(checkBuild(fonts)).toHaveLength(4);
  });

  it("fails when _headers is missing from the build", () => {
    expect(checkBuild(build({ "index.html": "", _headers: null }))).toEqual([
      "_headers: missing (public/_headers must be copied into the build)",
    ]);
  });

  it("fails when a planned header line is missing", () => {
    const problems = checkBuild(
      build({ "index.html": "", _headers: HEADERS.replace(/^ {2}X-Frame-Options: DENY\r?\n/m, "") }),
    );
    expect(problems).toContain('_headers: rule /* is missing "X-Frame-Options: DENY"');
    expect(problems).toContain('_headers: / gets X-Frame-Options "0 values: ", expected "DENY"');
  });

  it("fails when an /_astro/ file would get two Cache-Control values (no detach)", () => {
    const problems = checkBuild(
      build({ "_astro/site.abc.css": "", _headers: HEADERS.replace(/^ {2}! Cache-Control\r?\n/m, "") }),
    );
    expect(problems).toContain('_headers: rule /_astro/* is missing "! Cache-Control"');
    expect(problems).toContain(
      '_headers: /_astro/site.abc.css gets Cache-Control "2 values: no-cache + public, max-age=31536000, immutable", expected "public, max-age=31536000, immutable"',
    );
  });

  it("fails on a header line without a colon, and on one before any rule", () => {
    const broken = `  X-Early: yes\n${HEADERS.replace("X-Frame-Options: DENY", "X-Frame-Options DENY")}`;
    const problems = checkBuild(build({ "index.html": "", _headers: broken }));
    expect(problems).toContain('_headers: not "Name: value" or "! Name", in before any rule: "X-Early: yes"');
    expect(problems).toContain('_headers: not "Name: value" or "! Name", in /*: "X-Frame-Options DENY"');
  });

  it("accepts the later one-year HSTS and refuses anything else", () => {
    const year = HEADERS.replace("max-age=86400", "max-age=31536000");
    expect(checkBuild(build({ "index.html": "", _headers: year }))).toEqual([]);
    const sub = HEADERS.replace("max-age=86400", "max-age=86400; includeSubDomains");
    expect(checkBuild(build({ "index.html": "", _headers: sub }))).toHaveLength(3);
  });

  it("gives pages, the 404 page and icons the page cache, /_astro/ files the immutable one", () => {
    const { rules, malformed } = parseHeaders(HEADERS);
    expect(malformed).toEqual([]);
    const cache = (path: string) => headersFor(rules, path).get("cache-control");
    for (const path of ["/", "/premier-league/arsenal/", "/no-such-page/", "/favicon.svg", "/sitemap.xml"])
      expect(cache(path)).toEqual(["no-cache"]);
    expect(cache("/_astro/source-sans-3-latin-wght-normal.abc.woff2")).toEqual([
      "public, max-age=31536000, immutable",
    ]);
  });

  it("lets other sites load the share images, and nothing else", () => {
    const { rules } = parseHeaders(HEADERS);
    const corp = (path: string) => headersFor(rules, path).get("cross-origin-resource-policy");
    expect(corp("/share/premier-league.png")).toEqual(["cross-origin"]);
    for (const path of ["/", "/premier-league/", "/icon-512.png", "/_astro/site.abc.css"])
      expect(corp(path)).toEqual(["same-origin"]);
  });

  it("fails when the share images' rule is missing", () => {
    const withoutShare = HEADERS.replace(/^\/share\/\*\r?\n(?: {2}.*\r?\n)+/m, "");
    const problems = checkBuild(build({ "share/tabletalk.png": "", _headers: withoutShare }));
    expect(problems).toContain(
      '_headers: rule /share/* is missing "Cross-Origin-Resource-Policy: cross-origin"',
    );
    expect(problems).toContain(
      '_headers: /share/tabletalk.png gets Cross-Origin-Resource-Policy "same-origin", expected "cross-origin"',
    );
  });
});

describe("private artwork in a build (T2, the last safeguard)", () => {
  const sha = (text: string) => createHash("sha256").update(text).digest("hex");
  // A stand-in for the owner's private files, so these tests run the same in CI.
  const known = {
    hashes: new Map([[sha("PRIVATE-LAZIO-BYTES"), "supplied/crests/lazio-light.webp"]]),
    stems: new Set(["lazio-light", "premier-league"]),
  };
  const pub = { mode: "public" as const, known, allowTestPage: false };

  it("passes a public build with none of it", () => {
    expect(checkBuild(build({ "index.html": "", "_astro/arsenal.Ab3dE5f7.svg": "<svg/>" }), pub)).toEqual([]);
  });

  it("finds a private file under another name, by its bytes", () => {
    const problems = checkBuild(
      build({ "index.html": "", "_astro/innocent.Ab3dE5f7.png": "PRIVATE-LAZIO-BYTES" }),
      pub,
    );
    expect(problems).toEqual([
      "_astro/innocent.Ab3dE5f7.png: private artwork in a public build (same bytes as supplied/crests/lazio-light.webp)",
    ]);
  });

  it("finds a re-encoded private file by its name, but not TableTalk's own SVG of the same name", () => {
    const problems = checkBuild(
      build({
        "index.html": "",
        "_astro/lazio-light.Zz9_x-1Q.webp": "other bytes",
        "_astro/premier-league.Ab3dE5f7.svg": "<svg/>",
      }),
      pub,
    );
    expect(problems).toEqual([
      "_astro/lazio-light.Zz9_x-1Q.webp: private artwork in a public build (named like supplied lazio-light)",
    ]);
  });

  it("fails on a page of a private build checked as public (wrong build mode)", () => {
    const page = '<meta name="tabletalk-artwork" content="private">';
    expect(checkBuild(build({ "index.html": page }), pub)).toEqual([
      "index.html: marked as a private build, in a public build",
    ]);
    // A private build is not searched for private artwork: it is never deployed.
    expect(checkBuild(build({ "index.html": page }), { ...pub, mode: "private" })).toEqual([]);
  });

  it("fails on the browser tests' identity check page outside their build", () => {
    const files = { "index.html": "", "identity-check/crests/index.html": "" };
    expect(checkBuild(build(files), pub)).toEqual([
      "identity-check/crests/index.html: the test-only identity check page is in the build",
    ]);
    expect(checkBuild(build(files), { ...pub, allowTestPage: true })).toEqual([]);
    // The track record page's data states, one folder deeper.
    const state = { "index.html": "", "identity-check/track-record/few/index.html": "" };
    expect(checkBuild(build(state), pub)).toEqual([
      "identity-check/track-record/few/index.html: the test-only identity check page is in the build",
    ]);
  });

  it("knows every fingerprinted supplied file, whether or not the files are on this machine", () => {
    const fixture = JSON.parse(
      readFileSync(new URL("../fixtures/approved-crests.json", import.meta.url), "utf8"),
    ) as {
      files: Record<string, string>;
    };
    const supplied = Object.entries(fixture.files).filter(([name]) => name.startsWith("supplied/"));
    const all = privateArt();
    for (const [name, hash] of supplied) expect(all.hashes.has(hash), name).toBe(true);
  });
});

describe("crest and mark images in a build", () => {
  const pub = {
    mode: "public" as const,
    known: { hashes: new Map<string, string>(), stems: new Set<string>() },
    allowTestPage: false,
  };
  const page = (img: string) => build({ "index.html": `<p>${img} Arsenal</p>` });

  it("accepts images drawn by ClubCrest and LeagueMark", () => {
    expect(
      checkBuild(
        page(
          '<img class="crest" src="/_astro/arsenal-small.Ab3dE5f7.svg" width="20" height="20" alt="" loading="lazy">' +
            '<img class="league-mark league-mark--dark" src="/_astro/ligue-1.Ab3dE5f7.svg" width="16" height="16" alt="">' +
            // Astro writes alt="" as a bare attribute: empty, so decorative.
            '<img class="crest crest--dark" src="/_astro/juventus-small-dark.Ab3dE5f7.svg" width="24" height="24" alt loading="lazy">',
        ),
        pub,
      ),
    ).toEqual([]);
  });

  it("fails on a crest without alt, not square, too small or not from /_astro/", () => {
    const problems = checkBuild(
      page(
        '<img class="crest" src="/_astro/a.Ab3dE5f7.svg" width="20" height="20">' +
          '<img class="crest" src="/_astro/b.Ab3dE5f7.svg" width="24" height="20" alt="">' +
          '<img class="crest" src="/_astro/c.Ab3dE5f7.svg" width="16" height="16" alt="">' +
          '<img class="league-mark" src="https://example.com/m.svg" width="14" height="14" alt="">',
      ),
      pub,
    );
    expect(problems).toEqual([
      "index.html: crest /_astro/a.Ab3dE5f7.svg has no alt attribute",
      "index.html: crest /_astro/b.Ab3dE5f7.svg has no square width and height",
      "index.html: crest /_astro/c.Ab3dE5f7.svg is 16 px, under the 20 px minimum",
      "index.html: mark https://example.com/m.svg is not a same-origin /_astro/ file",
      "index.html: mark https://example.com/m.svg is 14 px, under the 16 px minimum",
    ]);
  });

  it("fails on a crest file shown without ClubCrest", () => {
    expect(checkBuild(page('<img src="/_astro/arsenal-small.Ab3dE5f7.svg" alt="">'), pub)).toEqual([
      "index.html: /_astro/arsenal-small.Ab3dE5f7.svg is a crest or mark not drawn by ClubCrest or LeagueMark",
    ]);
  });
});
