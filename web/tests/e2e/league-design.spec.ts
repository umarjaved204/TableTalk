// The league page as in the owner's league page design (Premier League,
// 1448 px), with the approved identity artwork the design leaves out: the
// league's mark beside its name (48 px) and in every league pill (24 px),
// both clubs' crests on every next-match card (24 px), a crest beside every
// team in the race charts' legends (20 px). At the design's width the
// table, positions and race sit beside the match column with nothing
// scrolling sideways; every chance column and finishing position of the
// league's data is there.
import { expect, test } from "./test.ts";
import { LIGHT, openAs } from "./helpers.ts";
import { LEAGUES } from "../../src/data/leagues.ts";

const PAGE = "/premier-league/";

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

test("the league's mark beside its name (48 px), and a mark in every league pill (24 px)", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const hero = page.locator(".league-hero");
  await expect(hero.getByRole("heading", { level: 1 })).toContainText("Premier League");
  expect(await sizes(hero.locator("h1 img.league-mark"))).toEqual([[48, 48]]);
  const pills = hero.getByRole("navigation", { name: "Leagues" }).getByRole("link");
  await expect(pills).toHaveCount(LEAGUES.length);
  for (const pill of await pills.all())
    expect(await sizes(pill.locator("img.league-mark"))).toEqual([[24, 24]]);
  await expect(hero.locator('.switcher a[aria-current="page"]')).toContainText("Premier League");
  // The explanation box and the tabs to the league's two pages.
  await expect(hero.getByRole("heading", { name: "How to read the table" })).toBeVisible();
  await expect(page.locator(".league-nav.tabs a")).toHaveText(["Table & chances", "Matches"]);
});

test("next matches: at most five cards, each with both clubs' crests (24 px), and a link to every match", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const cards = page.locator("#matches .next-match");
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(5);
  for (const card of await cards.all()) {
    expect(await sizes(card.locator(".fixture img.crest"))).toEqual([
      [24, 24],
      [24, 24],
    ]);
    await expect(card.locator(".outcomes strong")).toHaveCount(3);
  }
  await expect(
    page.locator("#matches").getByRole("link", { name: "All Premier League matches" }),
  ).toHaveAttribute("href", "/premier-league/matches/");
});

test("the race charts' legends show each team's crest (20 px), its latest value and change", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const legends = page.locator(".race-chart .legend li");
  expect(await legends.count()).toBeGreaterThan(0);
  for (const item of await legends.all()) {
    expect(await sizes(item.locator("img.crest"))).toEqual([[20, 20]]);
    await expect(item.locator(".value")).toContainText(/\(([+−]\d+|±0)( pts)?\)/);
  }
});

for (const league of LEAGUES) {
  test(`${league.name} at 1448 px: the design's two columns, nothing scrolls sideways, every chance and position`, async ({
    page,
  }) => {
    await openAs(page, `/${league.slug}/`, LIGHT, 1448);
    if ((await page.locator("#table").count()) === 0) {
      // A test-site data state without numbers: no table to lay out.
      await expect(page.locator(".notice").first()).toBeVisible();
      return;
    }
    const fits = await page.evaluate(() =>
      ["#table .scroll", "#positions .scroll"].map((s) => {
        const el = document.querySelector(s)!;
        return el.scrollWidth <= el.clientWidth;
      }),
    );
    expect(fits).toEqual([true, true]);
    const table = (await page.locator(".table-block").boundingBox())!;
    const matches = (await page.locator("#matches").boundingBox())!;
    expect(matches.x).toBeGreaterThanOrEqual(table.x + table.width);
    // One pill and one column per zone in the data; one heatmap column per position.
    const zones = await page.locator("[data-league-table] thead th.chance").count();
    await expect(page.locator('[data-league-table] input[name="table-chance"]')).toHaveCount(zones);
    const rows = await page.locator("[data-league-table] tbody tr").count();
    await expect(page.locator("#positions thead th")).toHaveCount(rows + 1);
  });
}

test("all five league pills are whole on screen at 1448 px, each with its 24 px mark", async ({ page }) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const pills = page.locator(".league-hero .switcher a");
  await expect(pills).toHaveCount(LEAGUES.length);
  for (const pill of await pills.all()) await expect(pill).toBeInViewport({ ratio: 1 });
  // Not under the box beside the title, either.
  const how = (await page.locator(".league-hero .how").boundingBox())!;
  const last = (await pills.last().boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(how.y + 1);
});

