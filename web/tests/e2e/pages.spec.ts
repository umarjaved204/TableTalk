// Step 3 pages: the matches pages, the home page, the race charts, and every
// data state. The test site's data (tests/fixtures/make-e2e-data.ts) has one
// league per state and an illustrated lock log with every match status.
import { DARK, LIGHT, openAs } from "./helpers.ts";
import { LEAGUES } from "../../src/data/leagues.ts";
import { FILL_SCRIPT } from "../../src/scripts/theme-script.ts";
import { expect, test } from "./test.ts";

// The accessibility runs for these pages are in a11y-matrix.spec.ts.

// The owner's decorative images (src/art/scenes/), from the widths they were
// approved at; below them nothing is downloaded.
for (const [path, narrow, names] of [
  ["/", 767, ["home-stadium", "home-goal-net"]],
  ["/track-record/", 767, ["home-goal-net"]],
  ["/premier-league/", 1419, ["league-stadium"]],
  ["/premier-league/arsenal/", 767, ["team-stadium"]],
] as [string, number, string[]][]) {
  test(`${path} shows its decorative images, only on wide screens`, async ({ page }) => {
    // A set: widening the window fetches an image just before the next page does.
    const fetched = new Set<string>();
    page.on("request", (r) => {
      const scene = /\/_astro\/([\w-]+)\.[\w-]{8}\.webp$/.exec(r.url());
      if (scene) fetched.add(scene[1]!);
    });
    await openAs(page, path, LIGHT, narrow);
    expect([...fetched]).toEqual([]);
    await openAs(page, path, LIGHT, 1448);
    const images = page.locator("[data-scene] img:visible");
    await expect(images).toHaveCount(names.length);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    }
    expect([...fetched].sort()).toEqual([...names].sort());
  });
}

// Content width on a desktop: the design's own at the design's width, the same
// share of a wider screen, and never over 1480 px (--content-max).
for (const [path, content, widths] of [
  ["/", ".cards", { 1122: 1070, 1490: 1421, 1728: 1480, 1920: 1480 }],
  ["/premier-league/", ".sections", { 1448: 1354, 1490: 1393, 1728: 1480 }],
  ["/premier-league/matches/", ".board", { 1448: 1354, 1490: 1393, 1728: 1480 }],
  ["/premier-league/brentford/", ".columns", { 1200: 1166, 1490: 1448, 1728: 1480 }],
  ["/track-record/", ".record-hero", { 1200: 1166, 1490: 1448, 1728: 1480 }],
] as const) {
  test(`${path} is as wide as its design, up to 1480 px, centred`, async ({ page }) => {
    await openAs(page, path, LIGHT, 1280);
    for (const [width, expected] of Object.entries(widths)) {
      await page.setViewportSize({ width: Number(width), height: 900 });
      const box = (await page.locator(content).first().boundingBox())!;
      expect(Math.round(box.width), `${width} px`).toBe(expected);
      expect(Math.abs(Number(width) - box.width - 2 * box.x), `${width} px, centred`).toBeLessThan(1);
    }
  });
}

test("home: the brand, the headline and the Your team panel's text share one left edge", async ({ page }) => {
  await openAs(page, "/", LIGHT, 1490);
  const left = async (selector: string) =>
    Math.round((await page.locator(selector).filter({ visible: true }).first().boundingBox())!.x);
  const edge = await left("#home-heading");
  expect(await left(".site-header .brand")).toBe(edge);
  expect(await left(".prompt .tab")).toBe(edge);
});

test("the league cards write the season with an en dash", async ({ page }) => {
  await openAs(page, "/", LIGHT, 1280);
  for (const season of await page.locator(".cards .season").allTextContents())
    expect(season).toMatch(/^\d{4}–\d{2}$/);
});

