// The track record page (page-track-record, Phase 5): the answer first, both
// comparisons given the same weight, small samples labelled, and no published
// information lost. The page itself shows the "mature" test data; every other
// data state is a test-only page (/identity-check/track-record/<state>/,
// tests/fixtures/track-record-states.ts).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { DARK, LIGHT, THEME_IDS, hasSidewaysScroll, openAs } from "./helpers.ts";
import { expect, test } from "./test.ts";

const CONTRAST = "contrast";
const PAGE = "/track-record/";
const state = (name: string) => `/identity-check/track-record/${name}/`;
const panel = (page: Page, id: "base" | "market") => page.locator(`[data-verdict-panel="${id}"]`);

/** What a visitor sees of each panel: its box and how its words are set. */
async function panelLook(page: Page) {
  return page.locator("[data-verdict-panel]").evaluateAll((els) =>
    els.map((el) => {
      const set = (selector: string) => {
        const s = getComputedStyle(el.querySelector(selector)!);
        return [s.fontFamily, s.fontSize, s.fontWeight, s.color, s.textTransform];
      };
      const box = el.getBoundingClientRect();
      const own = getComputedStyle(el);
      return {
        size: [Math.round(box.width), Math.round(box.height)],
        surface: [own.backgroundColor, own.borderTopColor, own.borderTopWidth, own.padding],
        heading: set("h2"),
        verdict: set(".verdict"),
        scores: set(".scores"),
      };
    }),
  );
}

/** Open every disclosure on the page. */
async function openAll(page: Page): Promise<void> {
  await page
    .locator("main details")
    .evaluateAll((els) => els.forEach((el) => ((el as HTMLDetailsElement).open = true)));
}

test.describe("the hero", () => {
  for (const width of [320, 360, 768, 1280]) {
    test(`both verdict panels have the same size, surface and type at ${width}px, in every theme`, async ({
      page,
    }) => {
      await openAs(page, state("better-and-worse"), LIGHT, width);
      await expect(panel(page, "base").locator(".verdict")).toHaveText("model better");
      await expect(panel(page, "market").locator(".verdict")).toHaveText("model worse");
      for (const theme of THEME_IDS) {
        await page.evaluate((t) => (document.documentElement.dataset["theme"] = t), theme);
        const [base, market] = await panelLook(page);
        expect(market, theme).toEqual(base);
      }
    });
  }

  test("both verdicts are on a 360 × 740 phone's first screen", async ({ page }) => {
    await openAs(page, state("better-and-worse"), LIGHT, 360);
    await page.setViewportSize({ width: 360, height: 740 });
    for (const id of ["base", "market"] as const) {
      const box = (await panel(page, id).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, id).toBeLessThanOrEqual(740);
    }
  });

  test("each panel has its own scores, difference, interval and number of matches", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    const base = panel(page, "base");
    await expect(base).toContainText("Log loss: model 0.989, average 1.061");
    await expect(base).toContainText("Difference −0.072 ± 0.044, 183 matches");
    await expect(base.locator(".early")).toHaveCount(0);
    const market = panel(page, "market");
    await expect(market.locator(".verdict")).toHaveText("no detectable difference");
    await expect(market).toContainText("Log loss: model 0.991, odds 0.972");
    await expect(market).toContainText("Difference +0.019 ± 0.036, 150 matches");
    await expect(market.locator(".early")).toHaveText("Early evidence · 150 of about 1,381 matches");
    // The two comparisons don't cover the same matches here, and the page says so.
    await expect(page.locator("[data-market-coverage]")).toHaveText(
      "Right now it covers 150 of the 183 scored.",
    );
  });

  test("the goal net: not requested on a phone, not shown in High Contrast", async ({ page }) => {
    const art: string[] = [];
    page.on("request", (r) => {
      if (/goal-net/.test(r.url())) art.push(r.url());
    });
    await openAs(page, PAGE, LIGHT, 390);
    expect(art).toEqual([]);
    await expect(page.locator(".record-hero .scene")).toBeHidden();
    await openAs(page, PAGE, LIGHT, 1280);
    await expect(page.locator(".record-hero .scene")).toBeVisible();
    expect(new Set(art).size).toBe(1);
    await page.evaluate((t) => (document.documentElement.dataset["theme"] = t), CONTRAST);
    await expect(page.locator(".record-hero .scene")).toBeHidden();
  });

  test("numbers over 30 hours old carry a warning in the hero", async ({ page }) => {
    const line = page.locator(".record-hero [data-stale-message]");
    await openAs(page, PAGE, LIGHT, 390);
    await expect(line).not.toContainText("out of date");
    await page.clock.setFixedTime(new Date("2026-10-05T09:00:00Z"));
    await page.reload();
    await expect(line).toContainText("these numbers may be out of date");
    const [ink, fill] = await line.evaluate((el) => {
      const probe = document.createElement("i");
      probe.style.cssText = "color:var(--warn-text);background:var(--warn-bg)";
      document.body.append(probe);
      const want = getComputedStyle(probe);
      const got = getComputedStyle(el);
      return [got.color === want.color, got.backgroundColor === want.backgroundColor];
    });
    expect([ink, fill]).toEqual([true, true]);
  });
});

