// The owner's scene artwork (supplied/art, private builds only): the home
// page's two photographs and the league page's one, cut from the owner's
// page designs. Not crests
// or marks: this module gives no access to those (identity-architecture test).
// A public build has none (supplied-files.ts is empty there), and
// SceneArt.astro draws TableTalk's own artwork instead.
import { SUPPLIED_URLS } from "./supplied-files.ts";

export type SceneArtName = "home-stadium" | "home-goal-net" | "league-stadium" | "team-stadium";

/** The photograph's URL in a private build, or undefined. */
export function suppliedArt(name: SceneArtName): string | undefined {
  return SUPPLIED_URLS[`./supplied/art/${name}.webp`];
}
