// Team pages (/<league>/<team-slug>/): which pages exist, and what each shows.
//
// A team page exists for every team in a league's table. When a league has no
// numbers in this build (unavailable, or in a newer format), its team pages
// still exist, so bookmarks, home-screen links and links from other pages
// keep working: the team list then comes from the newest readable history run,
// and the page says the numbers are unavailable. A league with neither (only
// possible on a brand-new site) has no team pages.
//
// All the team pages of a league use the same files, so each league's data,
// its history and the track record are read once per build (cached below),
// not once per page.
import { CHAMPIONS_LEAGUE, championsLeague } from "./champions-league.ts";
import { loadLeague, markedZoneAt } from "./league.ts";
import { LEAGUES, type LeagueInfo, type ZoneMarker } from "./leagues.ts";
import { loadRecords, recentViews, upcomingViews, type RecordsResult } from "./matches.ts";
import type { LeagueData, MatchView, ReadyLeague, TeamRow } from "./models.ts";
import { chartPoints, loadLeagueHistory, MIN_RESULT_DATES, type RunPoint } from "./race.ts";
import { checkSlug, teamSlug, type TeamInfo } from "./teams.ts";
import { cardZones, zoneName } from "./your-team.ts";
import { formatOrdinal, formatPoints } from "../format/number.ts";
import { formatChance } from "../format/probability.ts";

const leagueCache = new Map<string, LeagueData>();
const historyCache = new Map<string, RunPoint[]>();
let recordsCache: RecordsResult | null = null;

export function cachedLeague(league: LeagueInfo): LeagueData {
  let data = leagueCache.get(league.id);
  if (!data) {
    data = loadLeague(league);
    leagueCache.set(league.id, data);
  }
  return data;
}

export function cachedHistory(leagueId: string): RunPoint[] {
  let points = historyCache.get(leagueId);
  if (!points) {
    points = loadLeagueHistory(leagueId).points;
    historyCache.set(leagueId, points);
  }
  return points;
}

export function cachedRecords(): RecordsResult {
  recordsCache ??= loadRecords();
  return recordsCache;
}

export interface TeamPageEntry {
  slug: string;
  name: string;
  league: LeagueInfo;
}

/** The team names for one league's pages: today's table when the league has
 *  numbers, otherwise the newest readable history run. */
export function rosterFor(data: LeagueData, history: readonly RunPoint[]): string[] {
  if (data.state === "ready") return data.rows.map((r) => r.team);
  const newest = history.at(-1);
  return newest ? [...newest.teams.keys()] : [];
}

/** Every team page. Fails the build on a slug that can't be used, as the
 *  favourites' team list does (slugs are unique site-wide). */
export function buildTeamPages(
  leagues: readonly { league: LeagueInfo; data: LeagueData; history: readonly RunPoint[] }[],
): TeamPageEntry[] {
  const bySlug = new Map<string, TeamInfo>();
  const pages: TeamPageEntry[] = [];
  for (const { league, data, history } of leagues) {
    for (const name of rosterFor(data, history)) {
      const slug = teamSlug(name);
      checkSlug(slug, `${league.id}: team "${name}"`, bySlug.get(slug));
      bySlug.set(slug, { slug, name, leagueId: league.id, leagueSlug: league.slug, leagueName: league.name });
      pages.push({ slug, name, league });
    }
  }
  return pages;
}

// ---------------------------------------------------------------------------
// Stub pages: last season's teams that aren't covered this season.
//
// A visitor may have bookmarked a relegated team's page, added it to the home
// screen, or followed an old link. Instead of a 404, the address keeps a
// short page that says the team isn't covered this season, with links back
// into the site. Stubs are noindex and left out of the sitemap.
//
// Until contract request R15 publishes the list, it is worked out from the
// history folders: per league, the teams in the last run of the newest season
// before the current one, minus every team that has a real page this season.
// ---------------------------------------------------------------------------

export interface StubEntry extends TeamPageEntry {
  /** The season the team was last covered in (as the data writes it, "2026-27"). */
  lastSeason: string;
}

export function buildStubs(
  leagues: readonly { league: LeagueInfo; data: LeagueData; history: readonly RunPoint[] }[],
  pages: readonly TeamPageEntry[],
): StubEntry[] {
  const covered = new Set(pages.map((p) => p.slug));
  const bySlug = new Map<string, TeamInfo>();
  const stubs: StubEntry[] = [];
  for (const { league, data, history } of leagues) {
    const current = data.state === "ready" ? data.season : history.at(-1)?.season;
    if (current === undefined) continue;
    // History is oldest first, and season names sort in time order ("2026-27").
    const last = history.filter((p) => p.season < current).at(-1);
    if (!last) continue;
    for (const name of [...last.teams.keys()].sort((a, b) => a.localeCompare(b, "en-GB"))) {
      const slug = teamSlug(name);
      if (covered.has(slug)) continue; // still covered (in this or another league)
      checkSlug(slug, `${league.id}: last season's team "${name}"`, bySlug.get(slug));
      bySlug.set(slug, { slug, name, leagueId: league.id, leagueSlug: league.slug, leagueName: league.name });
      stubs.push({ slug, name, league, lastSeason: last.season });
    }
  }
  return stubs;
}

