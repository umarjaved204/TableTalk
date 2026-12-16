# Supplied league artwork

Custom competition-inspired artwork, supplied by the site's owner: not
official, not licensed. What each file is, what was changed and how closely
it resembles the competition's own logo are in `../../supplied.ts`, and a
unit test keeps that list and these files in step.

Prepared on 28 Nov 2026: cropped to the mark, squared, 192 px WebP at
quality 80, within the supplied raster budget (`SUPPLIED_RASTER_BUDGET`).

**Private until cleared.** The image files here are ignored by git and never
committed: this repository is public, and this artwork has no legal basis for
publication yet. They are kept in a private repository (docs/runbook.md,
"Where the supplied artwork is kept"). A private build on the owner's machine
uses them (`TABLETALK_ART=private`; see `src/identity/art-mode.ts`). A public
build may contain a file only if it is authorised for publication, and shows
a neutral badge otherwise.
