// Crests and marks on a real page, on every theme (identity-foundation).
// Uses the test-only identity check page (tests/pages/identity-check/), built
// only for these tests. The same tests run in both build modes
// (src/identity/art-mode.ts): CI builds public, where no crest has a theme
// variant; a private build (TABLETALK_ART=private npx playwright test, on the
// owner's machine) has Juventus and Venezia (dark), Lazio (light) and
// Ligue 1's mark (dark). The page says which it is.
import { expect, test, type Page } from "@playwright/test";

const URL = "/identity-check/crests/";
const LIGHT = ["matchday", "programme"];
const DARK = ["floodlights", "tactics", "nightgame", "terrace", "contrast"];
const THEMES = [...LIGHT, ...DARK];
const KEY = "tabletalk-theme";

/** Opens the page on a theme (or System, with no saved choice) and waits for every image. */
async function open(page: Page, theme: string | null): Promise<{ requests: string[]; private: boolean }> {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") requests.push(new globalThis.URL(r.url()).pathname);
  });
  await page.setViewportSize({ width: 1280, height: 2400 });
  await page.addInitScript(
    ([key, value]) => {
      if (value) localStorage.setItem(key!, value);
      else localStorage.removeItem(key!);
    },
    [KEY, theme],
  );
  await page.goto(URL);
  await page.waitForLoadState("networkidle");
  const priv = (await page.locator('meta[name="tabletalk-artwork"]').count()) > 0;
  return { requests, private: priv };
}

/** For each [data-crest] / [data-mark] holder: its visible images' classes and file names. */
const visible = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>("[data-crest], [data-mark]")].map((holder) => [
        holder.dataset["crest"] ?? `mark:${holder.dataset["mark"]}`,
        [...holder.querySelectorAll<HTMLElement>("img, svg")]
          .filter((el) => getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0)
          .map((el) => ({
            cls: el.getAttribute("class") ?? "",
            file: el instanceof HTMLImageElement ? el.src.replace(/^.*\//, "") : "inline svg",
            width: el.getBoundingClientRect().width,
          })),
      ]),
    ),
  );

/** "lazio-small-light.Bx3_k9aQ.webp" -> "lazio-small-light" */
const stem = (file: string) => file.replace(/\.[\w-]{8}\.\w+$/, "").replace(/\.\w+$/, "");

/** The file a crest or mark should show on a theme, in a private build. */
function expected(holder: string, theme: string): string | null {
  const dark = DARK.includes(theme);
  const m = /^(?:mark:)?([a-z0-9-]+?)-(\d+)$/.exec(holder);
  if (!m) return null;
  const [, slug, size] = m;
  if (holder.startsWith("mark:")) return slug === "ligue-1" ? `ligue-1${dark ? "-dark" : ""}` : null;
  const base = Number(size) <= 24 ? `${slug}-small` : slug!;
  if (slug === "juventus" || slug === "venezia") return dark ? `${base}-dark` : base;
  if (slug === "lazio") return dark ? base : `${base}-light`;
  return null;
}

test.describe("crests and marks on every theme", () => {
  for (const theme of THEMES) {
    test(`${theme}: exactly one file of each crest and mark shows, the right one, at its size`, async ({
      page,
    }) => {
      const { private: priv } = await open(page, theme);
      expect(await page.locator("html").getAttribute("data-theme")).toBe(theme);
      const shown = await visible(page);
      expect(Object.keys(shown).length).toBe(5 * 4 + 3 * 3);
      for (const [holder, images] of Object.entries(shown)) {
        expect(images, `${holder} on ${theme}`).toHaveLength(1);
        const size = Number(/(\d+)$/.exec(holder)?.[1]);
        expect(images[0]?.width, holder).toBe(size);
        const want = priv ? expected(holder, theme) : null;
        if (want) expect(stem(images[0]?.file ?? ""), `${holder} on ${theme}`).toBe(want);
        // A public build never shows supplied artwork.
        if (!priv) expect(images[0]?.file ?? "", holder).not.toMatch(/\.webp$/);
      }
    });
  }

  for (const [scheme, contrast, resolved] of [
    ["light", "no-preference", "matchday"],
    ["dark", "no-preference", "floodlights"],
    ["light", "more", "contrast"],
  ] as const) {
    test(`System on a ${scheme} device${contrast === "more" ? " asking for more contrast" : ""} shows the ${resolved} files`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme, contrast });
      const { private: priv } = await open(page, null);
      expect(await page.locator("html").getAttribute("data-theme")).toBe(resolved);
      const shown = await visible(page);
      for (const [holder, images] of Object.entries(shown)) {
        expect(images, holder).toHaveLength(1);
        const want = priv ? expected(holder, resolved) : null;
        if (want) expect(stem(images[0]?.file ?? ""), `${holder} on System (${resolved})`).toBe(want);
      }
    });
  }
});

