// The site's four decorative scene images (src/art/scenes/), cut from the
// owner's page designs and shown in every build. Not crests or marks: this
// module gives no access to those (identity-architecture test). The build
// refuses any file whose fingerprint isn't in src/art/scenes/authorised.json.
// With an image's file removed, SceneArt.astro draws TableTalk's own artwork.
const FILES = import.meta.glob<string>("../art/scenes/*.webp", {
  query: "?url",
  import: "default",
  eager: true,
});

export type SceneArtName = "home-stadium" | "home-goal-net" | "league-stadium" | "team-stadium";

/** The image's URL, or undefined if its file isn't there. */
export function sceneArt(name: SceneArtName): string | undefined {
  return FILES[`../art/scenes/${name}.webp`];
}
