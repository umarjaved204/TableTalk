// Switching artwork off, on a whole site (playwright.artwork.config.ts, npm
// run test:artwork): made-up artwork is "authorised" for every club and
// competition but these, which must show their neutral badge everywhere:
//   Arsenal, Borussia Dortmund and the Premier League   switched off
//   Chelsea                                             authorisation ended
//   Everton                                             never authorised
// Every other club and competition keeps its artwork. Nothing of the five is
// anywhere in the built site.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import type { Page } from "@playwright/test";
import { CLUBS } from "../../src/identity/clubs/index.ts";
import { ARTWORK_OUT_DIR, ENDED, NEVER, OFF } from "../fixtures/artwork-site.ts";
import { THEME_IDS, openAs } from "./helpers.ts";
import { expect, test } from "./test.ts";

const CLUBS_OFF = [...OFF.neutralClubs, ENDED, NEVER];
const REGISTERED = new Set(CLUBS.map((club) => club.slug));
const LEAGUES = ["premier-league", "bundesliga", "la-liga", "serie-a", "ligue-1"];

/** Every crest and mark on the page: whose it is, and whether it is a badge. */
async function pictures(page: Page) {
  return page.evaluate(async (leagues) => {
    const badge = async (el: Element) => {
      if (!(el instanceof HTMLImageElement)) return el.outerHTML;
      return (await fetch(el.src)).text();
    };
    const all = [...document.querySelectorAll("img.crest, svg.crest, img.league-mark")];
    const holder = (el: Element) => el.closest("template") ?? el;
    return Promise.all(
      all.map(async (el) => {
        const svg = await badge(el);
        const made = /<title>Synthetic [^<]*?(?:crests|marks)\/([^<]+)\.svg<\/title>/.exec(svg)?.[1] ?? null;
        const file = el instanceof HTMLImageElement ? new URL(el.src).pathname.split("/").pop()! : null;
        const named = file
          ?.replace(/\.[\w-]{8}\.svg$/, "")
          .replace(/(-small)?(-dark|-light)?$/, "")
          .replace(/-on$/, "");
        const mark = el.classList.contains("league-mark");
        return {
          kind: mark ? "competition" : "club",
          // Written into the page: the hero's badge, or a club nobody has drawn.
          slug:
            named ??
            el.closest("[data-team]")?.getAttribute("data-team") ??
            location.pathname.split("/")[2] ??
            "",
          grey: svg.includes('fill="#e6e8ea"'),
          artwork: made,
          size: Number(el.getAttribute("width")),
          alt: el.getAttribute("alt"),
          known: !mark || leagues.includes(named ?? ""),
          shown: holder(el) === el,
        };
      }),
    );
  }, LEAGUES);
}

/** Each picture is a badge exactly when its club or competition is off. */
async function expectRight(
  page: Page,
  what: string,
): Promise<{ clubs: Set<string>; competitions: Set<string> }> {
  const seen = { clubs: new Set<string>(), competitions: new Set<string>() };
  for (const p of await pictures(page)) {
    // A club the registry doesn't know (the test data has some): its initials in grey.
    const unknown = p.kind === "club" && !REGISTERED.has(p.slug);
    expect(p.grey, `${what}: ${p.slug} grey`).toBe(unknown);
    if (unknown) continue;
    const off = p.kind === "club" ? CLUBS_OFF.includes(p.slug) : OFF.neutralCompetitions.includes(p.slug);
    expect(p.known, `${what}: ${p.slug}`).toBe(true);
    expect(p.artwork === null, `${what}: ${p.kind} ${p.slug} shows ${p.artwork ?? "a badge"}`).toBe(off);
    if (p.artwork !== null)
      expect(p.artwork.startsWith(p.slug), `${what}: ${p.artwork} for ${p.slug}`).toBe(true);
    (p.kind === "club" ? seen.clubs : seen.competitions).add(p.slug);
  }
  return seen;
}

// CSP allows no fetch (connect-src 'none'), and these tests read each picture's file.
test.use({ bypassCSP: true });

// Where each picture must turn up at least once: the parts the owner listed.
const PLACES: [string, string, { clubs?: string[]; competitions?: string[] }][] = [
  [
    "home page: league cards, navigation, team picker, footer",
    "/",
    { clubs: ["arsenal", "liverpool"], competitions: LEAGUES },
  ],
  [
    "league page: table, chances, heatmap, race chart, next matches",
    "/premier-league/",
    { clubs: ["arsenal", "chelsea", "everton", "liverpool"], competitions: ["premier-league", "bundesliga"] },
  ],
  [
    "another league",
    "/bundesliga/",
    { clubs: ["borussia-dortmund", "bayern-munich"], competitions: ["bundesliga"] },
  ],
  ["matches page", "/premier-league/matches/", { clubs: ["arsenal"] }],
  [
    "Arsenal's page: hero, next and recent matches",
    "/premier-league/arsenal/",
    { clubs: ["arsenal"], competitions: ["premier-league"] },
  ],
  [
    "an unaffected club's page",
    "/premier-league/liverpool/",
    { clubs: ["liverpool"], competitions: ["premier-league"] },
  ],
  ["a page of a league with no numbers today", "/la-liga/barcelona/", { competitions: ["la-liga"] }],
  [
    "track record: comparison tables and scored matches",
    "/track-record/",
    { competitions: ["premier-league", "la-liga", "serie-a"] },
  ],
  ["methodology", "/methodology/", { competitions: LEAGUES }],
  ["about", "/about/", { competitions: LEAGUES }],
];
for (const [what, path, must] of PLACES) {
  test(`${what}: badges for what is off, artwork for the rest`, async ({ page }) => {
    await openAs(page, path, "matchday", 1280);
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    const seen = await expectRight(page, path);
    for (const slug of must.clubs ?? []) expect(seen.clubs, `${slug} is on the page`).toContain(slug);
    for (const slug of must.competitions ?? [])
      expect(seen.competitions, `${slug} is on the page`).toContain(slug);
  });
}

