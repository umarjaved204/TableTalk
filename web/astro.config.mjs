// @ts-check
import { defineConfig } from "astro/config";
import { artMode, refuseUnsafeDeploy } from "./src/identity/art-mode.ts";
import { privateArtPlugin } from "./src/identity/art-plugin.ts";
import { FILL_SCRIPT, cspHash, earlyScript } from "./src/scripts/theme-script.ts";

// Which artwork this build may contain (src/identity/art-mode.ts, decision
// T2): public unless TABLETALK_ART=private; any other value stops the build
// here. A private build includes the owner's uncleared artwork and must
// never be deployed: every page is marked, and the deploy job refuses it.
const art = artMode();
// A build with a public address can't be private or a test build.
refuseUnsafeDeploy();
if (art === "private") {
  console.warn("[tabletalk] PRIVATE build: includes the owner's uncleared artwork. Never deploy it.");
}

// The site's public address: ONE setting, the SITE_URL environment variable
// (SITE_URL=https://tabletalk.fyi, set by .github/workflows/site.yml).
// It is used only for each page's canonical link and og:url. Without it those
// two tags are left out, never pointed at a local address, and
// scripts/check-build.mjs fails any build whose HTML mentions localhost.
const site = process.env["SITE_URL"] || undefined;
if (site !== undefined && !/^https:\/\/[^/]+/.test(site)) {
  throw new Error(`SITE_URL must be an https:// address, got "${site}"`);
}

// The inline early script that runs before the page paints (theme and
// favourite team, see Base.astro). It contains this build's team list, so it
// is built from the data, here and in Base.astro, with the same function.
const themeScript = earlyScript();

// The browser tests' own pages (tests/pages/), added only for their build, so
// a real build never reads them or the test data they use.
const testPages = {
  name: "tabletalk-test-pages",
  hooks: {
    /** @param {{ injectRoute: (route: { pattern: string, entrypoint: string }) => void }} setup */
    "astro:config:setup": ({ injectRoute }) => {
      for (const pattern of ["/identity-check/[part]", "/identity-check/track-record/[state]"])
        injectRoute({ pattern, entrypoint: `./tests/pages${pattern}.astro` });
    },
  },
};

/** The site's configuration. `sources`: made-up artwork, only for the browser
 *  tests of artwork switching (tests/artwork.astro.config.mjs); there is no
 *  setting for it, and the build check refuses a site that has any.
 *  @param {import("./src/identity/art-plugin.ts").ArtworkSources} [sources]
 *  @returns {import("astro").AstroUserConfig} */
export const siteConfig = (sources) => ({
  integrations: process.env["TABLETALK_IDENTITY_CHECK"] === "1" ? [testPages] : [],
  // Only set when SITE_URL is (Astro's `site` can't be undefined).
  ...(site ? { site } : {}),
  output: "static",
  // The browser tests build a separate test site into dist-e2e/ (see playwright.config.ts).
  outDir: process.env.TABLETALK_OUT_DIR ?? "dist",
  trailingSlash: "always",
  build: { format: "directory" },
  // Pages are plain HTML: no prefetching or client router, so no extra scripts.
  prefetch: false,
  // No code blocks on the site; Shiki's inline styles would break the CSP.
  markdown: { syntaxHighlight: false },
  vite: {
    // Keeps supplied artwork out of a public build's module graph, and fails
    // the build if anything reaches it (art-mode.ts).
    plugins: [privateArtPlugin(art, sources)],
    build: {
      // Crests and league marks (src/identity/) are always separate files,
      // never data: addresses written into the page: a league page shows
      // about 20 crests, and as files each is downloaded once and cached
      // (decision D5). Everything else keeps Vite's default.
      assetsInlineLimit: (/** @type {string} */ file) =>
        /[\\/]src[\\/]identity[\\/]/.test(file) ? false : undefined,
    },
  },
  security: {
    // Content Security Policy as a <meta> tag, because the script hashes
    // change with every build; the host's fixed headers (public/_headers)
    // only add frame-ancestors. Astro adds a hash for every
    // script and style it bundles; the two inline scripts' hashes are added
    // here (the early script, and the fixed one-line FILL_SCRIPT). Nothing else can run, and inline style="" attributes are not
    // allowed anywhere in the site.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
        // Trusted Types: the browser refuses strings in script-running DOM
        // sinks (innerHTML, eval, script.src). The site's scripts use none of
        // them, so this only closes the door for the future. The browser
        // tests fail on any CSP violation in the console.
        "require-trusted-types-for 'script'",
      ],
      scriptDirective: { hashes: [cspHash(themeScript), cspHash(FILL_SCRIPT)] },
    },
  },
});

export default defineConfig(siteConfig());