test.describe("early evidence", () => {
  test("the same label on a good and a bad early result, each with its own sample", async ({ page }) => {
    await openAs(page, state("early-worse-and-better"), LIGHT, 1280);
    await expect(panel(page, "base").locator(".verdict")).toHaveText("model worse");
    await expect(panel(page, "base").locator(".early")).toHaveText("Early evidence · 72 of about 87 matches");
    await expect(panel(page, "market").locator(".verdict")).toHaveText("model better");
    await expect(panel(page, "market").locator(".early")).toHaveText(
      "Early evidence · 60 of about 159 matches",
    );
    const [base, market] = await panelLook(page);
    expect(market).toEqual(base);
    // The label leads to what it means.
    await panel(page, "base").locator(".early a").click();
    const note = page.locator("#early-evidence");
    await expect(note).toBeInViewport();
    await expect(note).toContainText("an estimate, not a pass mark");
  });

  test("league rows are labelled too, and keep their verdict and interval", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    const laLiga = page.locator('[data-comparison="base"] [data-competition="la_liga"]');
    await expect(laLiga).toContainText("model better");
    await expect(laLiga).toContainText("−0.076 ± 0.063");
    await expect(laLiga.locator("[data-early]")).toHaveText("Early evidence · 90 of about 148 matches");
    // Enough matches, or nothing to judge yet: no label.
    const all = page.locator('[data-comparison="base"] [data-competition="all"]');
    await expect(all.locator("[data-early]")).toHaveCount(0);
    const bundesliga = page.locator('[data-comparison="market"] [data-competition="bundesliga"]');
    await expect(bundesliga).toContainText("no scored matches yet");
    await expect(bundesliga.locator("[data-early]")).toHaveCount(0);
  });
});

test.describe("nothing lost", () => {
  test("the sections, in the approved order", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    await expect(page.locator("main :is(h1, h2)")).toHaveText([
      "Track record",
      "Compared with league-average forecasts",
      "Compared with bookmakers' odds",
      "How the model compares",
      "Champions League",
      "Calibration",
      "How the record is kept honest",
      "Scored matches",
    ]);
  });

  test("every column of every table", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    const columns = (other: string) => [
      "League",
      "Verdict",
      "Matches",
      "Model",
      other,
      "Difference ± 95% interval",
      "First half",
      "Second half",
      "Matches needed",
    ];
    await expect(page.locator('[data-comparison="base"] thead th')).toHaveText(columns("League average"));
    await expect(page.locator('[data-comparison="market"] thead th')).toHaveText(columns("Bookmakers"));
    await expect(page.locator("[data-calibration-table] thead th")).toHaveText([
      "Outcome",
      "Forecast range",
      "Forecasts",
      "Average forecast",
      "Happened",
      "95% interval",
    ]);
    for (const table of await page.locator("[data-scored-table]").all())
      await expect(table.locator("thead th")).toHaveText([
        "Kick-off",
        "Match",
        "Score",
        "Home",
        "Draw",
        "Away",
        "Log loss",
        "Predicted",
        "Model version",
      ]);
  });

  test("all seven counts, and the sum they make", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    await expect(page.locator(".counts dd")).toHaveText(["189", "183", "3", "2", "1", "1", "0"]);
    await expect(page.locator("[data-accounting]")).toHaveText(
      "189 locked = 183 scored + 3 awaiting a result + 2 voided + 1 not counted",
    );
    await page.goto(state("counts-disagree"));
    await expect(page.locator(".counts dd")).toHaveCount(7);
    await expect(page.locator("[data-accounting]")).toHaveCount(0);
  });

  test("the pipeline's notes are in a disclosure; the integrity rules are not", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    const notes = page.locator("[data-pipeline-notes]");
    await expect(notes.locator("li").first()).toBeHidden();
    await notes.locator("summary").click();
    await expect(notes.locator("li").first()).toBeVisible();
    await expect(page.locator(".how")).toContainText("This can't prevent a change; it makes one detectable.");
  });
});

