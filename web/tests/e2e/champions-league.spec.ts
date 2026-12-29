// The Champions League in its league phase: the pipeline's first real file
// (tests/fixtures/champions-league.ts). The knockout rounds are in
// rollover.spec.ts, on that build's made-up ties.
import { CHAMPIONS_LEAGUE } from "../../src/data/champions-league.ts";
import { expect, test } from "./test.ts";

const PAGE = `/${CHAMPIONS_LEAGUE.slug}/`;

test("the page: 36 clubs, top 8 and top 24, every round, and the next matchday", async ({ page }) => {
  await page.goto(PAGE, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Champions League\s+2026–27/);
  await expect(page.locator("#table tbody tr")).toHaveCount(36);
  await expect(page.locator("#table thead .chance")).toHaveText(["Top 8", "Top 24"]);
  await expect(page.locator("#table tr.boundary td.pos")).toHaveText([/^\s*8\b/, /^\s*24\b/]);
  await expect(page.locator("#positions tbody tr")).toHaveCount(36);
  await expect(page.locator("#positions tbody td")).toHaveCount(36 * 5);
  await expect(page.locator("#ties")).toHaveCount(0); // nothing drawn yet
  await expect(page.locator(".next-matches .round")).toHaveText("Matchday 7");
  await expect(page.locator(".next-matches [data-match]")).toHaveCount(18);
  await page.getByText("Show 8 more from Matchday 7").click();
  await expect(page.locator(".next-matches [data-match]").last()).toBeVisible();
});

test("the page says what its numbers are and are not", async ({ page }) => {
  await page.goto(PAGE, { waitUntil: "networkidle" });
  const main = page.locator("main");
  await expect(main).toContainText("Percentages are for the score after 90 minutes");
  await expect(main).toContainText("These chances have not been validated");
  await expect(main).toContainText("Rated from European results only");
  await page.goto("/methodology/#champions-league", { waitUntil: "networkidle" });
  const section = page.locator("#champions-league");
  await expect(section).toContainText("no Europa League or Conference League results after August 2025");
  await expect(section.getByRole("link", { name: "schochastics/football-data" })).toBeVisible();
  await expect(section).toContainText("Open Data Commons Attribution License");
});

test("the 15 clubs we don't cover: a badge, the mark, and no link", async ({ page }) => {
  await page.goto(PAGE, { waitUntil: "networkidle" });
  const guests = page.locator("#table th.team:has(sup)");
  await expect(guests).toHaveCount(15);
  await expect(guests.locator("svg.crest")).toHaveCount(15);
  await expect(guests.locator("a")).toHaveCount(0);
  await expect(page.locator("#table th.team a")).toHaveCount(21);
});

test("ways in: the Leagues menu and the footer, as plain text without a mark", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".menu-button").click();
  const entry = page.locator("#site-menu").getByRole("link", { name: "Champions League" });
  await expect(entry.locator("img, svg")).toHaveCount(0);
  await entry.click();
  await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
  await expect(page.locator(".menu-button")).toHaveAttribute("data-in-league", "");
  for (const path of ["/", "/premier-league/", "/premier-league/arsenal/", "/about/"]) {
    await page.goto(path);
    await expect(page.locator(`footer a[href="${PAGE}"]:visible`), path).toHaveCount(1);
  }
});

test("team pages: a section for a club that is in it, none for one that isn't", async ({ page }) => {
  await page.goto("/premier-league/arsenal/", { waitUntil: "networkidle" });
  const section = page.locator("#champions-league");
  await expect(section).toContainText("9th of 36 in the league phase");
  await expect(section.locator(".tile")).toHaveCount(6);
  await expect(section.locator("[data-match]")).toHaveCount(1);
  await expect(section).toContainText("not been validated");
  await expect(section).toContainText("after 90 minutes");
  await page.goto("/premier-league/brentford/", { waitUntil: "networkidle" });
  await expect(section).toHaveCount(0);
});

test("a table view remembered as All (which this page doesn't offer) shows Full", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tabletalk-table-view", "all"));
  await page.goto(PAGE, { waitUntil: "networkidle" });
  await expect(page.locator("#view-full")).toBeChecked();
});

test("the home page and the team picker stay about the five leagues", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("main")).not.toContainText("Champions League");
  await expect(page.locator("#favourite")).not.toContainText("Galatasaray");
});
