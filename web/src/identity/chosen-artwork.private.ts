// Every piece of artwork, for the owner's private build. publication.ts has
// no effect here: the private build always shows the approved look.
import type { ChosenArtwork } from "./chosen-artwork.ts";
import { fallbackDesign, renderCrest } from "./crest.ts";
import { SUPPLIED_URLS } from "./supplied-files.ts";

const URLS: Readonly<Record<string, string>> = {
  ...import.meta.glob<string>("./{crests,marks,licensed/marks}/*.{svg,png,webp}", {
    query: "?url",
    import: "default",
    eager: true,
  }),
  ...SUPPLIED_URLS,
};
const RAW = import.meta.glob<string>("./crests/*.svg", { query: "?raw", import: "default", eager: true });

export const CHOSEN: ChosenArtwork = {
  mode: "private",
  collection: "supplied",
  urls: URLS,
  raw: RAW,
  neutral: { all: false, clubs: [], competitions: [] },
  fallback: (slug, name, variant) => renderCrest(fallbackDesign(name, variant), `c-fallback-${slug}`),
};
