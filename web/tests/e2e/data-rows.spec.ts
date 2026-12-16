// Club crests in the shared data rows (data-rows): the league table's
// standings and chances rows and the heatmap rows (20 px crests), and each
// side of a match card (24 px). Every crest comes through TeamName, so it is
// the club's own, decorative (the name beside it is the accessible name),
// square with its size set:
//   - table and heatmap rows: the crest overlaps its line by its extra
//     height, and the column is wider by crest + gap (28 px), so it changes
//     neither a row's height nor where a name wraps;
//   - match cards: before its own club's name at every width. A fixture too
//     long for one line wraps between the two sides, never inside one.
// Runs in either build mode: the crest file is the supplied artwork in a
// private build and TableTalk's own drawing in a public one; both are named
// after the club.
import type { Page } from "@playwright/test";
import { expect, test } from "./test.ts";

const LEAGUE = "/premier-league/";
const MATCHES = "/premier-league/matches/";

/** Every visible crest under `scope`, with the club it should belong to. */
async function crests(page: Page, rows: string, size: number) {
  return page.locator(rows).evaluateAll(
    (els, size) =>
      els
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => {
          const slug = el.closest("[data-team]")?.getAttribute("data-team") ?? "";
          const imgs = [...el.querySelectorAll<HTMLImageElement>("img.crest")].filter((i) =>
            i.checkVisibility(),
          );
          const img = imgs[0];
          const file = img ? new URL(img.src).pathname.split("/").pop()! : "";
          return {
            slug,
            count: imgs.length,
            ok:
              !!img &&
              file.startsWith(`${slug}`) &&
              img.getAttribute("width") === String(size) &&
              img.getAttribute("height") === String(size) &&
              img.getAttribute("alt") === "" &&
              !!img.closest(".crest-row")?.querySelector(".crest-row-name")?.textContent?.trim(),
            file,
          };
        }),
    size,
  );
}

/** Row heights and name line counts, as laid out now. */
async function layout(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => {
        const name = el.querySelector(".fav-name") ?? el;
        return {
          h: Math.round(el.getBoundingClientRect().height * 10) / 10,
          lines: new Set([...name.getClientRects()].map((r) => Math.round(r.top))).size,
        };
      }),
  );
}

/** Replaces every crest with an empty box of the same width (and no height),
 *  so the name has exactly the same room: what's left is the crest's effect
 *  on height and wrapping. */
async function withoutCrests(page: Page) {
  await page.evaluate(() => {
    for (const img of document.querySelectorAll<HTMLImageElement>("img.crest")) {
      const box = document.createElement("span");
      box.style.cssText = `display:inline-block;flex:none;width:${img.width}px;height:0`;
      img.replaceWith(box);
    }
  });
}

test.describe("crests in the shared rows", () => {
  // Injecting the measuring boxes needs inline styles, which the CSP forbids.
  test.use({ bypassCSP: true, javaScriptEnabled: false });

  test("league table and heatmap: each row has its own club's 20 px crest beside the name", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(LEAGUE);
    for (const rows of ["[data-league-table] tbody th.team", ".heatmap tbody th.team"]) {
      const found = await crests(page, rows, 20);
      expect(found.length, rows).toBeGreaterThanOrEqual(18);
      expect(
        found.filter((c) => !c.ok || c.count !== 1),
        rows,
      ).toEqual([]);
    }
  });

  test("match cards: both sides have their own club's 24 px crest", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(MATCHES);
    const cards = await page.locator("article.match").evaluateAll((els) =>
      els
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => ({
          teams: (el.getAttribute("data-teams") ?? "").split(" "),
          crests: [...el.querySelectorAll<HTMLImageElement>("img.crest")].map((img) => ({
            file: new URL(img.src).pathname.split("/").pop()!,
            size: [img.getAttribute("width"), img.getAttribute("height")],
            alt: img.getAttribute("alt"),
            named: !!img.closest(".crest-row")?.querySelector(".crest-row-name")?.textContent?.trim(),
          })),
        })),
    );
    expect(cards.length).toBeGreaterThanOrEqual(10);
    for (const { teams, crests } of cards) {
      expect(crests.length, teams.join(" v ")).toBe(2);
      crests.forEach((crest, side) => {
        expect(crest.file.startsWith(teams[side]!), `${crest.file} for ${teams[side]}`).toBe(true);
        expect(crest).toMatchObject({ size: ["24", "24"], alt: "", named: true });
      });
    }
  });

  for (const width of [360, 390, 768, 1280]) {
    test(`at ${width}px a crest changes no row's height and no name's wrapping`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const [path, selector] of [
        [LEAGUE, "[data-league-table] tbody tr"],
        [LEAGUE, ".heatmap tbody tr"],
      ] as const) {
        await page.goto(path);
        const withCrest = await layout(page, selector);
        await withoutCrests(page);
        const without = await layout(page, selector);
        expect(withCrest.length, selector).toBeGreaterThan(0);
        expect(withCrest, `${path} ${selector}`).toEqual(without);
      }
    });

    test(`at ${width}px each match-card crest is before its own name, and no name breaks`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(MATCHES);
      const sides = await page.locator("article.match .fixture .crest-row").evaluateAll((rows) =>
        rows
          .filter((row) => row.getClientRects().length > 0)
          .map((row) => {
            const img = row.querySelector("img.crest")!.getBoundingClientRect();
            const el = row.querySelector(".crest-row-name")!;
            const name = el.getBoundingClientRect();
            const card = row.closest("article")!.getBoundingClientRect();
            const text = document.createRange();
            text.selectNodeContents(el.querySelector(".fav-name") ?? el);
            return {
              club: el.textContent!.trim(),
              before: img.right <= name.left,
              level: Math.abs((img.top + img.bottom) / 2 - (name.top + name.bottom) / 2) <= 2,
              // The name's visible text: its line boxes, less the 1 px hidden label.
              lines: new Set(
                [...text.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top)),
              ).size,
              inside: img.left >= card.left && name.right <= card.right,
            };
          }),
      );
      expect(sides.length).toBeGreaterThan(0);
      expect(sides.filter((s) => !s.before || !s.level || s.lines !== 1 || !s.inside)).toEqual([]);
    });
  }
});

