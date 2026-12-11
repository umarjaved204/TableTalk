// The artwork this build may use. This version, with none, is what a public
// build gets while nothing is authorised, and what any build gets if the
// build plugin is missing: neutral badges, never artwork by accident.
//
// privateArtPlugin (art-mode.ts) replaces it:
//   public   the files artwork-policy.ts permits, if there are any;
//   private  chosen-artwork.private.ts: all of it;
//   preview  chosen-artwork.preview.ts: all of it, less what publication.ts
//            switches off.
import type { ArtMode } from "./art-mode.ts";
import type { Collection } from "./artwork-policy.ts";
import type { CrestVariant } from "./sizes.ts";

export interface ChosenArtwork {
  mode: ArtMode;
  collection: Collection;
  /** "./supplied/crests/lazio.webp" -> its address. A club or competition with no file here gets a badge. */
  urls: Readonly<Record<string, string>>;
  /** TableTalk's crests as SVG, for writing into a page (private builds). */
  raw: Readonly<Record<string, string>>;
  /** Switched off in publication.ts (preview builds; a public build has no files for them). */
  neutral: { all: boolean; clubs: readonly string[]; competitions: readonly string[] };
  /** The private build's picture for a club with no crest yet (its grey
   *  shield). Other builds use the grey badge, and don't load the crest code. */
  fallback?: (slug: string, name: string, variant: CrestVariant) => string;
}

export const CHOSEN: ChosenArtwork = {
  mode: "public",
  collection: "supplied",
  urls: {},
  raw: {},
  neutral: { all: false, clubs: [], competitions: [] },
};
