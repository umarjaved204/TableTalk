// "Does it look and work like a professional site on a phone?"
//
// Runs on emulated phones (see the mobile projects in playwright.config.ts):
// iPhones use WebKit, Safari's engine; Android phones use Chromium. Each
// project has the phone's real screen size, pixel density, touch input and
// mobile user agent. Everything here is measured, not eyeballed.
import type { Page } from "@playwright/test";
import { expect, test } from "./test.ts";
import { auditLayout, layoutShift, type AuditOptions, type AuditResult } from "./layout-audit.ts";

const PAGES = [
  "/premier-league/",
  "/bundesliga/",
  "/premier-league/matches/",
  "/premier-league/brentford/",
  "/premier-league/arsenal/", // with a Champions League section
  "/champions-league/",
  "/track-record/",
  "/methodology/",
  "/",
  "/404/",
];

/** Audit every view of the page: on phones the league page shows one tab at a
 *  time, so each tab is tapped and measured in turn. Problems are merged. */
async function auditAllViews(page: Page, options: AuditOptions = {}): Promise<AuditResult> {
  const merged = await auditLayout(page, options);
  // Then with the page's own disclosures open ("Show 40 more", "Show the
  // numbers"), and closed again.
  const closed = page.locator("main details:not([open])");
  if ((await closed.count()) > 0) {
    const handles = await closed.elementHandles();
    const setOpen = (open: boolean) =>
      Promise.all(handles.map((h) => h.evaluate((el, o) => ((el as HTMLDetailsElement).open = o), open)));
    await setOpen(true);
    const result = await auditLayout(page, options);
    for (const key of Object.keys(merged) as (keyof AuditResult)[])
      merged[key].push(...result[key].map((p) => `[disclosures open] ${p}`));
    await setOpen(false);
  }
  const tabs = page.getByRole("tab");
  const count = (await page.getByRole("tablist").isVisible()) ? await tabs.count() : 0;
  for (let i = 1; i < count; i++) {
    const label = await tabs.nth(i).innerText();
    await tabs.nth(i).click();
    const audit = await auditLayout(page, options);
    for (const key of Object.keys(merged) as (keyof AuditResult)[]) {
      merged[key].push(...audit[key].map((problem) => `[${label} tab] ${problem}`));
    }
  }
  return merged;
}

test.describe("layout on this phone", () => {
  for (const path of PAGES) {
    test(`${path} fits, reads and taps well`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      const audit = await auditAllViews(page);
      expect.soft(audit.sidewaysScroll, "page scrolls sideways").toEqual([]);
      expect.soft(audit.offScreen, "content past the right edge").toEqual([]);
      expect.soft(audit.clipped, "clipped content").toEqual([]);
      expect.soft(audit.smallText, "text under 12px").toEqual([]);
      expect.soft(audit.smallTargets, "tap targets under 24x24").toEqual([]);
      expect.soft(audit.smallMainControls, "main controls under 44px").toEqual([]);
      expect.soft(audit.overlappingTargets, "overlapping tap targets").toEqual([]);
    });
  }

  test("the browser is told it's a mobile page, and zoom is never blocked", async ({ page }) => {
    await page.goto("/premier-league/");
    const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(viewport).toContain("width=device-width");
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/);
    // Body text at 16px or more: below that, iOS Safari zooms in when a form field is focused.
    const body = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
    expect(body).toBeGreaterThanOrEqual(16);
    const select = await page.evaluate(() => {
      const el = document.querySelector("select");
      return el ? parseFloat(getComputedStyle(el).fontSize) : 16;
    });
    expect(select, "form fields under 16px make iOS zoom in").toBeGreaterThanOrEqual(16);
  });

  test("the browser bar matches the theme, and there's a home-screen icon", async ({ page, request }) => {
    await page.goto("/premier-league/");
    const state = await page.evaluate(() => ({
      meta: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
      bg: getComputedStyle(document.body).backgroundColor,
    }));
    expect(state.meta, "theme-color = the page background").toBe(state.bg);
    const icon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
    expect(icon).toBeTruthy();
    expect((await request.get(icon!)).status()).toBe(200);
  });

  test("nothing jumps while the page loads (layout shift <= 0.1)", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium reports layout shifts");
    await page.goto("/premier-league/", { waitUntil: "networkidle" });
    expect(await layoutShift(page)).toBeLessThanOrEqual(0.1);
  });
});

