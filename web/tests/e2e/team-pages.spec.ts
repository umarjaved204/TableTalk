// Team pages (/<league>/<team>/), in each data state of the test site.
// Accessibility, keyboard and sideways scrolling are checked for TEAM_PAGES
// by a11y-matrix.spec.ts and keyboard.spec.ts; element counts by dom-budget.spec.ts.
import { expect, test } from "./test.ts";

test.describe("a team page with numbers (Premier League, with history)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/premier-league/brentford/", { waitUntil: "networkidle" });
  });

  test("explanations are body size", async ({ page }) => {
    for (const selector of [
      "#outlook .intro",
      "#key-numbers .key-note",
      "figure.finishing .intro",
      "figure.finishing .key",
      "#trends .intro",
    ]) {
      const size = await page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize);
      expect(size, selector).toBe("16px");
    }
  });

  test("title, description and Open Graph are the team's", async ({ page }) => {
    await expect(page).toHaveTitle("Brentford 2026-27 predictions · TableTalk");
    const meta = (selector: string) => page.locator(selector).getAttribute("content");
    const description = await meta('meta[name="description"]');
    expect(description).toMatch(
      /^Brentford in the Premier League 2026-27: \d+(st|nd|rd|th) with \d+ points from \d+ matches, projected \d+ points\. Chances: title \S+, top four \S+, relegation \S+\. Updated nightly\.$/,
    );
    expect(await meta('meta[property="og:title"]')).toBe("Brentford 2026-27 predictions · TableTalk");
    expect(await meta('meta[property="og:description"]')).toBe(description);
  });

  test("breadcrumb: a navigation landmark, the last link is the current page", async ({ page }) => {
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.getByRole("link")).toHaveText(["Home", "Premier League", "Brentford"]);
    await expect(crumbs.getByRole("link", { name: "Brentford" })).toHaveAttribute("aria-current", "page");
    await expect(crumbs.getByRole("link", { name: "Premier League" })).toHaveAttribute(
      "href",
      "/premier-league/",
    );
    await expect(crumbs.locator("[aria-current]")).toHaveCount(1);
  });

  test("the club's band: place, record, projected points with range; every zone's chance as a tile", async ({
    page,
  }) => {
    await expect(page.getByRole("heading", { level: 1, name: "Brentford", exact: true })).toBeVisible();
    const band = page.locator(".team-band");
    await expect(band).toHaveAttribute("data-club", "brentford");
    await expect(band.locator(".place")).toHaveText("4th of 20");
    const figure = (label: string) =>
      band.locator(".figures div").filter({ has: page.locator("dt").getByText(label, { exact: true }) });
    await expect(figure("Points").locator("dd")).toHaveText(/^\d+$/);
    await expect(figure("W – D – L").locator("dd")).toHaveText("2 – 3 – 0");
    await expect(
      band
        .locator(".figures div")
        .filter({ has: page.locator("dt", { hasText: "Projected points" }) })
        .locator("dt .range"),
    ).toHaveText(/^\(\d+–\d+\)$/);
    // Season outlook: one tile per zone in the league's data.
    const tiles = page.locator("#outlook .tile");
    await expect(tiles).toHaveCount(5);
    await expect(tiles.filter({ has: page.locator("dt", { hasText: "Top four" }) }).locator("dd")).toHaveText(
      "22%",
    );
    await expect(page.locator("#outlook .what-means")).toContainText(
      /finished \d+(st|nd|rd|th) in about [\d,]+ of the/,
    );
  });

  test("section links go to their sections (in-page links, not tabs)", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Brentford page sections" });
    await expect(nav.getByRole("link")).toHaveText(["Overview", "Matches", "Trends", "Statistics"]);
    for (const [name, id] of [
      ["Overview", "outlook"],
      ["Matches", "matches"],
      ["Trends", "trends"],
      ["Statistics", "key-numbers"],
    ] as const) {
      await expect(nav.getByRole("link", { name })).toHaveAttribute("href", `#${id}`);
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    await expect(page.getByRole("tab")).toHaveCount(0);
    // The section in view is marked: Overview at the top, Statistics after following its link.
    await expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "location");
    await nav.getByRole("link", { name: "Statistics" }).click();
    await expect(nav.getByRole("link", { name: "Statistics" })).toHaveAttribute("aria-current", "location");
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
  });

  test("finishing positions: a bar per position, 'Most likely' matches the table", async ({ page }) => {
    const chart = page.getByRole("figure", { name: "Where could Brentford finish?" });
    await expect(chart.locator("rect.bar")).toHaveCount(20);
    await expect(chart.locator("rect.bar.likely")).toHaveCount(1);
    await chart.getByText("Show the numbers").click();
    const rows = chart.locator("tbody tr");
    await expect(rows).toHaveCount(20);
    const cells = await rows.evaluateAll((trs) =>
      trs.map((tr) => [
        tr.querySelector("th")!.textContent!.trim(),
        tr.querySelector("td")!.textContent!.trim(),
      ]),
    );
    const value = (text: string) =>
      text.startsWith("<") ? 0 : text.startsWith(">") ? 100 : parseInt(text, 10);
    const best = cells.reduce((a, b) => (value(b[1]!) > value(a[1]!) ? b : a));
    await expect(chart.locator("p.likely")).toHaveText(`Most likely: ${best[0]} (${best[1]})`);
    // Zone bands (the title shown by its bar instead, green as in the
    // design), every zone in the key, and the table names each position's zone.
    await expect(chart.locator("rect.band")).toHaveCount(3);
    await expect(chart.locator("rect.bar.title")).toHaveCount(1);
    await expect(chart.locator("rect.bar").first()).toHaveClass(/\btitle\b/);
    await expect(chart.locator(".key li")).toHaveCount(4);
    await expect(chart.locator(".key li").first()).toHaveText("Title (1st)");
    await expect(rows.first().locator("td").nth(1)).toHaveText("Title");
    await expect(rows.last().locator("td").nth(1)).toHaveText("Relegation");
  });

  test("chances over time: one chart, a choice of every zone and projected points, with the numbers", async ({
    page,
  }) => {
    const trend = page.getByRole("region", { name: "Chances over time" });
    await expect(trend.locator("[data-race-too-early]")).toHaveCount(0);
    const pick = trend.getByRole("combobox", { name: "Chart shows" });
    // Every zone in the league's data, then projected points (on its own, points scale).
    await expect(pick.locator("option")).toHaveText([
      "Win the title",
      "Top four (1st–4th)",
      "Top five (1st–5th)",
      "Top half (1st–10th)",
      "Relegation (18th–20th)",
      "Projected points",
    ]);
    const shown = trend.locator("figure.metric:visible");
    await expect(shown).toHaveCount(1);
    await expect(shown).toHaveAttribute("data-metric", "title");
    await expect(shown.locator(".scale span").first()).toHaveText("100%");
    await pick.selectOption({ label: "Projected points" });
    await expect(shown).toHaveAttribute("data-metric", "points");
    await expect(shown.locator(".scale span").first()).toHaveText(/^\d+$/); // points, not a percentage
    await expect(shown.locator("figcaption")).toContainText(/points? since/);
    await pick.selectOption({ label: "Relegation (18th–20th)" });
    await expect(shown.locator("figcaption")).toContainText(/percentage points? since|now\./);
    await trend.getByText("Show the numbers").click();
    // One row per round of results: the test data's last two updates share results up to 20 Sep.
    await expect(trend.locator("tbody tr")).toHaveCount(5);
    await expect(trend.locator("thead th")).toHaveText([
      "Updated",
      "Results up to",
      "Title",
      "Top four",
      "Top five",
      "Top half",
      "Relegation",
      "Proj. pts",
    ]);
  });

  test("next and recent matches are Brentford's, as match cards", async ({ page }) => {
    for (const name of ["Next matches", "Recent matches"]) {
      const cards = page.getByRole("region", { name }).locator("[data-match]");
      expect(await cards.count(), name).toBeGreaterThan(0);
      expect(await cards.count(), name).toBeLessThanOrEqual(name === "Next matches" ? 3 : 5);
      for (const teams of await cards.evaluateAll((els) => els.map((e) => e.getAttribute("data-teams")))) {
        expect(teams?.split(" ")).toContain("brentford");
      }
    }
  });
});

