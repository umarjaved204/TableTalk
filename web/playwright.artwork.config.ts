import { defineConfig, devices } from "@playwright/test";
import { E2E_DATA_DIR } from "./tests/e2e/site.ts";
import { ARTWORK_OUT_DIR, ARTWORK_PORT } from "./tests/fixtures/artwork-site.ts";

// Switching artwork off, on every kind of page: a public build of the browser
// tests' data in which made-up artwork is "authorised" for all but a few
// clubs and one competition (tests/fixtures/artwork-site.ts). A separate
// config, because it needs its own build. Run: npm run test:artwork
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /artwork\.spec\.ts/,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${ARTWORK_PORT}`,
    timezoneId: "Europe/London",
    locale: "en-GB",
    trace: "retain-on-failure",
  },
  retries: 0,
  projects: [{ name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node tests/fixtures/make-e2e-data.ts && npx astro build --config tests/artwork.astro.config.mjs && node tests/e2e/serve.mjs ${ARTWORK_OUT_DIR} ${ARTWORK_PORT}`,
    url: `http://127.0.0.1:${ARTWORK_PORT}/premier-league/`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      ASTRO_TELEMETRY_DISABLED: "1",
      TABLETALK_ART: "public",
      TABLETALK_DATA_DIR: E2E_DATA_DIR,
      TABLETALK_OUT_DIR: ARTWORK_OUT_DIR,
    },
  },
});