test("the favourite's row keeps its star, its label and its tint with a crest", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "tabletalk-favourite",
      JSON.stringify({ v: 1, team: "arsenal", name: "Arsenal", league: "premier_league" }),
    ),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(LEAGUE);
  const row = page.getByRole("rowheader", { name: "Arsenal (your team)" }).first();
  await expect(row).toBeVisible();
  await expect(row.locator("img.crest")).toHaveCount(1);
  const tinted = await row.evaluate((th) => getComputedStyle(th).backgroundColor);
  const plain = await page
    .locator('[data-league-table] tbody tr:not([data-team="arsenal"]) th.team')
    .first()
    .evaluate((th) => getComputedStyle(th).backgroundColor);
  expect(tinted).not.toBe(plain);
});

test("the home Your team panel: the club's 48 px full crest, 24 px crests for both next-match clubs, and no other full crest fetched", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(new URL(r.url()).pathname.split("/").pop()!));
  await page.addInitScript(() =>
    localStorage.setItem(
      "tabletalk-favourite",
      JSON.stringify({ v: 1, team: "arsenal", name: "Arsenal", league: "premier_league" }),
    ),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  // Artwork has a full and a small file of each crest. A neutral badge, which a
  // public build shows while no artwork is authorised, is one file at every
  // size. The same checks on artwork: artwork.spec.ts, and this test in a
  // private build.
  const artwork = (await page.locator('meta[name="tabletalk-artwork"]').count()) > 0;
  const panel = page.locator(".your-team");
  const shown = () =>
    panel.locator("img.crest").evaluateAll((imgs) =>
      imgs
        .filter((i) => (i as HTMLImageElement).checkVisibility())
        .map((i) => ({
          file: new URL((i as HTMLImageElement).src).pathname.split("/").pop()!,
          size: i.getAttribute("width"),
          inFixture: !!i.closest(".fixture"),
          loaded: (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0,
        })),
    );
  const before = await shown();
  const own = before.filter((c) => !c.inFixture);
  if (artwork) {
    expect(own).toHaveLength(1);
    expect(own[0]!.file).toMatch(/^arsenal\./); // the full crest, not arsenal-small
    expect(own[0]!.size).toBe("48");
  } else {
    // A neutral badge isn't shown beside the name (the design has the star
    // alone), and leaves no gap: the star starts where the tab above does.
    expect(own).toHaveLength(0);
    const left = (sel: string) => panel.locator(sel).evaluate((el) => el.getBoundingClientRect().left);
    expect(await left("h2 .star-icon")).toBeCloseTo(await left(".tab"), 0);
  }
  const fixture = before.filter((c) => c.inFixture);
  if (await panel.locator(".fixture").count()) {
    expect(fixture).toHaveLength(2);
    for (const c of fixture) {
      expect(c.size).toBe("24");
      if (artwork) expect(c.file).toMatch(/-small\./);
      else expect(c.file).toMatch(/^[a-z0-9-]+\.[\w-]{8}\.svg$/);
    }
  }
  // They are lazy images, copied in before the first paint: each loads.
  await expect.poll(async () => (await shown()).every((c) => c.loaded), { timeout: 5000 }).toBe(true);
  // Only the favourite's full crest is fetched, not one per club (the
  // templates are inert until copied).
  const slugs = await page
    .locator('template[data-for^="crest:"]')
    .evaluateAll((ts) => ts.map((t) => t.getAttribute("data-for")!.slice("crest:".length)));
  expect(slugs.length).toBeGreaterThan(40);
  const fullCrests = requested.filter((f) => slugs.some((s) => f.startsWith(`${s}.`)));
  const fetched = fullCrests.map((f) => f.split(".")[0]);
  if (artwork) expect(fetched).toEqual(["arsenal"]);
  else {
    // Badges: each once, and only for clubs the page shows.
    const visible = await page
      .locator("img.crest")
      .evaluateAll((imgs) =>
        imgs
          .filter((i) => i.checkVisibility())
          .map((i) => new URL((i as HTMLImageElement).src).pathname.split("/").pop()!.split(".")[0]),
      );
    expect(new Set(fetched).size).toBe(fetched.length);
    expect(fetched.filter((slug) => !visible.includes(slug))).toEqual([]);
  }
  // Another team: its crest replaces Arsenal's.
  await page.evaluate(() =>
    (window as unknown as { tabletalkFavourite: { choose(s: string): boolean } }).tabletalkFavourite.choose(
      "chelsea",
    ),
  );
  const after = (await shown()).filter((c) => !c.inFixture);
  expect(after.map((c) => c.file.split(".")[0])).toEqual(artwork ? ["chelsea"] : []);
  await expect(panel.locator("h2")).toContainText("Chelsea");
});
