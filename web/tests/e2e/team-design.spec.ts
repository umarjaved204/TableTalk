// The team page as in the owner's Arsenal team page design, with the
// approved artwork: the club's full crest (120 px) in its band and the
// league's mark (24 px); both clubs' full crests (48 px, the team page's
// stacked cards) on the next three matches and last five results; a mark
// on each result saying whether the likeliest outcome happened; links to
// the league's matches page showing this club (not the visitor's
// favourite); one chart with a choice of what it shows.
import { expect, test } from "./test.ts";
import { LIGHT, openAs } from "./helpers.ts";

const KEY = "tabletalk-favourite";
const saved = (team: string) => JSON.stringify({ v: 1, team, name: "Stored name", league: "premier_league" });
/** Seed localStorage once per tab. */
async function seed(page: import("@playwright/test").Page, values: Record<string, string>): Promise<void> {
  await page.addInitScript((entries) => {
    try {
      if (sessionStorage.getItem("favseeded")) return;
      sessionStorage.setItem("favseeded", "1");
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }, values);
}

const PAGE = "/premier-league/brentford/";

/** Rendered width and height of every visible image in a scope. */
async function sizes(scope: import("@playwright/test").Locator): Promise<[number, number][]> {
  return scope.evaluateAll((imgs) =>
    imgs
      .filter((img) => (img as HTMLElement).checkVisibility())
      .map((img) => {
        const r = img.getBoundingClientRect();
        return [Math.round(r.width), Math.round(r.height)] as [number, number];
      }),
  );
}

test("the band: the club's crest at 120 px and the league's mark at 24 px, in the club's colours", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1200);
  const band = page.locator(".team-band");
  await expect(band).toHaveAttribute("data-club", "brentford");
  expect(await sizes(band.locator("img.crest, svg.crest"))).toEqual([[120, 120]]);
  expect(await sizes(band.locator(".league img.league-mark, .league svg.league-mark"))).toEqual([[24, 24]]);
  // The band's own colour, not the page's.
  const colours = await band.evaluate((el) => [
    getComputedStyle(el).backgroundColor,
    getComputedStyle(document.body).backgroundColor,
  ]);
  expect(colours[0]).not.toBe(colours[1]);
});

test("next matches and recent results: both clubs' crests at 48 px on every card, at most three and five", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1200);
  const next = page.locator(".team-match");
  const recent = page.locator(".team-result");
  expect(await next.count()).toBeGreaterThan(0);
  expect(await next.count()).toBeLessThanOrEqual(3);
  expect(await recent.count()).toBeGreaterThan(0);
  expect(await recent.count()).toBeLessThanOrEqual(5);
  for (const card of [...(await next.all()), ...(await recent.all())]) {
    expect(await sizes(card.locator(".crest"))).toEqual([
      [48, 48],
      [48, 48],
    ]);
  }
});

test("each result says whether the likeliest outcome happened, in words as well as a mark", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1200);
  for (const card of await page.locator(".team-result").all()) {
    const check = await card.getAttribute("data-check");
    expect(["correct", "incorrect", "unavailable"]).toContain(check);
    const words = card.locator(".mark .visually-hidden");
    if (check === "correct") await expect(words).toHaveText(/^Predicted outcome correct/);
    if (check === "incorrect") await expect(words).toHaveText(/^Predicted outcome incorrect/);
    if (check === "unavailable")
      await expect(words).toHaveText("No eligible prediction to judge this result by.");
  }
});

test("All Brentford matches shows Brentford's, even when the visitor's team is another club", async ({
  page,
}) => {
  await seed(page, { [KEY]: saved("arsenal") });
  await openAs(page, PAGE, LIGHT, 1200);
  const link = page.getByRole("link", { name: "All Brentford matches" });
  await expect(link).toHaveAttribute("href", "/premier-league/matches/?club=brentford#upcoming");
  await expect(page.getByRole("link", { name: "All Brentford results" })).toHaveAttribute(
    "href",
    "/premier-league/matches/?club=brentford#recent",
  );
  await link.click();
  await expect(page.locator("[data-team-filter]")).toBeVisible();
  await expect(page.locator("[data-team-filter]")).toContainText("Showing Brentford's matches only.");
  const shown = await page
    .locator("[data-match]:visible")
    .evaluateAll((cards) => cards.map((c) => c.getAttribute("data-teams")));
  expect(shown.length).toBeGreaterThan(0);
  for (const teams of shown) expect(teams?.split(" ")).toContain("brentford");
  // The visitor's own filter is separate and untouched.
  await expect(page.locator("[data-fav-filter]")).not.toBeChecked();
  // Show all matches: every match again.
  await page.getByRole("link", { name: "Show all matches" }).click();
  await expect(page.locator("[data-team-filter]")).toBeHidden();
});

test("chances over time: the choice works by keyboard", async ({ page }) => {
  await openAs(page, PAGE, LIGHT, 1200);
  const pick = page.getByRole("combobox", { name: "Chart shows" });
  await pick.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#trends figure.metric:visible")).toHaveAttribute("data-metric", "top_four");
});