test("the two page tabs are drawn the same height, side by side", async ({ page }) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const drawn = await page.locator(".league-nav.tabs a").evaluateAll((links) =>
    links.map((a) => {
      const r = a.getBoundingClientRect();
      const style = getComputedStyle(a);
      // The colour must stop at the transparent border, or the border is drawn too.
      const top = style.backgroundClip === "padding-box" ? parseFloat(style.borderTopWidth) : 0;
      return [Math.round(r.top + top), Math.round(r.bottom), Math.round(r.height)];
    }),
  );
  expect(drawn[0]).toEqual(drawn[1]);
  expect(drawn[0]![1]! - drawn[0]![0]!).toBe(33); // the design's height
  expect(drawn[0]![2]).toBe(44); // the whole target
});

test("the favourite's row is tinted and starred; only High Contrast rules its name", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "tabletalk-favourite",
      JSON.stringify({ v: 1, team: "arsenal", name: "Arsenal", league: "premier_league" }),
    ),
  );
  const rules = () =>
    page
      .locator('[data-league-table] tbody tr[data-team="arsenal"] .team')
      .evaluate((cell) => getComputedStyle(cell).boxShadow);
  await openAs(page, PAGE, LIGHT, 1448);
  expect(await rules()).toBe("none");
  await page.evaluate(() => (document.documentElement.dataset["theme"] = "contrast"));
  expect(await rules()).toContain("2px");
});

test("the next matches column is as tall as its matches, not the main column", async ({ page }) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const column = (await page.locator("#matches").boundingBox())!;
  const content = await page
    .locator("#matches .next-matches")
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(column.height - content - 2)).toBeLessThanOrEqual(2);
  const main = (await page.locator("section.race").boundingBox())!;
  expect(column.y + column.height).toBeLessThan(main.y + main.height);
});

test("Full shows the design's principal chances and the picked one; All shows every chance", async ({
  page,
}) => {
  await openAs(page, PAGE, LIGHT, 1448);
  const shown = () =>
    page
      .locator("[data-league-table] thead th.chance:visible")
      .evaluateAll((ths) => ths.map((th) => th.getAttribute("data-zone")));
  expect(await shown()).toEqual(["title", "top_four", "relegation"]);
  // Picking an extra chance adds its column (and it is the bold one). Visitors click the pill (the label).
  await page.locator('label[for="chance-top_half"]').click();
  expect(await shown()).toEqual(["title", "top_four", "top_half", "relegation"]);
  // All: every chance in the data, together.
  await page.getByText("All", { exact: true }).click();
  expect(await shown()).toEqual(["title", "top_four", "top_five", "top_half", "relegation"]);
  await page.reload();
  expect(await shown()).toEqual(["title", "top_four", "top_five", "top_half", "relegation"]);
});

for (const width of [1280, 1366]) {
  test(`two columns at ${width} px: every league's Full table and heatmap fit beside the match column`, async ({
    page,
  }) => {
    for (const league of LEAGUES) {
      await openAs(page, `/${league.slug}/`, LIGHT, width);
      if ((await page.locator("#table").count()) === 0) continue;
      const fits = await page.evaluate(() =>
        ["#table .scroll", "#positions .scroll"].map((s) => {
          const el = document.querySelector(s)!;
          return el.scrollWidth <= el.clientWidth;
        }),
      );
      expect(fits, league.name).toEqual([true, true]);
      const table = (await page.locator(".table-block").boundingBox())!;
      const matches = (await page.locator("#matches").boundingBox())!;
      expect(matches.x, league.name).toBeGreaterThanOrEqual(table.x + table.width);
    }
  });
}

