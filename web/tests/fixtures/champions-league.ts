// The Champions League's test data, in its two states:
//   league phase  the pipeline's first real file (data-ucl/, made 29 Dec
//                 2026), its dates moved to the main test site's day;
//   knockouts     the same file with MADE-UP results: the play-offs over (one
//                 tie on penalties), the last 16 with its first legs played
//                 and two ties decided. No tie is drawn yet in real life.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ChampionsLeagueFile, TrackRecordSummary } from "../../src/data/contract.gen.ts";

export const UCL = resolve("tests/fixtures/data-ucl");
const LATEST = "latest/champions_league.json";
const RECORD = "track_record/champions_league.json";
const DAY_MS = 86_400_000;

const read = (path: string) => readFileSync(join(UCL, path), "utf8");
export const leaguePhaseFile = () => JSON.parse(read(LATEST)) as ChampionsLeagueFile;

/** Every date and time in the text, `days` later (or earlier). */
export function moveDates(text: string, days: number): string {
  return text.replace(/\b20\d{2}-\d{2}-\d{2}(?=T|")/g, (date) =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10),
  );
}

/** 29 Dec 2026 becomes 29 Sep 2026, when the main test site's other data was made. */
export function writeLeaguePhase(dir: string): void {
  for (const path of [LATEST, RECORD]) writeFileSync(join(dir, path), moveDates(read(path), -91));
}

type Tie = ChampionsLeagueFile["ties"][number];
type Leg = Tie["matches"][number];

const leg = (id: string, date: string, home: string, away: string, score?: [number, number]): Leg => ({
  match_id: `fdorg:${id}`,
  date,
  kickoff_utc: `${date}T20:00:00Z`,
  status: score ? "FINISHED" : "TIMED",
  home_team: home,
  away_team: away,
  home_goals: score?.[0] ?? null,
  away_goals: score?.[1] ?? null,
  home_extra: null,
  away_extra: null,
  home_penalties: null,
  away_penalties: null,
});

/** The knockout file: see the top of this file. */
export function knockoutFile(): ChampionsLeagueFile {
  const file = leaguePhaseFile();
  const at = (position: number) => file.table.find((r) => r.position === position)!.team;
  const chances = new Map(file.teams.map((t) => [t.team, t.chances]));
  const strength = (team: string) => chances.get(team)!.winner + 0.02;
  const ties: Tie[] = [];

  // Play-offs: 9th v 24th, 10th v 23rd, ... The higher club wins each, except the fourth, on penalties.
  const winners = [9, 10, 11, 12, 13, 14, 15, 16].map((place, i) => {
    const [high, low] = [at(place), at(33 - place)];
    const second = leg(`90${i}2`, "2027-02-23", high, low, i === 3 ? [1, 0] : [2, 0]);
    if (i === 3)
      Object.assign(second, { home_extra: 0, away_extra: 0, home_penalties: 3, away_penalties: 4 });
    const winner = i === 3 ? low : high;
    ties.push({
      round: "PLAYOFFS",
      clubs: [low, high].map((team) => ({ team, goes_through: Number(team === winner) })),
      matches: [leg(`90${i}1`, "2027-02-16", low, high, [1, i === 3 ? 0 : 1]), second],
    });
    return winner;
  });

  // Last 16: first legs played; the first two ties are decided, the first after extra time.
  const upcoming = file.upcoming_matches;
  file.upcoming_matches = [];
  const through = new Map<string, number>();
  winners.forEach((low, i) => {
    const high = at(8 - i);
    const decided = i < 2;
    const second = leg(
      `91${i}2`,
      decided ? "2027-03-16" : "2027-03-17",
      high,
      low,
      decided ? [i === 0 ? 1 : 3, 0] : undefined,
    );
    if (i === 0) Object.assign(second, { home_extra: 1, away_extra: 0 });
    const p = decided ? 1 : Math.round((strength(high) / (strength(high) + strength(low))) * 1e4) / 1e4;
    through.set(high, p).set(low, 1 - p);
    ties.push({
      round: "LAST_16",
      clubs: [
        { team: low, goes_through: 1 - p },
        { team: high, goes_through: p },
      ],
      matches: [leg(`91${i}1`, "2027-03-09", low, high, i === 0 ? [1, 0] : [1, 1]), second],
    });
    if (!decided)
      file.upcoming_matches.push({
        ...upcoming[i]!,
        match_id: second.match_id,
        matchday: "Leg 2",
        date: second.date,
        kickoff_utc: second.kickoff_utc,
        home_team: high,
        away_team: low,
        stage: "LAST_16",
      });
  });

  for (const team of file.teams) {
    const last16 = through.has(team.team);
    const quarter = through.get(team.team) ?? 0;
    const place = file.table.find((r) => r.team === team.team)!.position;
    team.chances = {
      top_8: Number(place <= 8),
      top_24: Number(place <= 24),
      round_of_16: Number(last16),
      quarter_final: quarter,
      semi_final: quarter / 2,
      final: quarter / 4,
      winner: quarter / 8,
    };
  }
  return Object.assign(file, {
    generated_at: "2027-03-16T23:30:00Z",
    data_through: "2027-03-16",
    phase: "LAST_16" as const,
    ties,
  });
}

/** Two scored Champions League predictions (made up), and their lines in the shared lock log. */
export function writeKnockouts(dir: string): void {
  const file = knockoutFile();
  writeFileSync(join(dir, LATEST), JSON.stringify(file));
  const record = JSON.parse(read(RECORD)) as TrackRecordSummary;
  const probabilities = { home: 0.45, draw: 0.25, away: 0.3 };
  const scored = file.ties.slice(0, 2).map(({ matches: [m] }) => ({
    lock_id: `${m!.match_id}#1`,
    competition: "champions_league",
    home_team: m!.home_team,
    away_team: m!.away_team,
    kickoff_utc: m!.kickoff_utc,
    predicted_at: "2027-02-16T04:40:00Z",
    probabilities,
    home_goals: m!.home_goals!,
    away_goals: m!.away_goals!,
    outcome: "D" as const,
    log_loss: 1.386,
    code_commit: null,
    pipeline_hash: null,
  }));
  record.counts = { ...record.counts, locks: 2, scored: 2 };
  record.matches = scored as unknown as TrackRecordSummary["matches"];
  record.competitions[0]!.n = 2;
  Object.assign(record.competitions[0]!.comparisons[0]!, {
    n: 2,
    model_log_loss: 1.386,
    other_log_loss: 1.3,
    verdict: "too few matches to compare",
    matches_needed: 60,
  });
  writeFileSync(join(dir, RECORD), JSON.stringify(record));
  const lines = scored.map((m) => ({
    event: "lock",
    lock_id: m.lock_id,
    match_id: m.lock_id.slice(0, -2),
    competition: "champions_league",
    stage: "PLAYOFFS",
    home_team: m.home_team,
    away_team: m.away_team,
    listed_kickoff_utc: m.kickoff_utc,
    predicted_at: m.predicted_at,
    probabilities,
  }));
  appendFileSync(
    join(dir, "track_record", "locks.jsonl"),
    lines.map((line) => `${JSON.stringify(line)}\n`).join(""),
  );
}
