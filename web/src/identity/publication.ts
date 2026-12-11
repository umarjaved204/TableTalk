// What the live site should show: the owner's choice, in one place.
//
// This file can only choose artwork or take it away. It cannot permit any:
// a public build shows a club's or competition's artwork only when its exact
// files are also listed in authorised-artwork.json, and shows a neutral
// badge otherwise. (artwork-policy.ts has the rules, in order.)
//
// To switch off one club:         neutralClubs: ["arsenal"]
// To switch off one competition:  neutralCompetitions: ["premier-league"]
// To switch off everything:       allNeutral: true
//
// See the result first with TABLETALK_ART=preview. Nothing changes on the
// live site until a build with the change is deployed. Steps, restoring and
// rolling back: docs/runbook.md, "Switching artwork off and on".
import type { Publication } from "./artwork-policy.ts";

export const PUBLICATION: Publication = {
  /** The artwork the site is meant to have: the owner's approved crests and marks. */
  collection: "supplied",
  /** Neutral badges for every club and competition, whatever else is set. */
  allNeutral: false,
  /** Clubs that show a neutral badge: the site's team slugs. */
  neutralClubs: [],
  /** Competitions that show a neutral badge: the site's league slugs. */
  neutralCompetitions: [],
};