test.describe("scored matches", () => {
  test("ten open, the rest behind a disclosure named for how many there are", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    const rows = page.locator("[data-scored-table] tbody tr");
    await expect(rows).toHaveCount(50);
    await expect(rows.filter({ visible: true })).toHaveCount(10);
    const more = page.locator("[data-more-matches] > summary");
    await expect(more).toHaveText(/Show 40 more/);
    // By keyboard, as any <details>.
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(rows.filter({ visible: true })).toHaveCount(50);
    await expect(more.locator(".when-open")).toBeVisible();
    await expect(more.locator(".when-closed")).toBeHidden();
    // One list in two tables: the kick-offs run on, newest first.
    const times = await rows
      .locator("td.kickoff time")
      .evaluateAll((els) => els.map((el) => (el as HTMLTimeElement).dateTime));
    expect([...times].sort().reverse()).toEqual(times);
  });

  for (const [name, total, label] of [
    ["seven-matches", 7, null],
    ["ten-matches", 10, null],
    ["seventeen-matches", 17, "Show 7 more"],
  ] as const) {
    test(`${total} matches: ${label ?? "no disclosure"}`, async ({ page }) => {
      await openAs(page, state(name), LIGHT, 390);
      const rows = page.locator("[data-scored-table] tbody tr");
      await expect(rows).toHaveCount(total);
      await expect(rows.filter({ visible: true })).toHaveCount(Math.min(total, 10));
      const more = page.locator("[data-more-matches]");
      if (label) await expect(more.locator(".when-closed")).toHaveText(label);
      else await expect(more).toHaveCount(0);
    });
  }

  test("a phone shows the clubs, score and all three chances; the rest is a sideways scroll away", async ({
    page,
  }) => {
    await openAs(page, PAGE, LIGHT, 360);
    const box = page.locator(".record-table-scroll", { has: page.locator("[data-scored-table]") }).first();
    await box.scrollIntoViewIfNeeded();
    const edge = await box.evaluate((el) => el.getBoundingClientRect().right);
    const row = page.locator("[data-scored-table] tbody tr").first();
    for (const cell of [".match", ".score", ".chance >> nth=2"]) {
      const b = (await row.locator(cell).boundingBox())!;
      expect(b.x + b.width, cell).toBeLessThanOrEqual(edge + 0.5);
    }
    await expect(row.locator(".kickoff-in time")).toBeVisible();
    await expect(page.locator(".record-table-hint", { hasText: "model version" }).first()).toBeVisible();
    // The box takes the keyboard, and the last column can be reached.
    await box.focus();
    await box.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(row.locator(".version")).toBeInViewport({ ratio: 0.98 });
    await expect(row.locator(".match")).toBeInViewport(); // still says which match
    expect(await hasSidewaysScroll(page)).toBe(false);
  });

  test("on a tablet, the numbers are on screen beside the verdict and the match", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 768);
    for (const [table, cell] of [
      ['[data-comparison="base"]', "td >> nth=3"],
      ["[data-scored-table]", ".loss"],
    ] as const) {
      const box = page.locator(".record-table-scroll", { has: page.locator(table) }).first();
      const edge = await box.evaluate((el) => el.getBoundingClientRect().right);
      const b = (await page.locator(`${table} tbody tr`).first().locator(cell).boundingBox())!;
      expect(b.x + b.width, table).toBeLessThanOrEqual(edge);
    }
  });

  test("both clubs' crests and the league's mark at 20 px on every row", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 1280);
    const bad = await page.locator("[data-scored-table] tbody tr").evaluateAll((rows) =>
      rows.flatMap((row, i) => {
        const sides = [...row.querySelectorAll("[data-team]")];
        const crests = sides.map((s) => s.querySelector(".crest"));
        const mark = row.querySelector(".league-mark");
        const right = (el: Element | null) => el?.getAttribute("width") === "20";
        return sides.length === 2 && crests.every(right) && right(mark) ? [] : [i];
      }),
    );
    expect(bad).toEqual([]);
    // One mark per league row of both comparison tables; none for all leagues.
    const marks = page.locator('[data-comparison] tr[data-competition] .league-mark[width="20"]');
    await expect(marks).toHaveCount(8);
    await expect(page.locator('[data-competition="all"] .league-mark')).toHaveCount(0);
  });

  test("the hidden rows' crests aren't fetched until the list is opened", async ({ page }) => {
    const fetched = new Set<string>();
    page.on("request", (r) => {
      if (r.resourceType() === "image") fetched.add(new URL(r.url()).pathname);
    });
    await openAs(page, PAGE, LIGHT, 1280);
    const outside = await page.evaluate(() => {
      const path = (img: HTMLImageElement) => new URL(img.src).pathname;
      const closed = document.querySelector("[data-more-matches]")!;
      const all = [...document.querySelectorAll<HTMLImageElement>("main img[src]")];
      const open = new Set(all.filter((i) => !closed.contains(i)).map(path));
      return [...new Set(all.filter((i) => closed.contains(i)).map(path))].filter((p) => !open.has(p));
    });
    await page.locator("[data-more-matches]").scrollIntoViewIfNeeded();
    await page.waitForLoadState("networkidle");
    expect(outside.filter((p) => fetched.has(p))).toEqual([]);
  });
});

