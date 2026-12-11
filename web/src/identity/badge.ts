// Neutral badges: the fallback when a club's or competition's artwork can't
// be shown. Not the site's intended look; the approved artwork is.
//
// A club is a rounded square in its band colour with its three-letter code; a
// competition is a circle with its short code. Letters only: no shield, symbol
// or pattern, so a badge can't be taken for anyone's emblem. The thin edge
// keeps a dark badge visible on a dark card. On a club's own band the same
// badge is reversed (the "-on" file), or it would vanish into its own colour.
//
// One drawing serves every size from 20 to 120 px. scripts/make-crests.mjs
// writes the files to src/identity/badges/.
import { clubBadge, competitionBadge, type Colours } from "./badge-shape.ts";
import { CLUBS } from "./clubs/index.ts";
import { LEAGUE_IDENTITIES } from "./leagues.ts";

const reversed = (c: Colours): Colours => ({ bg: c.ink, ink: c.bg, accent: c.accent });

/** Every badge file: path (relative to web/) -> contents. */
export function badgeFiles(): Map<string, string> {
  const files = new Map<string, string>();
  const add = (slug: string, draw: (c: Colours) => string, colours: Colours) => {
    files.set(`src/identity/badges/${slug}.svg`, `${draw(colours)}\n`);
    files.set(`src/identity/badges/${slug}-on.svg`, `${draw(reversed(colours))}\n`);
  };
  for (const club of CLUBS) add(club.slug, (c) => clubBadge(club.short, c), club.band);
  for (const league of LEAGUE_IDENTITIES)
    add(league.slug, (c) => competitionBadge(league.code, c), league.band);
  return files;
}
