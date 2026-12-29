// The Champions League's data: the switch, the model for both of its states,
// the shared lock log, and the badges of the clubs we don't cover.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildChampionsLeague, clubName } from "../../src/data/champions-league.ts";
import { teamSlug } from "../../src/data/teams.ts";
import { linesFor, type LogLine } from "../../src/data/track-record.ts";
import { EUROPEAN_CLUBS, europeanBadge } from "../../src/identity/european-clubs.ts";
import { clubIdentity } from "../../src/identity/clubs/index.ts";
import { UCL, knockoutFile, leaguePhaseFile, writeKnockouts } from "../fixtures/champions-league.ts";
import { REAL, copyOfReal, editJson, useDataDir } from "./helpers.ts";

const SWITCH = "TABLETALK_CHAMPIONS_LEAGUE";

describe("the switch", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });
  const load = async (dir: string, on: boolean) => {
    useDataDir(dir);
    vi.stubEnv(SWITCH, on ? "1" : "");
    const data = await import("../../src/data/champions-league.ts");
    const { sitemapPaths } = await import("../../src/data/team-page.ts");
    return { data, paths: sitemapPaths([]) };
  };

  // Changes with the release: RELEASED = true makes this one fail on purpose.
  it("off: nothing about it is built, even with its file published", async () => {
    const { data, paths } = await load(UCL, false);
    expect(data.championsLeague()).toBeNull();
    expect(data.championsLeagueRecord()).toBeNull();
    expect(paths).not.toContain("/champions-league/");
  });

  it("on, but no file published: nothing is built", async () => {
    const { data, paths } = await load(REAL, true);
    expect(data.championsLeague()).toBeNull();
    expect(paths).not.toContain("/champions-league/");
  });

  it("on, with the file: the page is built", async () => {
    const { data, paths } = await load(UCL, true);
    expect(data.championsLeagueReady()?.rows).toHaveLength(36);
    expect(paths).toContain("/champions-league/");
  });

  it("a file that breaks the contract, or is too new, hides the numbers and keeps the page", async () => {
    const dir = copyOfReal(UCL);
    editJson(dir, "latest/champions_league.json", (d) => delete d["teams"]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await load(dir, true)).data.championsLeague()?.state).toBe("unavailable");
    expect(warn).toHaveBeenCalled();
    editJson(dir, "latest/champions_league.json", (d) => (d["contract_version"] = "2.0.0"));
    vi.resetModules();
    expect((await load(dir, true)).data.championsLeague()?.state).toBe("unsupported");
  });

  it("the five leagues' records leave its lines out of the shared lock log, and the other way round", async () => {
    const dir = copyOfReal();
    writeKnockouts(dir);
    const { data } = await load(dir, true);
    const { loadRecords } = await import("../../src/data/matches.ts");
    const { buildTrackRecord } = await import("../../src/data/track-record-view.ts");
    const domestic = loadRecords();
    expect(domestic.status === "ok" && domestic.records.size).toBe(0);
    const record = data.championsLeagueRecord()!;
    const own = loadRecords(record, "champions_league");
    expect(own.status === "ok" && own.records.size).toBe(2);
    expect(buildTrackRecord(record).latestScored[0]?.leagueName).toBe("Champions League");
  });
});

describe("linesFor", () => {
  const lock = (id: string, competition: string) =>
    ({ event: "lock", lock_id: id, match_id: id, competition }) as unknown as LogLine;
  const voided = (id: string): LogLine => ({ event: "void", lock_id: id, reason: "postponed" });
  const lines = [
    lock("a", "serie_a"),
    lock("c", "champions_league"),
    voided("c"),
    voided("a"),
    voided("lost"),
  ];

  it("a void goes with its lock; one without a lock is kept, so the replay stops on it", () => {
    expect(linesFor(lines)).toEqual([lines[0], lines[3], lines[4]]);
    expect(linesFor(lines, "champions_league")).toEqual([lines[1], lines[2], lines[4]]);
  });
});