test.describe("matches page: every status (London time, BST)", () => {
  test.beforeEach(async ({ page }) => {
    await openAs(page, "/premier-league/matches/", DARK, 1440);
  });

  // The nightly run's prediction time is said once, above the list (as on
  // the league page); a card made then says only that it locks at kick-off.
  test("upcoming", async ({ page }) => {
    await expect(page.locator("#upcoming .intro")).toContainText("These were made 29 Sept, 18:56.");
    const arsenal = page.locator("#upcoming").locator("[data-match]", { hasText: "Leeds United" }).first();
    await expect(arsenal.locator("[data-status-badge]")).toHaveText("Upcoming");
    await expect(arsenal.locator("[data-status-line]")).toHaveText("Prediction locks at kick-off.");
  });

  test("locked: predicted_at from the data", async ({ page }) => {
    const fulham = page.locator("#recent [data-match]", { hasText: "Fulham" });
    await expect(fulham.locator("[data-status-badge]")).toHaveText("Locked");
    await expect(fulham.locator("[data-status-line]")).toHaveText(
      "Prediction made 21 Sept, 05:40 · locked at kick-off · awaiting result",
    );
  });

  test("played: the score next to what was predicted, with what happened marked", async ({ page }) => {
    const chelsea = page.locator("#recent [data-match]", { hasText: "Everton" });
    await expect(chelsea.locator(".fixture .score")).toHaveText("Final score2–1");
    await expect(chelsea.locator("[data-status-badge]")).toHaveText("Full time");
    await expect(chelsea.locator("[data-status-line]")).toHaveText("Prediction made 20 Sept, 05:41");
    await expect(chelsea.locator(".happened")).toHaveCount(1);
    await expect(chelsea.locator(".happened")).toHaveText("Chelsea 51% ✓ (what happened)");
  });

  test("voided, and the same match back in Upcoming with a note", async ({ page }) => {
    const voided = page.locator("#recent [data-match]", { hasText: "Aston Villa" });
    await expect(voided.locator("[data-status-badge]")).toHaveText("Postponed");
    await expect(voided.locator("[data-status-line]")).toHaveText(
      "Postponed · this prediction won't be scored",
    );
    const again = page
      .locator("#upcoming [data-match]", { hasText: "Aston Villa" })
      .filter({ hasText: "Brentford" });
    await expect(again.locator("[data-status-badge]")).toHaveText("Upcoming");
    await expect(again.locator(".earlier")).toHaveText(
      "An earlier prediction (made 27 Sept, 05:40) was voided: postponed. It won't be scored.",
    );
  });

  test("postponed and re-locked: the current lock, with a note about the voided one", async ({ page }) => {
    const hull = page.locator("#recent [data-match]", { hasText: "Hull City" });
    await expect(hull.locator("[data-status-badge]")).toHaveText("Locked");
    await expect(hull.locator("[data-status-line]")).toContainText("Prediction made 28 Sept, 05:41");
    await expect(hull.locator(".earlier")).toContainText("made 13 Sept, 05:40) was voided: postponed");
  });

  test("not counted: invalid and missed, each in one plain sentence", async ({ page }) => {
    const invalid = page.locator("#recent [data-match]", { hasText: "Newcastle United" });
    await expect(invalid.locator("[data-status-line]")).toHaveText(
      "Not counted: this prediction was made after the match actually kicked off (14 Sept, 17:30), so it is never scored.",
    );
    const missed = page.locator("#recent [data-match]", { hasText: "Crystal Palace" });
    await expect(missed.locator("[data-status-line]")).toHaveText(
      "Not counted: no prediction was made before kick-off, so there is nothing to score.",
    );
    await expect(missed.locator(".bar")).toHaveCount(0); // no prediction to show
  });

  test("Recent says it shows locked matches only, and since when", async ({ page }) => {
    await expect(page.locator("[data-recent-scope]")).toContainText("Only matches with a locked prediction");
    await expect(page.locator("[data-recent-scope]")).toContainText("since 1 Sept, 05:40");
  });

  test("a key to the match cards, once, in the page's How to read box; the tick explained", async ({
    page,
  }) => {
    await expect(page.locator(".match-key")).toHaveCount(1);
    await expect(page.locator(".how .match-key")).toHaveText(
      "Each side's percentage and the draw's are the chances of each result. The most likely score is the single likeliest score, with its chance; it can be a draw even when one team is favoured. Expected goals (xG) is the average number of goals the model expects each team to score. In Recent, ✓ marks what happened.",
    );
    const size = await page.locator("#upcoming .intro").evaluate((el) => getComputedStyle(el).fontSize);
    expect(size, "the lists' introductions at body size").toBe("16px");
  });

  test("each card: the likeliest score with its own chance, and expected goals", async ({ page }) => {
    const card = page.locator("#upcoming [data-match]", { hasText: "Leeds United" }).first();
    await expect(card.locator(".score-chip")).toHaveText(/^Most likely score: \d+–\d+ \(\d+%\)$/);
    await expect(card.locator(".xg-chip")).toHaveText(/^xG: \d\.\d – \d\.\d$/);
    await expect(card.locator(".outcomes strong")).toHaveCount(3);
  });

  test("a note that kick-off times can still change", async ({ page }) => {
    await expect(page.locator("#upcoming .note")).toContainText("Kick-off times can still change.");
  });

  test("no chance shown as 0% or 100%", async ({ page }) => {
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/(^|[^\d])(0|100)%/);
  });
});