test.describe("requests", () => {
  for (const theme of ["matchday", "floodlights"]) {
    test(`${theme}: only the visible file of each crest and mark is fetched, once`, async ({ page }) => {
      const { requests, private: priv } = await open(page, theme);
      const files = requests.filter((p) => p.startsWith("/_astro/")).map((p) => p.replace(/^.*\//, ""));
      // Every image request is same-origin and hashed.
      expect(requests.filter((p) => !p.startsWith("/_astro/"))).toEqual([]);
      expect(files.length, "each file once").toBe(new Set(files).size);
      const stems = new Set(files.map(stem));
      if (!priv) {
        expect(files.filter((f) => f.endsWith(".webp"))).toEqual([]);
        return;
      }
      const dark = theme === "floodlights";
      // Each pair: [the file for the light themes, the file for the dark themes].
      for (const [light, darkFile] of [
        ["lazio-light", "lazio"],
        ["lazio-small-light", "lazio-small"],
        ["juventus", "juventus-dark"],
        ["juventus-small", "juventus-small-dark"],
        ["venezia", "venezia-dark"],
        ["venezia-small", "venezia-small-dark"],
        ["ligue-1", "ligue-1-dark"],
      ] as const) {
        const [want, skip] = dark ? [darkFile, light] : [light, darkFile];
        expect(stems.has(want), `${want} fetched on ${theme}`).toBe(true);
        expect(stems.has(skip), `${skip} not fetched on ${theme}`).toBe(false);
      }
    });
  }
});

test.describe("layout", () => {
  test("switching theme changes no crest's size or place", async ({ page }) => {
    await open(page, "matchday");
    const boxes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-crest], [data-mark], [data-row]")].map((el) => {
          const r = el.getBoundingClientRect();
          return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
        }),
      );
    const before = await boxes();
    for (const theme of ["floodlights", "programme", "contrast"]) {
      await page.evaluate(
        (t) =>
          (window as unknown as { tabletalkTheme: { choose(t: string): void } }).tabletalkTheme.choose(t),
        theme,
      );
      await page.waitForFunction(
        (t) =>
          document.documentElement.dataset["theme"] === t &&
          !document.documentElement.hasAttribute("data-theme-fade"),
        theme,
      );
      expect(await boxes(), theme).toEqual(before);
    }
  });

  test("a club with no crest yet gets the fallback crest at every size, decorative", async ({ page }) => {
    const { private: priv } = await open(page, "matchday");
    for (const size of [20, 24, 48, 120]) {
      const svg = page.locator(`[data-crest="burnley-${size}"] svg`);
      await expect(svg).toHaveCount(1);
      await expect(svg).toHaveAttribute("aria-hidden", "true");
      // A private build: the grey shield. A public one: the grey badge, with
      // the club's initials and no club's colours.
      if (priv) expect(await svg.innerHTML()).toContain("c-fallback-burnley");
      else {
        expect(await svg.locator("rect").getAttribute("fill")).toBe("#e6e8ea");
        await expect(svg.locator("path")).toHaveCount(1);
      }
      expect((await svg.boundingBox())?.width).toBe(size);
    }
  });

  test("TeamName: crest and name centred on each other, 8 px apart; the crest keeps its size when the name wraps", async ({
    page,
  }) => {
    await open(page, "matchday");
    for (const list of ["[data-rows]", "[data-rows-narrow]"]) {
      const size = list === "[data-rows]" ? 20 : 24;
      const rows = await page.evaluate((sel) => {
        return [...document.querySelectorAll<HTMLElement>(`${sel} [data-row]`)].map((row) => {
          const crest = [...row.querySelectorAll<HTMLElement>(".crest")].find(
            (el) => getComputedStyle(el).display !== "none",
          )!;
          const name = row.querySelector<HTMLElement>(".crest-row-name")!;
          const c = crest.getBoundingClientRect();
          const n = name.getBoundingClientRect();
          return {
            row: row.dataset["row"],
            width: c.width,
            height: c.height,
            gap: Math.round(n.left - c.right),
            centre: Math.abs(c.top + c.height / 2 - (n.top + n.height / 2)),
            lines: Math.round(n.height / parseFloat(getComputedStyle(name).lineHeight)),
            text: name.textContent?.trim(),
          };
        });
      }, list);
      expect(rows).toHaveLength(5);
      for (const r of rows) {
        expect([r.width, r.height], `${r.row} crest`).toEqual([size, size]);
        expect(r.gap, `${r.row} gap`).toBe(8);
        expect(r.centre, `${r.row} centring`).toBeLessThanOrEqual(1);
        expect(r.text, r.row).toContain(r.row);
      }
      // The narrow column wraps the long names without shrinking their crests.
      if (list === "[data-rows-narrow]")
        expect(rows.find((r) => r.row === "Borussia Mönchengladbach")?.lines).toBeGreaterThan(1);
    }
  });

  test("every crest and mark image is decorative, sized and same-origin", async ({ page }) => {
    await open(page, "matchday");
    const images = await page.locator("img.crest, img.league-mark").evaluateAll((els) =>
      els.map((el) => ({
        alt: el.getAttribute("alt"),
        width: el.getAttribute("width"),
        height: el.getAttribute("height"),
        src: el.getAttribute("src"),
      })),
    );
    expect(images.length).toBeGreaterThan(20);
    for (const img of images) {
      expect(img.alt).toBe("");
      expect(img.width).toBe(img.height);
      expect(img.src).toMatch(/^\/_astro\//);
    }
  });
});