test("relegation bars: rounded dashes, each exactly its chance, in Full and All", async ({ page }) => {
  await openAs(page, PAGE, LIGHT, 1448);
  for (const view of ["Full", "All"]) {
    await page.locator(`label[for="view-${view.toLowerCase()}"]`).click();
    const bars = await page
      .locator('[data-league-table] tbody td.chance[data-zone="relegation"]')
      .evaluateAll((tds) =>
        tds.map((td) => {
          const rect = td.querySelector("svg.cbar rect")!;
          const track = td.querySelector("svg.cbar")!.getBoundingClientRect().width;
          return {
            text: td.querySelector(".value")!.textContent!.trim(),
            width: rect.getAttribute("width")!,
            drawn: rect.getBoundingClientRect().width / track,
            fill: getComputedStyle(rect).fill,
            visible: (td as HTMLElement).checkVisibility(),
          };
        }),
      );
    expect(bars.length, view).toBeGreaterThan(0);
    for (const bar of bars) {
      expect(bar.visible, view).toBe(true);
      expect(bar.fill, `${view}: ${bar.text}`).toContain("#chance-dashes"); // the dash pattern, not a solid bar
      const share = parseFloat(bar.width) / 100;
      expect(bar.drawn, `${view}: ${bar.text}`).toBeCloseTo(share, 2); // drawn to its chance, never past it
      // "<1%" is under half a percent: at most a sliver; no bar is ever longer than its track.
      if (bar.text === "<1%") expect(share).toBeLessThan(0.005);
      expect(share).toBeLessThanOrEqual(1);
    }
  }
});

// The matches page copies the league page's pills, title, box, tabs and match
// card into styles of its own (shared, they would be too large to inline), so
// this compares what the two pages really draw.
for (const width of [390, 1448]) {
  test(`at ${width}px the matches page draws the pills, title, box, tabs and match cards as the league page does`, async ({
    page,
  }) => {
    const card = '[data-status="upcoming"]:not(.off-schedule)';
    /** [what it is, on the league page, on the matches page] */
    const parts = [
      ["current pill", ".switcher a[aria-current]"],
      ["other pill", ".switcher a:not([aria-current])"],
      ["title", "h1"],
      ["season", "h1 .season"],
      ["league mark", "h1 img.league-mark"],
      ["box", ".how"],
      ["box heading", ".how h2"],
      ["open tab", ".league-nav.tabs a[aria-current]"],
      ["other tab", ".league-nav.tabs a:not([aria-current])"],
      ["card", `.next-match${card}`, `.match${card}`],
      ...[".fixture", ".vs", ".when", ".bar", ".outcomes", ".chip", ".status"].map((part) => [
        `card ${part}`,
        `.next-match${card} ${part}`,
        `.match${card} ${part}`,
      ]),
    ].map(([name, league, matches]) => ({ name: name!, league: league!, matches: matches ?? league! }));
    const drawn = (selectors: string[]) =>
      page.evaluate((selectors) => {
        const props = [
          "font-family",
          "font-size",
          "font-weight",
          "line-height",
          "letter-spacing",
          "text-transform",
          "color",
          "background-color",
          "border-top-width",
          "border-top-color",
          "border-bottom-width",
          "border-bottom-color",
          "border-top-left-radius",
          "padding-top",
          "padding-right",
          "padding-bottom",
          "padding-left",
          "column-gap",
          "row-gap",
        ];
        return selectors.map((selector) => {
          const el = document.querySelector(selector);
          if (!el) return null;
          const style = getComputedStyle(el);
          const look = Object.fromEntries(props.map((p) => [p, style.getPropertyValue(p)]));
          if (!el.matches(".chip")) return look;
          // A chip's icon is an SVG with a gap on one page and a mask with a margin on the
          // other: compare where the words start and the chip's height, not the gap.
          const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          while (words.nextNode() && !words.currentNode.textContent!.trim());
          const text = document.createRange();
          text.selectNodeContents(words.currentNode);
          const box = el.getBoundingClientRect();
          const start = text.getBoundingClientRect().left - box.left;
          delete look["column-gap"];
          delete look["row-gap"];
          return { ...look, "words start": start.toFixed(1), height: box.height.toFixed(1) };
        });
      }, selectors);
    await openAs(page, PAGE, LIGHT, width);
    // On a phone the league page's match cards are behind a tab.
    const tab = page.getByRole("tab", { name: "Next matches", exact: true });
    if (await tab.isVisible()) await tab.click();
    const league = await drawn(parts.map((p) => p.league));
    await page.goto(`${PAGE}matches/`, { waitUntil: "networkidle" });
    const matches = await drawn(parts.map((p) => p.matches));
    for (const [i, part] of parts.entries()) {
      expect(league[i], `${part.name} on the league page`).not.toBeNull();
      expect.soft(matches[i], part.name).toEqual(league[i]);
    }
  });
}