let pagesCache: TeamPageEntry[] | null = null;
let stubsCache: StubEntry[] | null = null;
let hrefCache: Map<string, string> | null = null;

const allLeagues = () =>
  LEAGUES.map((league) => ({ league, data: cachedLeague(league), history: cachedHistory(league.id) }));

/** Every team page in this build (worked out once). */
export function teamPages(): TeamPageEntry[] {
  pagesCache ??= buildTeamPages(allLeagues());
  return pagesCache;
}

/** Every stub page in this build (worked out once). */
export function stubPages(): StubEntry[] {
  stubsCache ??= buildStubs(allLeagues(), teamPages());
  return stubsCache;
}

/** The address of a team's page, by name, from a list of pages. */
export function teamHrefs(pages: readonly TeamPageEntry[]): Map<string, string> {
  return new Map(pages.map((p) => [p.name, `/${p.league.slug}/${p.slug}/`]));
}

/** Where a team name links to: its page (or its stub, for last season's
 *  team), or undefined if it has neither (a name is only a link when the
 *  page exists). */
export function teamHref(name: string): string | undefined {
  hrefCache ??= teamHrefs([...stubPages(), ...teamPages()]);
  return hrefCache.get(name);
}

/** The sitemap's pages: every real page, never a stub or the 404 page. */
export function sitemapPaths(pages: readonly TeamPageEntry[] = teamPages()): string[] {
  return [
    "/",
    ...LEAGUES.flatMap((league) => [`/${league.slug}/`, `/${league.slug}/matches/`]),
    ...(championsLeague() ? [`/${CHAMPIONS_LEAGUE.slug}/`] : []),
    ...pages.map((p) => `/${p.league.slug}/${p.slug}/`),
    "/track-record/",
    "/methodology/",
    "/about/",
  ];
}

// ---------------------------------------------------------------------------
// What one team page shows.
// ---------------------------------------------------------------------------

/** How many upcoming matches and recent results a team page lists (the
 *  owner's team page design: three and five). The league's matches page has
 *  the rest. */
export const TEAM_UPCOMING = 3;
export const TEAM_RECENT = 5;

/** A recent match's result against the prediction locked before kick-off:
 *  did the likeliest of home win, draw and away win happen? Only a played
 *  match (a prediction locked before kick-off and a final score) can be
 *  judged; a voided, not counted or missed match is "unavailable", and so is
 *  an exact tie for the likeliest outcome (there is no single one). This is
 *  shown beside the result only: the track record's scoring (log loss and
 *  Brier score over all three probabilities) is separate and unchanged. */
export type PredictionCheck = "correct" | "incorrect" | "unavailable";

export function predictionCheck(match: MatchView): PredictionCheck {
  if (match.status.kind !== "played" || !match.prediction) return "unavailable";
  const p = match.prediction.probabilities;
  const top = Math.max(p.home, p.draw, p.away);
  const likeliest = (["home", "draw", "away"] as const).filter((o) => p[o] === top);
  if (likeliest.length !== 1) return "unavailable";
  const { home: h, away: a } = match.status.score;
  const happened = h > a ? "home" : h < a ? "away" : "draw";
  return likeliest[0] === happened ? "correct" : "incorrect";
}

export interface ZoneChance {
  id: string;
  /** In plain words: "Top four", "Relegation". */
  name: string;
  positions: number[];
  /** A top zone (an achievement) or a bottom one (relegation). */
  end: "top" | "bottom";
  chance: number;
}

/** A run of positions shaded the same in the finishing-position chart: the
 *  innermost marked zone they are in (title beats top four), as in the table. */
export interface Band {
  id: string;
  name: string;
  end: "top" | "bottom";
  marker: ZoneMarker;
  from: number;
  to: number;
}

export interface TeamTrend {
  /** When each point's run was made (UTC), oldest first: one per day, this season. */
  runDates: string[];
  dataThrough: (string | null)[];
  resultDates: number;
  /** The race charts' rule: at least MIN_RESULT_DATES different "results up to" dates. */
  enoughForTrend: boolean;
  /** Every zone in the league's data, in its order (title, top four, top
   *  five, top half, the play-off place where there is one, relegation). */
  chances: (ZoneChance & { values: (number | null)[] })[];
  points: (number | null)[];
}