test.describe("matches that kick off after the page was built", () => {
  test("marked Kicked off in the browser; later matches still upcoming", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-10T12:00:00Z")); // Arsenal v Leeds kicked off at 11:30
    await openAs(page, "/premier-league/matches/", DARK, 1440);
    const arsenal = page.locator("#upcoming [data-match]", { hasText: "Leeds United" }).first();
    await expect(arsenal.locator("[data-status-badge]")).toHaveText("Kicked off");
    await expect(arsenal.locator("[data-status-line]")).toHaveText(
      "Kicked off · the prediction shown was made before kick-off and will be recorded as locked in the next nightly update",
    );
    const chelsea = page.locator("#upcoming [data-match]", { hasText: "Bournemouth" }).first(); // 14:00
    await expect(chelsea.locator("[data-status-badge]")).toHaveText("Upcoming");
  });
});

test.describe("grouping by the visitor's local date", () => {
  test.use({ timezoneId: "Asia/Tokyo" });

  test("a 16:30 UTC Saturday kick-off is under Sunday in Tokyo", async ({ page }) => {
    await openAs(page, "/premier-league/matches/", DARK, 1440);
    const united = page.locator("#upcoming [data-match]", { hasText: "Tottenham Hotspur" }).first();
    await expect(united.locator(".when")).toHaveText("Sun 11 Oct, 01:30");
    const heading = united.locator("xpath=preceding-sibling::h3[1]");
    await expect(heading).toHaveText("Sun 11 October");
  });
});

test.describe("phone tabs on the matches page", () => {
  test("Upcoming / Recent", async ({ page }) => {
    await openAs(page, "/premier-league/matches/", LIGHT, 390);
    await expect(page.locator("#upcoming")).toBeVisible();
    await expect(page.locator("#recent")).toBeHidden();
    await page.getByRole("tab", { name: "Recent" }).click();
    await expect(page.locator("#recent")).toBeVisible();
    await expect(page.locator("#upcoming")).toBeHidden();
  });
});