/** The words of the band's name (split at spaces and hyphens, where a name
 *  may wrap) that run over more than one line. */
async function brokenWords(page: import("@playwright/test").Page): Promise<string[]> {
  return page.locator(".team-band h1").evaluate((h1) => {
    const text = [...h1.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (!text?.textContent) return ["(no name)"];
    const broken: string[] = [];
    for (const match of text.textContent.matchAll(/[^\s-]+/g)) {
      const range = document.createRange();
      range.setStart(text, match.index);
      range.setEnd(text, match.index + match[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) broken.push(match[0]);
    }
    return broken;
  });
}

/** How many lines each of the band's four figures takes. */
async function figureLines(page: import("@playwright/test").Page): Promise<number[]> {
  return page.locator(".team-band .figures dd").evaluateAll((dds) =>
    dds.map((dd) => {
      const range = document.createRange();
      range.selectNodeContents(dd);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    }),
  );
}

for (const width of [1024, 1200, 1366]) {
  test(`${width}px: a long name wraps between its words, never inside one`, async ({ page }) => {
    for (const path of ["/bundesliga/borussia-monchengladbach/", "/ligue-1/paris-saint-germain/"]) {
      await openAs(page, path, LIGHT, width);
      await page.evaluate(() => document.fonts.ready);
      expect(await brokenWords(page)).toEqual([]);
      expect(await figureLines(page)).toEqual([1, 1, 1, 1]);
      const band = (await page.locator(".team-band").boundingBox())!;
      const figures = (await page.locator(".team-band .figures").boundingBox())!;
      expect(figures.x + figures.width).toBeLessThanOrEqual(band.x + band.width);
    }
  });
}

for (const width of [320, 360, 390]) {
  test(`${width}px at 200% text: the longest names reflow, each figure on its own lines, nothing wider than the screen`, async ({
    page,
  }) => {
    for (const path of ["/bundesliga/borussia-monchengladbach/", "/ligue-1/paris-saint-germain/"]) {
      await openAs(page, path, LIGHT, width);
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const band = (await page.locator(".team-band").boundingBox())!;
      const name = (await page.locator(".team-band h1").boundingBox())!;
      expect(name.x + name.width).toBeLessThanOrEqual(band.x + band.width);
      // Only a word wider than the band itself may break inside it.
      for (const word of await brokenWords(page)) expect(["Mönchengladbach"]).toContain(word);
      // Each figure keeps its number on one line (one figure to a row here),
      // W – D – L too with double digits, such as 12 – 13 – 13 (the test data's
      // values are single digits).
      expect(await figureLines(page)).toEqual([1, 1, 1, 1]);
      await page.locator(".team-band .figures dd.wdl").evaluate((dd) => (dd.textContent = "12 – 13 – 13"));
      expect(await figureLines(page)).toEqual([1, 1, 1, 1]);
      const columns = await page
        .locator(".team-band .figures > div")
        .evaluateAll((divs) => new Set(divs.map((d) => Math.round(d.getBoundingClientRect().left))).size);
      expect(columns).toBe(1);
    }
  });
}

test("next matches: one prediction time above the cards when they share it, each card saying it locks at kick-off", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1200);
  const section = page.locator("section[aria-labelledby='upcoming-heading']");
  const times = await section
    .locator(".team-match[data-predicted-at]")
    .evaluateAll((cards) => [...new Set(cards.map((c) => c.getAttribute("data-predicted-at")))]);
  const lines = section.locator(".team-match [data-status-line]");
  if (times.length === 1) {
    await expect(section.locator(".intro time")).toHaveAttribute("datetime", times[0]!);
    for (const line of await lines.all()) await expect(line).toHaveText("Prediction locks at kick-off.");
  } else {
    await expect(section.locator(".intro time")).toHaveCount(0);
  }
});

test("season outlook: the achievement chances in green, relegation in the text colour", async ({ page }) => {
  await openAs(page, PAGE, LIGHT, 1200);
  const colour = (name: string) =>
    page
      .locator("#outlook .tile", { has: page.getByText(name, { exact: true }) })
      .locator("dd")
      .evaluate((dd) => getComputedStyle(dd).color);
  const text = await page.locator("#outlook h2").evaluate((h) => getComputedStyle(h).color);
  expect(await colour("Relegation")).toBe(text);
  expect(await colour("Win the title")).not.toBe(text);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the title chart and the table of numbers, no selector", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "networkidle" });
    await expect(page.locator("#trends figure.metric:visible")).toHaveAttribute("data-metric", "title");
    await expect(page.locator("#trends [data-trend-pick]")).toBeHidden();
    await expect(page.locator("#trends details table")).toHaveCount(1);
    // The section links still go to their sections.
    await expect(page.locator(".sections-nav a")).toHaveCount(4);
  });
});
