// Artwork suitability on the team pages' club bands: is each club's 120 px
// crest and the league's 24 px mark distinct from the band actually behind
// it? A diagnostic, separate from the artwork audit's checks of which file
// loads at which size (and not a WCAG certification): for every club's band,
// in Matchday, Floodlights, High Contrast and System (light and dark device),
// the artwork is photographed shown and hidden; the pixels that change are
// the artwork's own, and the 90th percentile of their contrast against the
// band behind them is compared with WCAG's 3:1 guide for meaningful graphics.
//
//   node scripts/artwork-suitability.mjs <build folder> [report.json]
//
// Use a private build (TABLETALK_ART=private) to check the supplied artwork;
// a public build checks TableTalk's own. Prints every result below 3:1 and a
// summary per league; always exits 0 (a diagnostic, not a gate). Takes about
// 15 minutes for 96 clubs in five setups.
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { serve } from "../tests/e2e/serve.mjs";

const [folder, report] = process.argv.slice(2);
if (!folder || !existsSync(join(folder, "index.html"))) {
  console.error("usage: node scripts/artwork-suitability.mjs <build folder> [report.json]");
  process.exit(2);
}
const PORT = 4341;
const LEAGUES = ["premier-league", "bundesliga", "la-liga", "serie-a", "ligue-1"];
const SETUPS = [
  ["matchday", "matchday", "light"],
  ["floodlights", "floodlights", "dark"],
  ["contrast", "contrast", "dark"],
  ["system, light device", null, "light"],
  ["system, dark device", null, "dark"],
];
const GUIDE = 3;

const pages = LEAGUES.flatMap((league) =>
  readdirSync(join(folder, league))
    .filter((team) => team !== "matches" && existsSync(join(folder, league, team, "index.html")))
    .map((team) => `/${league}/${team}/`),
);
await serve(folder, PORT, {});
console.log(`[suitability] measuring ${folder}: ${pages.length} club pages, ${SETUPS.length} setups`);
const browser = await chromium.launch();

// A blank page that turns a pair of screenshots into the 90th-percentile
// contrast of the pixels that differ (the artwork's own) against the band.
const lab = await browser.newPage();
const contrastOf = (shown, hidden) =>
  lab.evaluate(
    async ([a, b]) => {
      const pixels = async (base64) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d");
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [on, off] = [await pixels(a), await pixels(b)];
      const channel = (c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      const lum = (d, i) => 0.2126 * channel(d[i]) + 0.7152 * channel(d[i + 1]) + 0.0722 * channel(d[i + 2]);
      const ratios = [];
      for (let i = 0; i < on.length; i += 4) {
        const change =
          Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]);
        if (change <= 24) continue;
        const [x, y] = [lum(on, i), lum(off, i)];
        ratios.push((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05));
      }
      ratios.sort((p, q) => p - q);
      return { pixels: ratios.length, p90: ratios.length ? ratios[Math.floor(ratios.length * 0.9)] : 0 };
    },
    [shown.toString("base64"), hidden.toString("base64")],
  );

const rows = [];
try {
  for (const [setup, theme, scheme] of SETUPS) {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 700 },
      colorScheme: scheme,
      deviceScaleFactor: 2,
    });
    await context.addInitScript((t) => {
      if (t) localStorage.setItem("tabletalk-theme", t);
    }, theme);
    const page = await context.newPage();
    for (const path of pages) {
      await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "load" });
      await page.evaluate(async () => {
        await document.fonts.ready;
        const shown = [...document.querySelectorAll(".team-band img")].filter((i) => i.checkVisibility());
        await Promise.allSettled(shown.map((i) => i.decode()));
      });
      for (const [what, selector] of [
        ["league mark", ".team-band .league .league-mark"],
        ["crest", ".team-band .hero-crest"],
      ]) {
        const element = await page.locator(selector).filter({ visible: true }).first().elementHandle();
        if (!element) {
          rows.push({ setup, page: path, what, file: "(none shown)", pixels: 0, p90: 0, ok: false });
          continue;
        }
        const box = await element.boundingBox();
        const file = await element.evaluate((e) =>
          e instanceof HTMLImageElement ? (e.currentSrc || e.src).split("/").pop() : "inline svg",
        );
        const shown = await page.screenshot({ clip: box });
        await element.evaluate((e) => (e.style.visibility = "hidden"));
        const hidden = await page.screenshot({ clip: box });
        await element.evaluate((e) => (e.style.visibility = ""));
        const { pixels, p90 } = await contrastOf(shown, hidden);
        rows.push({
          setup,
          page: path,
          what,
          file,
          pixels,
          p90: Math.round(p90 * 100) / 100,
          ok: p90 >= GUIDE,
        });
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

const marks = rows.filter((r) => r.what === "league mark");
const crests = rows.filter((r) => r.what === "crest");
console.log(
  `[suitability] ${rows.length} measurements: crests ${crests.length}, ${crests.filter((r) => !r.ok).length} below ${GUIDE}:1; league marks ${marks.length}, ${marks.filter((r) => !r.ok).length} below ${GUIDE}:1`,
);
for (const league of LEAGUES) {
  const values = marks.filter((r) => r.page.startsWith(`/${league}/`)).map((r) => r.p90);
  if (values.length)
    console.log(`  ${league}: league mark ${Math.min(...values)}:1 to ${Math.max(...values)}:1`);
}
for (const r of rows.filter((r) => !r.ok))
  console.log(`  below ${GUIDE}:1  ${r.page} ${r.setup} ${r.what} ${r.file} ${r.p90}:1`);
if (report) writeFileSync(report, JSON.stringify({ guide: GUIDE, rows }, null, 1));