test("too early, provisional and older numbers (Ligue 1)", async ({ page }) => {
  await page.goto("/ligue-1/monaco/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1, name: "Monaco", exact: true })).toBeVisible();
  await expect(page.locator("[data-race-too-early]")).toContainText("Too early to show a trend");
  await expect(page.getByText("Provisional", { exact: true })).toBeVisible();
  await expect(page.getByText("Last night's update failed for this league")).toBeVisible();
  // An 18-team league: 18 bars, and the play-off place has its own band.
  await expect(page.locator("rect.bar")).toHaveCount(18);
  await expect(page.locator("figure.finishing .key")).toContainText("Play-off place (16th)");
});

for (const [path, name, message] of [
  ["/la-liga/atletico-madrid/", "Atlético Madrid", "No forecast for La Liga right now"],
  ["/serie-a/inter-milan/", "Inter Milan", "This league's numbers are hidden"],
] as const) {
  test(`${path}: the page exists without numbers, and says why`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.locator("rect.bar")).toHaveCount(0);
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveTitle(`${name} predictions · TableTalk`);
  });
}

test("a team that isn't covered has no page (404)", async ({ page }) => {
  const response = await page.goto("/premier-league/not-a-team/");
  expect(response?.status()).toBe(404);
});

test.describe("team names link to their pages", () => {
  const favourite = (team: string) => (page: import("@playwright/test").Page) =>
    page.addInitScript((slug) => {
      localStorage.setItem("tabletalk-favourite", JSON.stringify({ v: 1, team: slug }));
    }, team);

  test("from the league table, heatmap, race panels and match cards", async ({ page }) => {
    await page.goto("/premier-league/", { waitUntil: "networkidle" });
    for (const where of ["#table tbody", "#positions tbody", ".race-chart", "#matches"]) {
      const links = page.locator(`${where} a.fav-name`);
      expect(await links.count(), where).toBeGreaterThan(0);
      for (const href of await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
        expect(href, where).toMatch(/^\/premier-league\/[a-z0-9-]+\/$/);
      }
    }
    await page.locator("#table tbody a.fav-name", { hasText: "Brentford" }).click();
    await expect(page).toHaveURL(/\/premier-league\/brentford\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Brentford", exact: true })).toBeVisible();
  });

  test("the favourite's own race panel links to its page, starred", async ({ page }) => {
    await favourite("mainz-05")(page);
    await page.goto("/bundesliga/", { waitUntil: "networkidle" });
    const link = page.locator("[data-fav-target] a.fav-name").first();
    await expect(link).toHaveAttribute("href", "/bundesliga/mainz-05/");
    const star = await link.evaluate((a) => getComputedStyle(a, "::before").display);
    expect(star).toBe("inline-block");
  });

  test("a starred name in the table: star drawn on the link, label read out", async ({ page }) => {
    await favourite("brentford")(page);
    await page.goto("/premier-league/", { waitUntil: "networkidle" });
    const link = page.locator("#table tbody a.fav-name", { hasText: "Brentford" });
    await expect(link).toHaveAccessibleName("Brentford (your team)");
    expect(await link.evaluate((a) => getComputedStyle(a, "::before").display)).toBe("inline-block");
    const other = page.locator("#table tbody a.fav-name", { hasText: "Arsenal" });
    await expect(other).toHaveAccessibleName("Arsenal");
    expect(await other.evaluate((a) => getComputedStyle(a, "::before").display)).toBe("none");
  });

  test("the Your team card and the dialog's bookmark link lead to the team's page", async ({ page }) => {
    await favourite("brentford")(page);
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("#your-team-heading a")).toHaveAttribute("href", "/premier-league/brentford/");
    await page.getByRole("button", { name: "Your team" }).click();
    await expect(page.getByRole("link", { name: "Bookmark your team's page" })).toHaveAttribute(
      "href",
      "/premier-league/brentford/",
    );
  });

  test("a team page's match cards link to the opponents' pages", async ({ page }) => {
    await page.goto("/premier-league/brentford/", { waitUntil: "networkidle" });
    await expect(page.locator("[data-match] a.fav-name", { hasText: "Liverpool" }).first()).toHaveAttribute(
      "href",
      "/premier-league/liverpool/",
    );
    // The page's own heading is not a link to itself.
    await expect(page.locator("h1 a")).toHaveCount(0);
  });
});
