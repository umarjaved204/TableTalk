// The Champions League: one competition beside the five leagues, on its own
// page, a section on its clubs' team pages, one entry in the menu and footer,
// and its own part of the track record.
//
// Not in LEAGUES (leagues.ts): that list also drives the home page, the team
// picker, favourites and the team pages, which stay about the five leagues.
// The file is turned into the same model as a league's (ReadyLeague), so the
// league page's own components show it.
import { formatDayHeading } from "../format/time.ts";
import type { ChampionsLeagueFile, TrackRecordSummary } from "./contract.gen.ts";
import { DataError, loadFile, type FileResult } from "./load.ts";
import { isBoundaryBelow, markedZoneAt, toUpcoming } from "./league.ts";
import type { LeagueInfo } from "./leagues.ts";
import { loadRecords, upcomingViews } from "./matches.ts";
import type { MatchView, ReadyLeague, UnavailableLeague, UnsupportedLeague, Zone } from "./models.ts";

/** THE SWITCH. false: no page, menu entry, section or text about the
 *  Champions League is built. true: they are, once its file is published. */
const RELEASED = true;

/** Tests set TABLETALK_CHAMPIONS_LEAGUE to 1 or 0, so they pass with the switch either way:
 *  hiding the page must never be held up by a failing test. */
const switchedOn = () => {
  const forced = process.env["TABLETALK_CHAMPIONS_LEAGUE"];
  return forced ? forced === "1" : RELEASED;
};

export const CHAMPIONS_LEAGUE: LeagueInfo = {
  id: "champions_league",
  slug: "champions-league",
  name: "Champions League",
  inSentence: "the Champions League",
};

const places = (last: number) => Array.from({ length: last }, (_, i) => i + 1);

/** The league phase's two lines: which places go through, and where to. */
const ZONES: readonly Zone[] = [
  {
    id: "top_8",
    label: "Top 8: straight to the last 16",
    short: "Top 8",
    end: "top",
    marker: "solid",
    positions: places(8),
  },
  {
    id: "top_24",
    label: "Top 24: at least the play-offs",
    short: "Top 24",
    end: "top",
    marker: "outline",
    positions: places(24),
  },
];

/** The rounds a club can reach, in order, and winning. `short`: narrow screens. */
export const STEPS = [
  { id: "round_of_16", name: "Last 16", short: "Last 16" },
  { id: "quarter_final", name: "Quarter-final", short: "QF" },
  { id: "semi_final", name: "Semi-final", short: "SF" },
  { id: "final", name: "Final", short: "Final" },
  { id: "winner", name: "Winner", short: "Win" },
] as const;

type Round = ChampionsLeagueFile["ties"][number]["round"];
/** The knockout rounds in order. Winning ROUNDS[i] means reaching STEPS[i]. */
const ROUNDS: readonly { id: Round; name: string; inSentence: string }[] = [
  { id: "PLAYOFFS", name: "Play-offs", inSentence: "the play-offs" },
  { id: "LAST_16", name: "Last 16", inSentence: "the last 16" },
  { id: "QUARTER_FINALS", name: "Quarter-finals", inSentence: "the quarter-finals" },
  { id: "SEMI_FINALS", name: "Semi-finals", inSentence: "the semi-finals" },
  { id: "FINAL", name: "Final", inSentence: "the final" },
];

export interface ClubChances {
  team: string;
  /** Chance of each of STEPS, in order. */
  chances: number[];
  /** How many of STEPS the club has reached for certain (5: the winner). */
  reached: number;
  /** Where it went out ("the last 16"), or null while it is still in. */
  out: string | null;
}

export interface TieMatch {
  kickoffUtc: string | null;
  date: string;
  home: string;
  away: string;
  /** The final score, extra time included; null until played. */
  score: { home: number; away: number } | null;
  extraTime: boolean;
  penalties: { home: number; away: number } | null;
}

export interface TieView {
  clubs: { team: string; chance: number }[];
  matches: TieMatch[];
  /** Both legs added up, in the order of `clubs`, once one is played. */
  aggregate: [number, number] | null;
  /** The club that went through (or won the final), once decided. */
  winner: string | null;
}

export interface ChampionsLeague extends ReadyLeague {
  /** The league phase is over: its table is final. */
  leaguePhaseOver: boolean;
  /** Clubs rated on European results alone (we don't cover their league). */
  europeanOnly: ReadonlySet<string>;
  clubs: ClubChances[];
  /** Drawn rounds, newest first. */
  ties: { id: Round; name: string; ties: TieView[] }[];
  /** Match id -> "Matchday 7" or "Last 16, first leg". */
  roundOf: ReadonlyMap<string, string>;
}