export interface TeamView {
  name: string;
  slug: string;
  row: TeamRow;
  /** Every zone the league has, in the data's order. */
  chances: ZoneChance[];
  mostLikely: { position: number; chance: number };
  bands: Band[];
  upcoming: MatchView[];
  /** null when the track record can't be read (recent matches can't be shown). */
  recent: MatchView[] | null;
  trend: TeamTrend;
}

const plays = (team: string) => (m: MatchView) => m.home === team || m.away === team;

/** The position with the highest chance (the higher place on a tie). */
export function mostLikely(finishing: readonly number[]): { position: number; chance: number } {
  let best = 0;
  finishing.forEach((p, i) => {
    if (p > (finishing[best] ?? 0)) best = i;
  });
  return { position: best + 1, chance: finishing[best] ?? 0 };
}

/** Consecutive positions grouped by their innermost marked zone. */
export function zoneBands(league: Pick<ReadyLeague, "zones" | "rows">): Band[] {
  const bands: Band[] = [];
  for (let position = 1; position <= league.rows.length; position++) {
    const zone = markedZoneAt(position, league.zones);
    if (!zone) continue;
    const last = bands.at(-1);
    if (last && last.id === zone.id && last.to === position - 1) {
      last.to = position;
      continue;
    }
    const info = league.zones.find((z) => z.id === zone.id);
    bands.push({
      id: zone.id,
      name: info ? zoneName(info) : zone.id,
      end: zone.end,
      marker: zone.marker,
      from: position,
      to: position,
    });
  }
  return bands;
}

export function teamTrend(league: ReadyLeague, team: string, history: readonly RunPoint[]): TeamTrend {
  const points = chartPoints([...history], league.season);
  const resultDates = new Set(points.map((p) => p.dataThrough)).size;
  const now = league.rows.find((r) => r.team === team)?.zoneChances ?? {};
  return {
    runDates: points.map((p) => p.generatedAt),
    dataThrough: points.map((p) => p.dataThrough),
    resultDates,
    enoughForTrend: resultDates >= MIN_RESULT_DATES,
    chances: league.zones.map((z) => ({
      id: z.id,
      name: zoneName(z),
      positions: [...z.positions],
      end: z.end,
      chance: now[z.id] ?? 0,
      values: points.map((p) => p.teams.get(team)?.zones[z.id] ?? null),
    })),
    points: points.map((p) => p.teams.get(team)?.expectedPoints ?? null),
  };
}

export function teamView(
  league: ReadyLeague,
  team: string,
  records: RecordsResult,
  history: readonly RunPoint[],
): TeamView {
  const row = league.rows.find((r) => r.team === team);
  if (!row) throw new Error(`${league.league.id}: no table row for "${team}"`);
  const known = records.status === "ok" ? records.records : new Map();
  return {
    name: team,
    slug: teamSlug(team),
    row,
    chances: league.zones.map((z) => ({
      id: z.id,
      name: zoneName(z),
      positions: [...z.positions],
      end: z.end,
      chance: row.zoneChances[z.id] ?? 0,
    })),
    mostLikely: mostLikely(row.finishing),
    bands: zoneBands(league),
    upcoming: upcomingViews(league, known).filter(plays(team)).slice(0, TEAM_UPCOMING),
    // Results: matches that were played (with or without a prediction that
    // counts), newest first. A locked match is still awaiting its result, and
    // a voided one (postponed) wasn't played. The whole season, not the
    // matches page's last four weeks: "last five" means the last five, however
    // far back (only matches TableTalk locked a prediction for, from the
    // track record's start, are known).
    recent:
      records.status === "ok"
        ? recentViews(league, known, Number.POSITIVE_INFINITY)
            .filter(plays(team))
            .filter((m) => ["played", "invalid", "missed"].includes(m.status.kind))
            .slice(0, TEAM_RECENT)
        : null,
    trend: teamTrend(league, team, history),
  };
}

/** The page's meta description: where the team stands and its main chances. */
export function teamDescription(league: ReadyLeague, view: TeamView): string {
  const { row } = view;
  const chances = cardZones(league.zones)
    .map((z) => `${zoneName(z).toLowerCase()} ${formatChance(row.zoneChances[z.id] ?? 0)}`)
    .join(", ");
  return (
    `${view.name} in ${league.league.inSentence} ${league.season}: ${formatOrdinal(row.position)} with ` +
    `${row.points} points from ${row.played} matches, projected ${formatPoints(row.projectedPoints)} points. ` +
    `Chances: ${chances}. Updated nightly.`
  );
}