test("a switched-off favourite works as any other: panel, picker and star", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "tabletalk-favourite",
      JSON.stringify({ v: 1, team: "arsenal", name: "Arsenal", league: "premier_league" }),
    ),
  );
  await openAs(page, "/", "matchday", 1280);
  const panel = page.locator(".your-team-slot");
  await expect(panel).toContainText("Arsenal");
  const crest = panel.locator(".crest").first();
  await expect(crest).toHaveAttribute("width", "48");
  await expect(crest).toHaveAttribute("src", /\/arsenal\.[\w-]{8}\.svg$/);
  await expectRight(page, "home with Arsenal chosen");
  await page.getByRole("button", { name: "Your team", exact: true }).click();
  await expect(page.locator("#favourite").getByText("Arsenal").first()).toBeVisible();
});

test("a club with artwork: its full crest in the panel, small ones in the match, no other full crest fetched", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(new URL(r.url()).pathname.split("/").pop()!));
  await page.addInitScript(() =>
    localStorage.setItem(
      "tabletalk-favourite",
      JSON.stringify({ v: 1, team: "liverpool", name: "Liverpool", league: "premier_league" }),
    ),
  );
  await openAs(page, "/", "matchday", 1280);
  const files = (sel: string) =>
    page.locator(sel).evaluateAll((imgs) =>
      imgs
        .filter((i) => i.checkVisibility())
        .map((i) =>
          new URL((i as HTMLImageElement).src).pathname
            .split("/")
            .pop()!
            .replace(/\.[\w-]{8}\.svg$/, ""),
        ),
    );
  expect((await files(".your-team img.crest"))[0]).toBe("liverpool");
  for (const file of await files(".your-team .fixture img.crest"))
    expect(file.endsWith("-small") || CLUBS_OFF.includes(file), file).toBe(true);
  const full = requested
    .map((f) => f.replace(/\.[\w-]{8}\.svg$/, ""))
    .filter((f) => REGISTERED.has(f) && !CLUBS_OFF.includes(f));
  expect(full).toEqual(["liverpool"]);
});

test("the hero badge is reversed on the club's own band, at the crest's size", async ({ page }) => {
  await openAs(page, "/premier-league/arsenal/", "matchday", 1280);
  const crest = page.locator(".team-band .hero-crest");
  await expect(crest).toHaveAttribute("width", "120");
  expect(await crest.locator("rect").getAttribute("fill")).toBe("#fff");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Arsenal");
  await expect(page.locator(".team-band img.league-mark")).toHaveAttribute("src", /premier-league-on\./);
});

for (const theme of THEME_IDS) {
  test(`${theme}: one picture for each club, at 20 px in the table, where a theme has its own artwork or not`, async ({
    page,
  }) => {
    await openAs(page, "/premier-league/", theme, 1280);
    const rows = await page
      .locator("main table")
      .first()
      .locator("tbody tr")
      .evaluateAll((trs) =>
        trs.map((tr) => {
          const shown = [...tr.querySelectorAll(".crest")].filter((c) => c.checkVisibility());
          return shown.map((c) => Math.round(c.getBoundingClientRect().width)).join();
        }),
      );
    expect(new Set(rows)).toEqual(new Set(["20"]));
  });
}

test("nothing of what is off is in the built site: no file, no address, no drawing", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    );
  const all = walk(ARTWORK_OUT_DIR);
  const off = [...CLUBS_OFF, ...OFF.neutralCompetitions];
  const made = all
    .filter((f) => extname(f) === ".svg")
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  for (const slug of off)
    expect(made, slug).not.toMatch(new RegExp(`Synthetic [^<]*/${slug}(-small)?(-dark|-light)?\\.svg`));
  // The rest is there, theme variants too.
  for (const path of ["crests/liverpool.svg", "crests/lazio-small-light.svg", "marks/ligue-1-dark.svg"])
    expect(made).toContain(`/${path}<`);
  // Every address in a page leads to a file.
  const names = new Set(all.map((f) => f.slice(ARTWORK_OUT_DIR.length).replaceAll("\\", "/")));
  const missing = new Set<string>();
  for (const f of all.filter((f) => /\.(html|css|js)$/.test(f)))
    for (const [url] of readFileSync(f, "utf8").matchAll(/\/_astro\/[\w.-]+\.(?:svg|webp|png)/g))
      if (!names.has(url)) missing.add(url);
  expect([...missing]).toEqual([]);
});

test("the real build check refuses this site: made-up artwork isn't authorised", () => {
  const env = { ...process.env, TABLETALK_ART: "public" };
  const result = spawnSync(process.execPath, ["scripts/check-build.mjs", ARTWORK_OUT_DIR], {
    env,
    encoding: "utf8",
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("a drawing that isn't one of TableTalk's crests or marks");
  // And nobody has authorised anything while testing.
  expect(
    execFileSync("git", ["diff", "--name-only", "--", "src/identity/authorised-artwork.json"], {
      encoding: "utf8",
    }),
  ).toBe("");
});