describe("league phase", () => {
  const data = buildChampionsLeague(leaguePhaseFile(), "1.3.0");

  it("writes club names without their country", () => {
    expect(clubName("Bodø / Glimt (Norway)")).toBe("Bodø/Glimt");
    expect(clubName("Slavia Praha (Czech Republic)")).toBe("Slavia Praha");
    expect(clubName("Paris Saint-Germain")).toBe("Paris Saint-Germain");
    expect(JSON.stringify([data.rows, data.upcoming, data.clubs])).not.toMatch(/ \(|\/ /);
  });

  it("puts nobody through or out before the phase is over, even at 100% or 0%", () => {
    expect(data.leaguePhaseOver).toBe(false);
    expect(data.clubs.every((c) => c.reached === 0 && c.out === null)).toBe(true);
    expect(data.clubs[0]?.team).toBe("Arsenal"); // the likeliest winner first
  });
});

describe("knockout rounds (made up)", () => {
  const data = buildChampionsLeague(knockoutFile(), "1.3.0");
  const club = (team: string) => data.clubs.find((c) => c.team === team)!;

  it("follows each club: through, still in, or out and where", () => {
    expect(club("Liverpool")).toMatchObject({ reached: 2, out: null }); // won its last-16 tie
    expect(club("Real Madrid")).toMatchObject({ reached: 1, out: null }); // still playing it
    expect(club("Arsenal")).toMatchObject({ reached: 1, out: "the last 16" });
    expect(club("Galatasaray")).toMatchObject({ reached: 0, out: "the play-offs" }); // on penalties
    expect(club("Napoli")).toMatchObject({ reached: 0, out: "the league phase" });
    const lastIn = data.clubs.findLastIndex((c) => c.out === null);
    expect(data.clubs.findIndex((c) => c.out !== null)).toBe(lastIn + 1); // clubs that are out come last
  });

  it("adds extra-time goals to the score, and shoot-outs to neither score nor aggregate", () => {
    const [last16, playoffs] = data.ties;
    expect(last16?.ties[0]).toMatchObject({ winner: "Sporting CP", aggregate: [1, 2] });
    expect(last16?.ties[0]?.matches[1]).toMatchObject({ score: { home: 2, away: 0 }, extraTime: true });
    expect(playoffs?.ties[3]).toMatchObject({ winner: "Shakhtar Donetsk", aggregate: [1, 1] });
    expect(last16?.ties[2]?.winner).toBeNull();
  });

  it("the winner of the final has won it", () => {
    const file = knockoutFile();
    const [a, b] = ["Real Madrid", "Barcelona"];
    file.ties.push({
      ...file.ties[0]!,
      round: "FINAL",
      clubs: [
        { team: a!, goes_through: 1 },
        { team: b!, goes_through: 0 },
      ],
      matches: [{ ...file.ties[0]!.matches[0]!, home_team: a!, away_team: b! }],
    });
    file.teams.find((t) => t.team === a)!.chances.winner = 1;
    const { clubs } = buildChampionsLeague({ ...file, phase: "FINISHED" }, "1.3.0");
    expect(clubs[0]).toMatchObject({ team: a, reached: 5, out: null });
    expect(clubs.find((c) => c.team === b)).toMatchObject({ out: "the final" });
  });
});

describe("badges", () => {
  it("every club rated on European results only has one, and no other club does", () => {
    const { europeanOnly, rows } = buildChampionsLeague(leaguePhaseFile(), "1.3.0");
    expect(Object.keys(EUROPEAN_CLUBS).sort()).toEqual([...europeanOnly].map(teamSlug).sort());
    for (const { team } of rows)
      expect(Boolean(europeanBadge(teamSlug(team))), team).toBe(!clubIdentity(teamSlug(team)));
  });

  const luminance = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  it.each(Object.entries(EUROPEAN_CLUBS))("%s: the code is readable on its colour", (_, { colours }) => {
    const [dark = 0, light = 0] = [luminance(colours.bg), luminance(colours.ink)].sort((a, b) => a - b);
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
