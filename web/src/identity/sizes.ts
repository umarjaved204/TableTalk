// The one size rule for crests, shared by the site (assets.ts, ClubCrest)
// and the review gallery (scripts/crest-gallery.mjs): the small crest at
// SMALL_MAX px and below, the full crest above it.

/** Smallest club crest on a page (CSS px), decision V1 (1 Dec 2026): at 16 px
 *  thin crests (Celta, Tottenham) lose their shape and look-alikes meet.
 *  Rows and tables use 20, fixtures and the team picker 24, favourite panels
 *  48, team-page heroes 120. ClubCrest refuses anything smaller. */
export const CREST_MIN = 20;

/** Smallest league mark (CSS px): the footer's league links. */
export const MARK_MIN = 16;

/** At or below this size (CSS px) the small crest is used. */
export const SMALL_MAX = 24;

export type CrestVariant = "full" | "small";

export function variantFor(size: number): CrestVariant {
  return size <= SMALL_MAX ? "small" : "full";
}
