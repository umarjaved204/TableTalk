// The neutral badges' addresses, and their SVG for writing into a page.
// A private build shows no badges, so art-mode.ts gives it an empty version.

/** "./badges/arsenal.svg" -> its address. */
export const BADGES: Readonly<Record<string, string>> = import.meta.glob<string>("./badges/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
});
/** "./badges/arsenal.svg" -> its SVG. */
export const BADGES_RAW: Readonly<Record<string, string>> = import.meta.glob<string>("./badges/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});