/** A club's name on the site. The data writes "Porto (Portugal)" and
 *  "Bodø / Glimt (Norway)" for clubs outside the five leagues. */
export function clubName(name: string): string {
  return name.replace(/ \([^)]+\)$/, "").replace(" / ", "/");
}

function tieView(tie: ChampionsLeagueFile["ties"][number]): TieView {
  const clubs = tie.clubs.map((c) => ({ team: clubName(c.team), chance: c.goes_through }));
  const matches = tie.matches.map((m): TieMatch => {
    const played = m.home_goals !== null && m.away_goals !== null;
    return {
      kickoffUtc: m.kickoff_utc,
      date: m.date,
      home: clubName(m.home_team),
      away: clubName(m.away_team),
      score: played
        ? { home: (m.home_goals ?? 0) + (m.home_extra ?? 0), away: (m.away_goals ?? 0) + (m.away_extra ?? 0) }
        : null,
      extraTime: m.home_extra !== null,
      penalties:
        m.home_penalties !== null && m.away_penalties !== null
          ? { home: m.home_penalties, away: m.away_penalties }
          : null,
    };
  });
  const goals = (team: string) =>
    matches.reduce((sum, m) => sum + (m.score ? (m.home === team ? m.score.home : m.score.away) : 0), 0);
  const [first, second] = clubs;
  if (!first || !second) throw new DataError("Champions League: a tie without two clubs");
  return {
    clubs,
    matches,
    aggregate:
      matches.length > 1 && matches.some((m) => m.score) ? [goals(first.team), goals(second.team)] : null,
    winner: matches.every((m) => m.score) ? (clubs.find((c) => c.chance === 1)?.team ?? null) : null,
  };
}

/** How far each club has got for certain, likeliest winner first and clubs that are out last. */
function clubChances(file: ChampionsLeagueFile, position: ReadonlyMap<string, number>): ClubChances[] {
  const over = file.phase !== "LEAGUE_STAGE";
  const decided = file.ties.map((tie) => ({
    round: ROUNDS.findIndex((r) => r.id === tie.round),
    ...tieView(tie),
  }));
  const rows = file.teams.map((t): ClubChances => {
    const team = clubName(t.team);
    const place = position.get(team) ?? 0;
    const won = decided.filter((d) => d.winner === team).map((d) => d.round + 1);
    const lost = decided.find(
      (d) => d.winner !== null && d.winner !== team && d.clubs.some((c) => c.team === team),
    );
    return {
      team,
      chances: STEPS.map((s) => t.chances[s.id]),
      reached: Math.max(over && place <= 8 ? 1 : 0, ...won),
      out: over && place > 24 ? "the league phase" : lost ? (ROUNDS[lost.round]?.inSentence ?? null) : null,
    };
  });
  const byChance = (a: ClubChances, b: ClubChances) => {
    for (let i = STEPS.length - 1; i >= 0; i--) {
      const difference = (b.chances[i] ?? 0) - (a.chances[i] ?? 0);
      if (difference !== 0) return difference;
    }
    return (position.get(a.team) ?? 0) - (position.get(b.team) ?? 0);
  };
  // Clubs still in come first; the others by how far they got.
  const stillIn = (c: ClubChances) => (c.out === null ? STEPS.length : c.reached);
  return rows.sort((a, b) => stillIn(b) - stillIn(a) || byChance(a, b));
}

/** "Matchday 7", or a knockout round with its leg ("Last 16, first leg"). */
function roundLabel(m: ChampionsLeagueFile["upcoming_matches"][number]): string {
  if (m.stage === "LEAGUE_STAGE") return m.matchday ?? "League phase";
  const round = ROUNDS.find((r) => r.id === m.stage)?.name ?? "Knockouts";
  const leg = m.matchday === "Leg 1" ? ", first leg" : m.matchday === "Leg 2" ? ", second leg" : "";
  return `${round}${leg}`;
}

