// @ts-check
// The site with made-up artwork "authorised" and some switched off, for
// tests/e2e/artwork.spec.ts only. Never deployed: the artwork isn't in
// authorised-artwork.json, so scripts/check-build.mjs refuses this build.
import { defineConfig } from "astro/config";
import { siteConfig } from "../astro.config.mjs";
import { artworkSite } from "./fixtures/artwork-site.ts";

export default defineConfig(siteConfig(artworkSite()));
