// The site header and footer (src/components/SiteHeader.astro, SiteFooter.astro).
//   - the header is one row at every width at normal text size;
//   - the Leagues menu (an HTML popover) lists the five leagues and their
//     matches pages, opens and closes by keyboard, marks the current page,
//     and works without JavaScript;
//   - below 800px the button is "Menu" and also holds Track record and
//     Methodology, and "Your team" and Appearance are icons that keep their names;
//   - the menu stays on screen, and every link in it is reached by Tab and
//     fully shown when focused, on short, landscape and enlarged-text screens
//     (mobile.spec.ts checks the same on the phone profiles, WebKit included);
//   - every page's footer links to the five leagues, Track record and
//     Methodology (the way to them in a browser without popovers);
//   - the skip link is out of view until focused, at any text size.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { E2E_OUT_DIR } from "./site.ts";
import { expect, test } from "./test.ts";

const LEAGUES = ["Premier League", "Bundesliga", "La Liga", "Serie A", "Ligue 1"];
const SLUGS = ["premier-league", "bundesliga", "la-liga", "serie-a", "ligue-1"];

test("the header is one row at every width from 320 to 1400px", async ({ page }) => {
  await page.goto("/premier-league/");
  const tall: string[] = [];
  for (let width = 320; width <= 1400; width += 40) {
    await page.setViewportSize({ width, height: 800 });
    const height = await page.evaluate(
      () => document.querySelector(".site-header")!.getBoundingClientRect().height,
    );
    if (height > 72) tall.push(`${width}px: ${Math.round(height)}px`);
  }
  expect(tall, "widths where the header is more than one row").toEqual([]);
});