test.describe("home page", () => {
  // UI audit PR 4 (folded into page-home): on a 360 x 740 phone the first
  // forecast percentage is on the first screen, with or without a team chosen.
  // Without one, the "Pick your team" prompt and the facts strip come after
  // the league cards.
  for (const team of [null, "arsenal"] as const) {
    test(`360 x 740: the first percentage is on the first screen${team ? " (a team chosen)" : ""}`, async ({
      page,
    }) => {
      if (team)
        await page.addInitScript(
          (t) =>
            localStorage.setItem(
              "tabletalk-favourite",
              JSON.stringify({ v: 1, team: t, name: "Arsenal", league: "premier_league" }),
            ),
          team,
        );
      await openAs(page, "/", LIGHT, 360);
      await page.setViewportSize({ width: 360, height: 740 });
      const bottom = await page.evaluate(() =>
        Math.min(
          ...[...document.querySelectorAll(".your-team .chances dd, .card .chance")]
            .filter((e) => e.checkVisibility())
            .map((e) => e.getBoundingClientRect().bottom + scrollY),
        ),
      );
      expect(bottom).toBeLessThanOrEqual(740);
      if (!team) {
        const prompt = await page.locator(".prompt").boundingBox();
        const cards = await page.locator(".cards").boundingBox();
        expect(prompt!.y, "the prompt comes after the league cards on a phone").toBeGreaterThan(cards!.y);
      }
    });
  }

  test("a card per league: title races at a glance, three per race, with bars", async ({ page }) => {
    await openAs(page, "/", LIGHT, 1440);
    const pl = page.locator('[data-league-card="premier_league"]');
    const race = (card: typeof pl, name: string) =>
      card.locator(".race").filter({ has: page.getByRole("heading", { name, exact: true }) });
    const title = race(pl, "Title race");
    // innerText: each name also carries a hidden " (your team)" label.
    await expect(title.locator("li .fav-name")).toHaveText(["Manchester City", "Arsenal", "Liverpool"], {
      useInnerText: true,
    });
    await expect(title.locator("li .chance")).toHaveText(["59%", "34%", "4%"]);
    const relegation = race(pl, "Relegation (18th–20th)");
    await expect(relegation.locator("li")).toHaveCount(3);
    await expect(relegation.locator("li").first()).toContainText("Coventry City");
    await expect(relegation.locator("li .chance").first()).toHaveText("80%");
    // The bar's length is the chance; it is decorative (the number is printed).
    await expect(title.locator("li").first().locator("svg rect")).toHaveAttribute("width", "58.7%");
    await expect(title.locator("svg").first()).toHaveAttribute("aria-hidden", "true");
    // The page's hero says when the numbers were made; a card whose league
    // matches it adds no line of its own (the home page design shows none).
    await expect(pl).not.toContainText("Results up to");
    // The direct relegation places, in a league with a play-off place too.
    const bl = page.locator('[data-league-card="bundesliga"]');
    await expect(race(bl, "Relegation (17th–18th)").locator("li")).toHaveCount(3);
  });

  test("the bars grow in only when motion is allowed", async ({ page }) => {
    const animation = () =>
      page
        .locator('[data-league-card="premier_league"] svg.bar .grow')
        .first()
        .evaluate((el) => getComputedStyle(el).animationName);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openAs(page, "/", LIGHT, 1440);
    expect(await animation()).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await animation()).not.toBe("none");
  });

  test("the heading and lede say what the site is and what a season chance means", async ({ page }) => {
    await openAs(page, "/", LIGHT, 1440);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Who’s most likely to win this season?");
    await expect(page.locator(".lede")).toHaveText(
      "Independent forecasts for the title race, top four and relegation in five major leagues.",
    );
    await expect(page.locator(".hero .info")).toHaveText(
      "Season percentages are the share of 10,000 simulated seasons that ended that way.",
    );
    // The two lines of the design, from 768 px.
    const lines = await page
      .locator(".home-headline .line")
      .evaluateAll((spans) => spans.map((s) => Math.round(s.getBoundingClientRect().top)));
    expect(lines).toHaveLength(2);
    expect(lines[1]!).toBeGreaterThan(lines[0]!);
    // The facts strip under the hero (wide screens; phones show the copy after the cards).
    await expect(page.locator(".promises-top")).toBeVisible();
    await expect(page.locator(".promises-bottom")).toBeHidden();
    await expect(page.locator(".promises-top")).toContainText("Updated nightly");
    await expect(page.locator(".promises-top")).toContainText("10,000 simulated seasons");
    // Its line icons are styled (26 px, outline only), not raw black shapes.
    const icons = await page
      .locator(".promises-top svg")
      .evaluateAll((svgs) =>
        svgs.map((s) => ({ w: Math.round(s.getBoundingClientRect().width), fill: getComputedStyle(s).fill })),
      );
    expect(icons).toEqual(Array(4).fill({ w: 26, fill: "none" }));
    await page.getByRole("link", { name: "How to read the numbers" }).click();
    await expect(page).toHaveURL(/\/methodology\/#reading$/);
    await expect(page.getByRole("heading", { name: "5. How to read the numbers" })).toBeInViewport();
  });

  test("last update and the track record line, linking to its page", async ({ page }) => {
    await openAs(page, "/", LIGHT, 1440);
    await expect(page.locator(".facts")).toContainText("Updated 29 Sept, 18:56");
    const record = page.locator(".track-record");
    await expect(record.getByRole("heading", { level: 2 })).toHaveText("183 matches scored.");
    await expect(record).toContainText(
      "Compared with league-average forecasts: model better. Compared with bookmakers' odds: too few to judge so far.",
    );
    await page.getByRole("link", { name: "See the full track record" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Track record");
  });

  test("each data state has its own message", async ({ page }) => {
    await openAs(page, "/", LIGHT, 1440);
    const laLiga = page.locator('[data-league-card="la_liga"]');
    await expect(laLiga).toContainText("No forecast right now: its forecast couldn't be loaded.");
    await expect(laLiga).toContainText("Updates run every night.");
    // No table or matches to show: one link, to the league's page.
    await expect(laLiga.getByRole("link")).toHaveCount(2); // the league name and "La Liga page"
    await expect(laLiga.getByRole("link", { name: "La Liga page" })).toHaveAttribute("href", "/la-liga/");
    await expect(page.locator('[data-league-card="serie_a"]')).toContainText("No forecast shown");
    // Nothing in the site's own terms.
    await expect(page.locator("main")).not.toContainText(/contract|published file/i);
    const ligue1 = page.locator('[data-league-card="ligue_1"]');
    await expect(ligue1).toContainText("Provisional");
    await expect(ligue1).toContainText("Last night's update failed for this league");
    await expect(page.locator('[data-league-card="bundesliga"]')).toContainText(
      "Some results are not in yet. They will be in a later update.",
    );
    await expect(page.locator('[data-league-card="premier_league"]')).not.toContainText(
      "Some results are not in yet",
    );
  });

  test("Bundesliga: some results not in yet, on the league page and its team pages", async ({ page }) => {
    for (const path of ["/bundesliga/", "/bundesliga/matches/", "/bundesliga/mainz-05/"]) {
      await openAs(page, path, LIGHT, 1440);
      await expect(page.locator("main")).toContainText(
        "Some results are not in yet. They will be in a later update.",
      );
    }
    await openAs(page, "/premier-league/", LIGHT, 1440);
    await expect(page.locator("main")).not.toContainText("Some results are not in yet");
  });

  test("stale: more than 30 hours after the update, the page says so once, in its text", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-01T06:00:00Z")); // 36 hours after
    await openAs(page, "/", LIGHT, 1440);
    // Real text, added before the first paint (staleNote, filled by fillAll).
    await expect(page.locator(".facts [data-stale-message]")).toHaveText(
      /^Updated .+ \(36 hours ago\): these numbers may be out of date$/,
    );
    // A card with the page's own update time doesn't repeat it...
    await expect(page.locator('[data-league-card="premier_league"] [data-stale-message]')).toHaveCount(0);
    // ...a card whose numbers are older (Ligue 1 kept the night before's) says its own age.
    const ligue1 = page.locator('[data-league-card="ligue_1"] [data-stale-message]');
    await expect(ligue1).toBeVisible();
    await expect(ligue1).toContainText("these numbers may be out of date");
    await expect(page.locator("main").getByText("these numbers may be out of date")).toHaveCount(2);
  });

  test("not stale at FIXTURE_NOW", async ({ page }) => {
    await openAs(page, "/", LIGHT, 1440);
    await expect(page.locator('[data-league-card="premier_league"] [data-stale-message]')).toBeHidden();
  });
});

test.describe("how the race has moved", () => {
  test("Premier League: title, relegation and points charts, each with a table", async ({ page }) => {
    await openAs(page, "/premier-league/", LIGHT, 1440);
    const race = page.locator("section.race");
    await expect(race.getByRole("heading", { level: 3 })).toHaveText([
      "Title chances",
      "Relegation chances (18th–20th)",
      "Projected points",
    ]);
    const title = race.locator("figure").first();
    // The legend: the race's leaders, each with its crest, latest chance and change since the first update.
    // innerText: each name also carries a hidden " (your team)" label, shown only for a favourite.
    await expect(title.locator(".legend .crest-row-name")).toHaveText(["Manchester City", "Arsenal"], {
      useInnerText: true,
    });
    await expect(title.locator(".legend li .crest")).toHaveCount(2);
    await expect(title.locator(".legend .value").first()).toContainText(/\d+% \([+−±]\d+ pts\)/);
    await title.locator("summary").click();
    // 6 runs, one row per round of results (the last two share results up to
    // 20 Sep, so the newer one is kept), newest first; one column per team.
    await expect(title.locator("tbody tr")).toHaveCount(5);
    await expect(title.locator("tbody tr").first()).toContainText("59%");
    await expect(title.locator("thead th")).toHaveText([
      "Updated",
      "Results up to",
      "Manchester City",
      "Arsenal",
    ]);
  });

  test("the chart is SVG in the HTML: no chart script", async ({ page }) => {
    await openAs(page, "/premier-league/", LIGHT, 1440);
    expect(await page.locator("section.race svg path.line").count()).toBeGreaterThan(0);
    // The only scripts are the one-line favourite-team fill (one per chart),
    // which copies in a pre-built panel; nothing draws the charts.
    const scripts = await page.locator("section.race script").allTextContents();
    expect(scripts.every((s) => s === FILL_SCRIPT)).toBe(true);
  });

  test("Bundesliga (six zones): relegation is 17th–18th, play-off place named as not included", async ({
    page,
  }) => {
    await openAs(page, "/bundesliga/", LIGHT, 1440);
    await expect(page.locator("#race-relegation-heading")).toHaveText("Relegation chances (17th–18th)");
    await expect(page.locator("section.race")).toContainText("The play-off place (16th) is not included.");
  });

  test("Ligue 1 has no history yet: too early to show a trend", async ({ page }) => {
    await openAs(page, "/ligue-1/", LIGHT, 1440);
    await expect(page.locator("[data-race-too-early]")).toContainText("Too early to show a trend.");
    await expect(page.locator("section.race svg")).toHaveCount(0);
  });
});

test.describe("data states on league pages", () => {
  test("La Liga: unavailable (its file couldn't be read)", async ({ page }) => {
    await openAs(page, "/la-liga/", LIGHT, 1440);
    await expect(page.locator("main")).toContainText("No forecast for La Liga right now");
    // The heading is the league's normal one: its mark beside its name.
    await expect(page.locator("main h1")).toHaveText("La Liga");
    await expect(page.locator("main h1 img.league-mark:visible")).toHaveCount(1);
    await expect(page.locator("main")).toContainText("Its forecast couldn't be loaded, so it isn't shown.");
    await expect(page.locator("main")).not.toContainText(/contract|Reason recorded|published/i);
  });

  test("Serie A: numbers hidden (newer format), on both pages", async ({ page }) => {
    for (const path of ["/serie-a/", "/serie-a/matches/"]) {
      await openAs(page, path, LIGHT, 1440);
      await expect(page.locator("main")).toContainText("This league's numbers are hidden");
      await expect(page.locator("main")).not.toContainText(/contract/i);
      await expect(page.locator("[data-match]")).toHaveCount(0);
    }
  });

  test("Ligue 1: older numbers kept, provisional, with the notice", async ({ page }) => {
    await openAs(page, "/ligue-1/matches/", LIGHT, 1440);
    const main = page.locator("main");
    await expect(main).toContainText("Last night's update failed for this league");
    await expect(main).toContainText("Provisional");
    await expect(main).toContainText("Illustrated notice: an awarded result is waiting for confirmation");
  });
});

test.describe("track record page (mature illustrated record)", () => {
  test.beforeEach(async ({ page }) => {
    await openAs(page, "/track-record/", LIGHT, 1440);
  });

  test("counts and when recording started", async ({ page }) => {
    await expect(page.locator(".counts")).toContainText("Locked predictions189");
    await expect(page.locator(".counts")).toContainText("Scored183");
    await expect(page.locator("main")).toContainText("Recording since 1 Sept, 05:40");
  });

  test("comparisons: difference ± 95% interval and the verdict, never 'beats'", async ({ page }) => {
    const base = page.locator('[data-comparison="base"] tbody tr').first();
    await expect(base).toContainText("All leagues");
    await expect(base).toContainText("−0.072 ± 0.044");
    await expect(base).toContainText("model better");
    const market = page.locator('[data-comparison="market"] tbody tr').first();
    await expect(market).toContainText("+0.019 ± 0.036");
    await expect(market).toContainText("no detectable difference");
    expect(await page.locator("main").innerText()).not.toMatch(/\bbeat/i);
  });

  test("the market sample is too small to judge, and the page says so", async ({ page }) => {
    await expect(page.locator(".sample")).toHaveText(
      "Against the market: 150 matches so far, too few to judge: roughly 1,381 are needed to detect a gap the size the backtest found (0.02 in log loss).",
    );
  });

  test("calibration chart shown (enough matches), with its table", async ({ page }) => {
    await expect(page.locator(".calibration-chart svg")).toHaveCount(3);
    await expect(page.locator("[data-calibration-table] tbody tr")).toHaveCount(7);
    await expect(page.locator("[data-calibration-chart-hidden]")).toHaveCount(0);
  });

  test("the 50 most recent scored matches, newest first", async ({ page }) => {
    await expect(page.locator("main")).toContainText("The 50 most recent of 183, newest first.");
    await expect(page.locator("[data-scored-table] tbody tr")).toHaveCount(50);
  });

  test("the header marks the current page, in the row and in the menu", async ({ page }) => {
    await expect(page.locator('.page-link a[aria-current="page"]')).toHaveText("Track record");
    await expect(page.locator('#site-menu a[aria-current="page"]')).toHaveText("Track record");
  });
});

test.describe("methodology and about", () => {
  test("backtest table: one row per league, differences with intervals, source commit named", async ({
    page,
  }) => {
    await openAs(page, "/methodology/", LIGHT, 1440);
    const rows = page.locator("[data-backtests] tbody tr");
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toContainText("Premier League");
    await expect(rows.first()).toContainText("9.4% lower*");
    await expect(rows.first()).toContainText("+0.020 ± 0.007");
    await expect(page.getByRole("link", { name: "README at commit bcca0a5" })).toHaveAttribute(
      "href",
      /\/blob\/bcca0a5\/README\.md$/,
    );
    expect(await page.locator("main").innerText()).not.toMatch(/\bbeat/i);
  });

  test("methodology: the contents stay beside the text on a wide screen as the page scrolls", async ({
    page,
  }) => {
    await openAs(page, "/methodology/", LIGHT, 1280);
    await page.locator("#limitations").scrollIntoViewIfNeeded();
    await page.locator("#honesty").scrollIntoViewIfNeeded();
    const contents = page.getByRole("navigation", { name: "On this page" });
    await expect(contents.getByRole("link", { name: "Locking and honesty rules" })).toBeInViewport();
    await contents.getByRole("link", { name: "How to read the numbers" }).click();
    await expect(page.locator("#reading-heading")).toBeInViewport();
  });

  test("backtest table on a phone: the league names stay in view while the rest scrolls", async ({
    page,
  }) => {
    await openAs(page, "/methodology/", LIGHT, 390);
    const box = page.locator(".scroll:has([data-backtests])");
    const left = () =>
      box.evaluate((el) =>
        [...el.querySelectorAll("tr > :first-child")].map((cell) =>
          Math.round(cell.getBoundingClientRect().left - el.getBoundingClientRect().left),
        ),
      );
    expect(new Set(await left())).toEqual(new Set([0]));
    const scrolled = await box.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
      return el.scrollLeft;
    });
    expect(scrolled, "the table is wider than the phone").toBeGreaterThan(100);
    expect(new Set(await left()), "every league name still at the left edge").toEqual(new Set([0]));
  });

  test("page not found: a pill with its mark for each league, and the home page", async ({ page }) => {
    await openAs(page, "/404/", LIGHT, 390);
    const main = page.locator("main");
    for (const league of LEAGUES) {
      const link = main.getByRole("link", { name: league.name, exact: true });
      await expect(link).toHaveAttribute("href", `/${league.slug}/`);
      await expect(link.locator("img.league-mark:visible")).toHaveCount(1);
    }
    await expect(main.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  });

  test("about lists the data sources the snapshots name", async ({ page }) => {
    await openAs(page, "/about/", LIGHT, 1440);
    await expect(page.locator("[data-sources] li")).toHaveCount(3);
    await expect(page.locator("[data-sources]")).toContainText(
      "Football-Data.org API: results and the fixture list",
    );
  });
});