test.describe("data states", () => {
  test("nothing scored: says so, with every section and no comparison", async ({ page }) => {
    await openAs(page, state("nothing-scored"), LIGHT, 390);
    await expect(page.locator(".verdict")).toHaveText(["no scored matches yet", "no scored matches yet"]);
    await expect(page.locator("main")).toContainText("No locked predictions have been scored yet");
    await expect(page.locator("main")).toContainText("The first match since recording started kicks off on");
    await expect(page.locator("[data-comparison]")).toHaveCount(0);
    await expect(page.locator("[data-calibration-table]")).toHaveCount(0);
    await expect(page.locator("[data-scored-table]")).toHaveCount(0);
    await expect(page.locator(".counts dd")).toHaveCount(7);
  });

  test("too few for the calibration chart: the reason, and the table already open", async ({ page }) => {
    await openAs(page, state("few"), LIGHT, 390);
    await expect(panel(page, "market")).toContainText("A verdict needs more scored matches.");
    await expect(page.locator(".calibration-chart")).toHaveCount(0);
    await expect(page.locator("[data-calibration-chart-hidden]")).toBeVisible();
    await expect(page.locator("[data-calibration-table]")).toBeVisible();
  });

  test("enough for the chart: the table opens under it", async ({ page }) => {
    await openAs(page, PAGE, LIGHT, 390);
    await expect(page.locator(".calibration-chart svg").first()).toBeVisible();
    await expect(page.locator("[data-calibration-table]")).toBeHidden();
    await page.getByText("Show the numbers").click();
    await expect(page.locator("[data-calibration-table] tbody tr").last()).toBeVisible();
  });

  test("no detectable difference, both ways", async ({ page }) => {
    await openAs(page, state("no-difference"), LIGHT, 390);
    await expect(page.locator(".verdict")).toHaveText([
      "no detectable difference",
      "no detectable difference",
    ]);
  });

  for (const name of ["no-odds", "no-baseline"]) {
    test(`${name}: the bookmakers' panel says why it is empty, at the same size`, async ({ page }) => {
      await openAs(page, state(name), LIGHT, 1280);
      await expect(panel(page, "market").locator(".verdict")).toHaveText("no scored matches yet");
      await expect(panel(page, "market")).toContainText("Odds arrive a few days after each match.");
      await expect(panel(page, "base").locator(".verdict")).toHaveText("model better");
      const [base, market] = await panelLook(page);
      expect(market!.size).toEqual(base!.size);
    });
  }

  for (const [name, reason] of [
    ["newer-format", "in a newer format than this site understands"],
    ["missing", "missing from the published data"],
  ] as const) {
    test(`${name}: a prominent message and no numbers`, async ({ page }) => {
      await openAs(page, state(name), LIGHT, 390);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Track record");
      const notice = page.locator("main").getByRole("status");
      await expect(notice).toContainText("The track record can't be read right now");
      await expect(notice).toContainText(reason);
      await expect(page.locator("main table, main [data-verdict-panel]")).toHaveCount(0);
    });
  }

  for (const name of [
    "nothing-scored",
    "few",
    "better-and-worse",
    "early-worse-and-better",
    "no-baseline",
    "seventeen-matches",
    "missing",
  ]) {
    test(`${name}: accessible, and no sideways scroll at 320px or with 200% text`, async ({ page }) => {
      for (const theme of [LIGHT, DARK, CONTRAST]) {
        await openAs(page, state(name), theme, 320);
        await page.evaluate((t) => (document.documentElement.dataset["theme"] = t), theme);
        await openAll(page);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(results.violations.map((v) => `${theme} ${v.id}: ${v.nodes.length}`)).toEqual([]);
        expect(await hasSidewaysScroll(page), theme).toBe(false);
      }
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      expect(await hasSidewaysScroll(page), "200% text").toBe(false);
    });
  }
});

for (const width of [320, 360, 390, 768, 1024, 1280, 1366, 1440, 1920]) {
  test(`${width}px: the page never scrolls sideways, at 100% or 200% text`, async ({ page }) => {
    await openAs(page, PAGE, LIGHT, width);
    await openAll(page);
    expect(await hasSidewaysScroll(page)).toBe(false);
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    expect(await hasSidewaysScroll(page)).toBe(false);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("everything is there, and the rest of the matches open", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator(".verdict")).toHaveText(["model better", "no detectable difference"]);
    await expect(page.locator(".record-hero .facts")).toContainText("UTC");
    const rows = page.locator("[data-scored-table] tbody tr");
    await expect(rows.filter({ visible: true })).toHaveCount(10);
    await page.locator("[data-more-matches] > summary").click();
    await expect(rows.filter({ visible: true })).toHaveCount(50);
    await page.getByText("Show the numbers").click();
    await expect(page.locator("[data-calibration-table]")).toBeVisible();
  });
});