export function buildChampionsLeague(file: ChampionsLeagueFile, version: string): ChampionsLeague {
  const zones = [...ZONES];
  const teams = new Map(file.teams.map((t) => [t.team, t]));
  const rows = file.table.map((r) => {
    const t = teams.get(r.team);
    if (!t) throw new DataError(`Champions League: "${r.team}" is in the table but has no predictions`);
    return {
      position: r.position,
      team: clubName(r.team),
      played: r.played,
      won: r.won,
      drawn: r.drawn,
      lost: r.lost,
      goalsFor: r.goals_for,
      goalsAgainst: r.goals_against,
      goalDifference: r.goal_difference,
      points: r.points,
      pointsDeducted: r.points_deducted,
      projectedPoints: t.expected_points,
      pointsP10: t.points_p10,
      pointsP90: t.points_p90,
      zoneChances: { top_8: t.chances.top_8, top_24: t.chances.top_24 },
      finishing: [...t.finishing_positions],
      zone: markedZoneAt(r.position, zones),
      boundaryBelow: isBoundaryBelow(r.position, zones),
    };
  });
  const position = new Map(rows.map((r) => [r.team, r.position]));
  return {
    state: "ready",
    league: CHAMPIONS_LEAGUE,
    season: file.competition.season,
    country: "Europe",
    generatedAt: file.generated_at,
    // The file has no entry in index.json: when its update fails the older
    // file stays, and the "out of date" warning says so after 30 hours.
    runStatus: "updated",
    resultsComplete: file.results_complete,
    runError: null,
    dataThrough: file.data_through,
    provisional: file.provisional,
    notices: file.notices.map((notice) =>
      file.teams.reduce((text, t) => text.replaceAll(t.team, clubName(t.team)), notice),
    ),
    nSimulations: file.run.n_simulations,
    contractVersion: version,
    sources: [],
    zones,
    rows,
    upcoming: toUpcoming(file.upcoming_matches, clubName),
    leaguePhaseOver: file.phase !== "LEAGUE_STAGE",
    europeanOnly: new Set(
      file.teams.filter((t) => t.rated_from === "european_only").map((t) => clubName(t.team)),
    ),
    clubs: clubChances(file, position),
    ties: ROUNDS.map(({ id, name }) => ({
      id,
      name,
      ties: file.ties.filter((t) => t.round === id).map(tieView),
    }))
      .filter((r) => r.ties.length > 0)
      .reverse(),
    roundOf: new Map(
      file.upcoming_matches.flatMap((m) => (m.match_id ? [[m.match_id, roundLabel(m)] as const] : [])),
    ),
  };
}

type Data = ChampionsLeague | UnavailableLeague | UnsupportedLeague;
let cached: Data | null | undefined;

/** The Champions League in this build (read once), or null: switched off, or
 *  no file published yet. A file that can't be read keeps the page, which
 *  says so, as a league's does. */
export function championsLeague(): Data | null {
  if (cached === undefined) cached = switchedOn() ? read() : null;
  return cached;
}

function read(): Data | null {
  try {
    const result = loadFile<ChampionsLeagueFile>("latest/champions_league.json", "champions_league");
    if (result.status === "missing") return null;
    if (result.status === "unsupported")
      return { state: "unsupported", league: CHAMPIONS_LEAGUE, found: result.found };
    return buildChampionsLeague(result.data, result.version);
  } catch (error) {
    if (!(error instanceof DataError)) throw error;
    console.warn(`[tabletalk] champions_league: ${error.message}. Shown as unavailable.`);
    return { state: "unavailable", league: CHAMPIONS_LEAGUE, reason: "invalid", error: null };
  }
}

/** The same, when it has numbers to show. */
export function championsLeagueReady(): ChampionsLeague | null {
  const data = championsLeague();
  return data?.state === "ready" ? data : null;
}

/** Its locked predictions, scored on their own (never in summary.json); null when switched off or not published. */
export function championsLeagueRecord(): TrackRecordSummary | null {
  const result = championsLeague() ? loadRecord() : null;
  return result?.status === "ok" ? result.data : null;
}

const loadRecord = (): FileResult<TrackRecordSummary> =>
  loadFile<TrackRecordSummary>("track_record/champions_league.json", "track_record");

/** Every upcoming match in the next four weeks, minus any the lock log says has started. */
export function championsLeagueUpcoming(data: ChampionsLeague): MatchView[] {
  const record = loadRecord();
  const records = record.status === "ok" ? loadRecords(record.data, CHAMPIONS_LEAGUE.id) : null;
  return upcomingViews(data, records?.status === "ok" ? records.records : new Map());
}

/** The next round of matches (a matchday, or one leg of a knockout round). */
export function nextRound(
  data: ChampionsLeague,
  matches: readonly MatchView[],
): { name: string; matches: MatchView[] } | null {
  const first = matches.find((m) => m.status.kind === "upcoming") ?? matches[0];
  const name = first && data.roundOf.get(first.key);
  if (!first || !name) return null;
  return { name, matches: matches.filter((m) => data.roundOf.get(m.key) === name) };
}

/** "Tue 16 Feb": a tie's match without a kick-off time yet. */
export const tieDate = (match: TieMatch) => formatDayHeading(match.date);
