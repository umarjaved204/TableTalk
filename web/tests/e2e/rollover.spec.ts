// A new season: three Premier League teams relegated, three promoted (and one
// change in the Bundesliga). Built from tests/fixtures/make-rollover-data.ts
// by playwright.rollover.config.ts (npm run test:rollover).
//   - a favourite relegated last season: said plainly, with a way to pick another;
//   - a favourite promoted this season: works like any other team;
//   - the picker lists this season's teams only;
//   - last season's teams that left keep a stub page ("not covered this
//     season", noindex) that can be left with the site's own links; promoted
//     teams get a real team page.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { hasSidewaysScroll, openAs, stars } from "./helpers.ts";
import { auditLayout } from "./layout-audit.ts";

const KEY = "tabletalk-favourite";

test("a favourite that was relegated: 'isn't in the leagues we cover this season', and the choice is kept until changed", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(
        key,
        JSON.stringify({ v: 1, team: "hull-city", name: "Hull City", league: "premier_league" }),
      );
    }
  }, KEY);
  await page.goto("/", { waitUntil: "networkidle" });
  const message = page.getByRole("region", { name: "Hull City isn't in the leagues we cover this season" });
  await expect(message).toBeVisible();
  await expect(message).toContainText("It was in the Premier League when you picked it.");
  // Nothing is starred anywhere, and the stored choice is untouched.
  await page.goto("/premier-league/", { waitUntil: "networkidle" });
  expect(await stars(page.locator("body"))).toBe(0);
  expect(JSON.parse((await page.evaluate((key) => localStorage.getItem(key), KEY))!).team).toBe("hull-city");
  // Picking another team replaces it.
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Pick another team" }).click();
  await page.locator('#favourite input[value="burnley"]').check();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("article", { name: "Burnley" })).toBeVisible();
});

test("a promoted team works like any other: card, star, league first", async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({ v: 1, team: "fortuna-dusseldorf", name: "Fortuna Düsseldorf", league: "bundesliga" }),
    );
  }, KEY);
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("article", { name: "Fortuna Düsseldorf" })).toContainText("Bundesliga");
  await page.goto("/bundesliga/", { waitUntil: "networkidle" });
  expect(await stars(page.locator('[data-league-table] tr[data-team="fortuna-dusseldorf"]'))).toBe(1);
  await expect(page.getByText("Too early to show a trend.")).toBeVisible();
});

test("the picker lists this season's teams only", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("[data-open-favourite]").click();
  const options = await page.locator("#favourite .team span").allTextContents();
  for (const team of ["Burnley", "Leicester City", "Sheffield United", "Fortuna Düsseldorf"])
    expect(options).toContain(team);
  for (const team of ["Coventry City", "Ipswich Town", "Hull City", "Hamburger SV"])
    expect(options).not.toContain(team);
});

/** Last season's teams that left: one stub page each, under last season's league. */
const STUBS = [
  ["/premier-league/coventry-city/", "Coventry City", "the Premier League", "Premier League"],
  ["/premier-league/hull-city/", "Hull City", "the Premier League", "Premier League"],
  ["/premier-league/ipswich-town/", "Ipswich Town", "the Premier League", "Premier League"],
  ["/bundesliga/hamburger-sv/", "Hamburger SV", "the Bundesliga", "Bundesliga"],
] as const;

for (const [path, name, inSentence, league] of STUBS) {
  test(`stub page for ${name}: not covered this season, noindex, links back into the site`, async ({
    page,
  }) => {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`${name}: not covered this season · TableTalk`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
    await expect(page.getByText(`${name} isn't in the leagues we cover this season`)).toBeVisible();
    await expect(page.getByText(`It was in ${inSentence} in 2026-27.`)).toBeVisible();
    // No numbers: this season has none for the team.
    await expect(page.locator("rect.bar")).toHaveCount(0);
    // Not in the main test site, so the accessibility matrix doesn't see it.
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    // The way out without a back button: breadcrumb, header brand, links.
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.getByRole("link")).toHaveText(["Home", league, name]);
    await expect(crumbs.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "TableTalk" })).toHaveAttribute("href", "/");
    await page.getByRole("link", { name: `${league} table and chances` }).click();
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(`^${league}`) })).toBeVisible();
  });
}