test.describe("WCAG reflow and text resizing", () => {
  for (const path of PAGES) {
    test(`${path}: text enlarged to 200% still fits (WCAG 1.4.4)`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      const audit = await auditAllViews(page, { sizes: false });
      expect.soft(audit.sidewaysScroll).toEqual([]);
      expect.soft(audit.offScreen).toEqual([]);
      expect.soft(audit.clipped).toEqual([]);
    });
  }

  test.describe("wider text spacing (WCAG 1.4.12)", () => {
    // Injecting a stylesheet needs the CSP relaxed, for this test only.
    test.use({ bypassCSP: true });
    test("nothing is cut off", async ({ page }) => {
      await page.goto("/premier-league/", { waitUntil: "networkidle" });
      await page.addStyleTag({
        content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
                  p { margin-bottom: 2em !important; }`,
      });
      const audit = await auditAllViews(page, { sizes: false });
      expect.soft(audit.sidewaysScroll).toEqual([]);
      expect.soft(audit.offScreen).toEqual([]);
      expect.soft(audit.clipped).toEqual([]);
    });
  });
});

test.describe("touch", () => {
  test("Appearance: opens on tap, fits the screen, a tap changes the theme", async ({ page }) => {
    await page.goto("/premier-league/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Appearance" }).tap();
    const dialog = page.getByRole("dialog", { name: "Appearance" });
    await expect(dialog).toBeVisible();
    const box = (await dialog.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, "dialog taller than the screen").toBeLessThanOrEqual(viewport.height);
    await expect(dialog.getByRole("button", { name: "Close" })).toBeInViewport();

    // On short screens the list scrolls inside the dialog; every option must be reachable.
    // The invisible radio covers its whole row, so that's what a finger lands on.
    const programme = dialog.getByRole("radio", { name: /Programme/ });
    await programme.scrollIntoViewIfNeeded();
    await programme.tap();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "programme");
    await dialog.getByRole("button", { name: "Close" }).tap();
    await expect(dialog).toBeHidden();
  });

  test("league chips: current league fully visible, the rest reachable by swiping", async ({ page }) => {
    await page.goto("/ligue-1/", { waitUntil: "networkidle" });
    const current = page.locator('.switcher a[aria-current="page"]');
    await expect(current).toBeInViewport({ ratio: 1 });
    const first = page.locator(".switcher a").first();
    await first.scrollIntoViewIfNeeded();
    await first.tap();
    await expect(page).toHaveURL(/\/premier-league\/$/);
  });

  test("tabs and table controls respond to taps", async ({ page }) => {
    await page.goto("/premier-league/", { waitUntil: "networkidle" });
    const tabs = page.getByRole("tablist");
    if (await tabs.isVisible()) {
      await page.getByRole("tab", { name: "Positions" }).tap();
      await expect(page.locator("#positions")).toBeVisible();
      await page.getByRole("tab", { name: "Table" }).tap();
    }
    await page.locator('label[for="view-full"]').tap();
    await expect(page.locator("[data-league-table]")).toHaveAttribute("data-view", "full");
    await page.locator('label[for="view-short"]').tap();
    await expect(page.locator("[data-league-table] thead th:visible")).toHaveCount(4);
  });
});

// The header's Leagues menu and the skip link on this phone (site shell):
// every menu link can be reached and is fully on screen when focused, on
// short, landscape and enlarged-text screens (WebKit only scrolls a focused
// element that is wholly out of view; the menu's script scrolls the rest).
test.describe("site header on this phone", () => {
  for (const enlarged of [false, true]) {
    const text = enlarged ? " with 200% text" : "";
    test(`menu${text}: opens on tap, every link fully on screen when focused`, async ({ page }) => {
      await page.goto("/premier-league/", { waitUntil: "networkidle" });
      if (enlarged) await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      await page.locator(".menu-button").tap();
      const menu = page.locator("#site-menu");
      await expect(menu).toBeVisible();
      const results = await menu.locator("a").evaluateAll((links) =>
        links
          .filter((a) => a.checkVisibility())
          .map((a) => {
            (a as HTMLElement).focus();
            const r = a.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            const onScreen =
              r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
            return {
              text: a.textContent!.trim().replace(/\s+/g, " "),
              onScreen,
              reached: !!hit && a.contains(hit),
            };
          }),
      );
      // Five leagues and their matches, plus Track record and Methodology below 800px.
      expect(results.length).toBeGreaterThanOrEqual(10);
      const problems = results.filter((r) => !r.onScreen || !r.reached).map((r) => r.text);
      expect(problems, "menu links not fully on screen, or covered, when focused").toEqual([]);
    });
  }

  for (const enlarged of [false, true]) {
    test(`skip link${enlarged ? " with 200% text" : ""}: out of view until focused`, async ({ page }) => {
      await page.goto("/premier-league/", { waitUntil: "networkidle" });
      if (enlarged) await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      const link = page.locator(".skip-link");
      const hidden = (await link.boundingBox())!;
      expect(hidden.y + hidden.height, "unfocused skip link shows at the top").toBeLessThanOrEqual(0);
      await link.focus();
      const shown = (await link.boundingBox())!;
      const viewport = page.viewportSize()!;
      expect(shown.y).toBeGreaterThanOrEqual(0);
      expect(shown.x).toBeGreaterThanOrEqual(0);
      expect(shown.y + shown.height).toBeLessThanOrEqual(viewport.height);
      expect(shown.x + shown.width).toBeLessThanOrEqual(viewport.width);
    });
  }
});