for (const width of [1280, 390]) {
  test(`the Leagues menu at ${width}px: five leagues and their matches, opened and closed by keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/methodology/");
    const name = width >= 800 ? "Leagues" : "Menu";
    const button = page.getByRole("button", { name, exact: true });
    const menu = page.locator("#site-menu");
    await expect(menu).toBeHidden();

    await button.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    await expect(button, "screen readers hear it is open").toHaveAttribute("aria-expanded", "true");
    for (const [i, league] of LEAGUES.entries()) {
      await expect(menu.getByRole("link", { name: league, exact: true })).toHaveAttribute(
        "href",
        `/${SLUGS[i]}/`,
      );
      await expect(
        menu.getByRole("link", { name: new RegExp(`^Matches in (the )?${league}$`) }),
      ).toHaveAttribute("href", `/${SLUGS[i]}/matches/`);
    }
    // Every link in the open menu is a main control (44px high), inside the screen.
    const boxes = await menu.locator("a").evaluateAll((links) =>
      links
        .filter((a) => a.getClientRects().length > 0)
        .map((a) => {
          const r = a.getBoundingClientRect();
          return { text: a.textContent!.trim(), height: r.height, left: r.left, right: r.right };
        }),
    );
    for (const box of boxes) {
      expect(box.height, box.text).toBeGreaterThanOrEqual(44);
      expect(box.left, box.text).toBeGreaterThanOrEqual(0);
      expect(box.right, box.text).toBeLessThanOrEqual(width);
    }
    // Track record and Methodology are in the row on wide screens, in the menu on phones.
    const inMenu = menu.getByRole("link", { name: "Track record" });
    const inRow = page.locator(".page-link").getByRole("link", { name: "Track record" });
    if (width >= 800) {
      await expect(inMenu).toBeHidden();
      await expect(inRow).toBeVisible();
    } else {
      await expect(inMenu).toBeVisible();
      await expect(inRow).toBeHidden();
      await expect(menu.getByRole("link", { name: "Methodology" })).toHaveAttribute("aria-current", "page");
    }

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button, "focus returns to the menu button").toBeFocused();
  });
}

test("the menu marks the page you're on, and the button marks a league's pages", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/bundesliga/matches/");
  const button = page.locator(".menu-button");
  await expect(button).toHaveAttribute("data-in-league", "");
  await button.click();
  const menu = page.locator("#site-menu");
  await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(menu.locator('[aria-current="page"]')).toHaveAttribute("href", "/bundesliga/matches/");
  await page.goto("/track-record/");
  await expect(page.locator(".menu-button")).not.toHaveAttribute("data-in-league");
});

test("on a phone, Your team and Appearance are icons that keep their names", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  for (const name of ["Your team", "Appearance"]) {
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toBeVisible();
    const box = (await button.boundingBox())!;
    expect(Math.round(box.width), name).toBe(44);
    expect(Math.round(box.height), name).toBe(44);
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the Leagues menu still opens, and its links work", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/methodology/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.locator("#site-menu");
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "La Liga", exact: true }).click();
    await expect(page).toHaveURL(/\/la-liga\/$/);
  });
});

// Without popovers (older browsers) the menu button is hidden; the footer
// is then the way to every primary destination, on every page.
test("every page's footer links to the five leagues, Track record and Methodology", async () => {
  const missing: string[] = [];
  const targets = [...SLUGS.map((slug) => `/${slug}/`), "/track-record/", "/methodology/"];
  for (const entry of readdirSync(E2E_OUT_DIR, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || entry.name !== "index.html") continue;
    const html = readFileSync(join(entry.parentPath, entry.name), "utf8");
    const footer = /<footer\b[\s\S]*<\/footer>/.exec(html)?.[0] ?? "";
    for (const href of targets)
      if (!footer.includes(`href="${href}"`)) missing.push(`${entry.parentPath}: ${href}`);
  }
  expect(missing, "pages whose footer misses a primary destination").toEqual([]);
});

test("a browser without popovers gets no menu button (the fallback rule is in the stylesheet)", async ({
  page,
}) => {
  await page.goto("/premier-league/");
  // Chromium supports popovers, so the rule itself is checked: an
  // @supports not selector(:popover-open) block that hides the menu's item.
  const hides = await page.evaluate(() => {
    const found: string[] = [];
    const walk = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSSupportsRule && /not\s+selector\(:popover-open\)/.test(rule.conditionText)) {
          for (const inner of rule.cssRules)
            if (inner instanceof CSSStyleRule && inner.style.display === "none")
              found.push(inner.selectorText);
        } else if ("cssRules" in rule) walk((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found;
  });
  expect(hides.some((selector) => selector.includes("menu-item"))).toBe(true);
  // ...and the item it hides is the one holding the button and the menu.
  await expect(page.locator(".menu-item .menu-button")).toHaveCount(1);
  await expect(page.locator(".menu-item #site-menu")).toHaveCount(1);
});

test("a click beside the menu panel closes it and reaches nothing; a click inside it doesn't", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/methodology/");
  await page.locator(".menu-button").click();
  const menu = page.locator("#site-menu");
  const panel = page.locator(".menu-panel");
  await expect(menu).toBeVisible();
  await panel.locator(".menu-title").click();
  await expect(menu, "a click on the panel's own label keeps it open").toBeVisible();
  const box = (await panel.boundingBox())!;
  // Below the panel, inside the popover's invisible frame.
  await page.mouse.click(box.x + 8, box.y + box.height + 40);
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/methodology\/$/);
});

for (const [width, height, enlarged] of [
  [360, 480, false],
  [740, 360, false],
  [640, 320, false],
  [360, 740, true],
  [740, 360, true],
  [1280, 400, false],
  [1280, 720, true],
] as const) {
  test(`menu at ${width}x${height}${enlarged ? " with 200% text" : ""}: every link fully on screen when focused by Tab`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/about/");
    if (enlarged) await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await page.locator(".menu-button").focus();
    await page.keyboard.press("Enter");
    const menu = page.locator("#site-menu");
    await expect(menu).toBeVisible();
    const box = (await menu.boundingBox())!;
    expect(box.y + box.height, "the menu ends on screen").toBeLessThanOrEqual(height);
    const expected = await menu
      .locator("a")
      .evaluateAll((links) => links.filter((a) => a.checkVisibility()).length);
    const problems: string[] = [];
    let reached = 0;
    for (let i = 0; i < expected; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement | null;
        if (!a?.closest("#site-menu")) return null;
        const r = a.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const onScreen =
          r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
        return { text: a.textContent!.trim().replace(/\s+/g, " "), ok: onScreen && !!hit && a.contains(hit) };
      });
      if (!info) break;
      reached++;
      if (!info.ok) problems.push(info.text);
    }
    expect(reached, "every menu link is reached by Tab").toBe(expected);
    expect(problems, "links not fully on screen, or covered, when focused").toEqual([]);
  });
}

for (const [width, enlarged] of [
  [360, false],
  [360, true],
  [1280, false],
  [1280, true],
] as const) {
  test(`skip link at ${width}px${enlarged ? " with 200% text" : ""}: out of view until Tab, then fully shown and working`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/premier-league/");
    if (enlarged) await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    const link = page.getByRole("link", { name: "Skip to content" });
    const hidden = (await link.boundingBox())!;
    expect(hidden.y + hidden.height, "unfocused, no part of it is on the page").toBeLessThanOrEqual(0);
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    const shown = (await link.boundingBox())!;
    expect(shown.y).toBeGreaterThanOrEqual(0);
    expect(shown.x).toBeGreaterThanOrEqual(0);
    expect(shown.y + shown.height).toBeLessThanOrEqual(740);
    expect(shown.x + shown.width).toBeLessThanOrEqual(width);
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("main");
  });
}

test("Appearance on a small phone: only the choices scroll, so Close stays in view", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.locator("[data-open-appearance]").click();
  const dialog = page.locator("#appearance");
  await dialog.locator('input[name="theme"]').last().focus();
  const scrolled = await dialog.locator(".body").evaluate((el) => el.scrollTop);
  expect(scrolled, "the list is longer than the phone").toBeGreaterThan(0);
  expect(await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
  await expect(dialog.locator("[data-close]")).toBeInViewport({ ratio: 1 });
  await dialog.locator("[data-close]").click();
  await expect(dialog).toBeHidden();
});