test("promoted teams get real team pages; teams still covered get no stub", async ({ page }) => {
  await page.goto("/premier-league/burnley/", { waitUntil: "networkidle" });
  await expect(page).toHaveTitle("Burnley 2027-28 predictions · TableTalk");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await page.goto("/premier-league/arsenal/", { waitUntil: "networkidle" });
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.getByText("isn't in the leagues we cover")).toHaveCount(0);
  // A team in neither season has no page.
  const response = await page.goto("/premier-league/not-a-team/");
  expect(response?.status()).toBe(404);
});

// The Champions League with ties drawn (made up, tests/fixtures/champions-league.ts).
test.describe("Champions League, knockout rounds", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-03-17T09:00:00Z"));
  });

  test("ties first: who went through, how, and the chances of the others", async ({ page }) => {
    await page.goto("/champions-league/", { waitUntil: "networkidle" });
    await expect(page.locator("main h2")).toHaveText([
      "How to read the table",
      "Knockout ties",
      "Next matches",
      "Round by round",
      "League phase, final table",
    ]);
    await expect(page.locator(".ties h3")).toHaveText(["Last 16", "Play-offs"]);
    await expect(page.locator("[data-tie]")).toHaveCount(16);
    const tie = (text: string) => page.locator("[data-tie]").filter({ hasText: text });
    await expect(tie("on penalties)")).toContainText("Shakhtar Donetsk went through on penalties");
    await expect(tie("after extra time").first()).toContainText("Sporting CP went through, 2–1 on aggregate");
    for (const text of await page.locator(".chances").allInnerTexts()) {
      const [a, b] = [...text.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
      expect(a! + b!).toBe(100);
    }
    await expect(page.locator(".next-matches .round")).toHaveText("Last 16, second leg");
    await expect(page.locator(".next-matches [data-match]")).toHaveCount(6);
  });

  test("a club that is out says where; a round reached is ticked, never a percentage", async ({ page }) => {
    await page.goto("/champions-league/", { waitUntil: "networkidle" });
    const row = (team: string) => page.locator(`#positions tr[data-team="${team}"] td`);
    await expect(row("arsenal")).toHaveText(["✓", "Out in the last 16"]);
    await expect(row("napoli")).toHaveText(["Out in the league phase"]);
    expect((await row("sporting-cp").allTextContents()).slice(0, 2).map((t) => t.trim())).toEqual(["✓", "✓"]);
    // The final league-phase table has no chances left to show.
    await expect(page.locator("#table .chance, #table .proj")).toHaveCount(0);
    await page.goto("/premier-league/arsenal/", { waitUntil: "networkidle" });
    await expect(page.locator("#champions-league")).toContainText("Arsenal went out in the last 16.");
    await expect(page.locator("#champions-league .tile")).toHaveCount(0);
  });

  test("its record is apart from the five leagues'", async ({ page }) => {
    await page.goto("/track-record/", { waitUntil: "networkidle" });
    await expect(page.locator('#champions-league tr[data-competition="champions_league"]')).toHaveCount(1);
    await expect(page.locator('[data-competition="champions_league"]')).toHaveCount(1);
    await page.getByText("Show its scored matches").click();
    await expect(page.locator("#champions-league [data-scored-table] tbody tr")).toHaveCount(2);
    await expect(page.getByText("No locked predictions have been scored yet")).toBeVisible(); // the leagues' own
  });

  for (const path of ["/champions-league/", "/premier-league/arsenal/", "/track-record/"])
    for (const theme of ["matchday", "floodlights", "contrast"])
      for (const width of [360, 1440])
        test(`${path} fits and passes axe in ${theme} at ${width}px`, async ({ page }) => {
          const errors = await openAs(page, path, theme, width);
          for (const summary of await page.locator("main details summary").all()) await summary.click();
          for (const tab of await page.locator("[data-tab]:visible").all()) {
            await tab.click();
            expect(Object.values(await auditLayout(page)).flat()).toEqual([]); // sizes, taps, cut-off text
            const axe = await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
              .analyze();
            expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
          }
          const axe = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze();
          expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
          expect(await hasSidewaysScroll(page)).toBe(false);
          expect(errors).toEqual([]);
        });
});
