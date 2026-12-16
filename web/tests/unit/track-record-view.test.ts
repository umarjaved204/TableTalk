import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { TrackRecordSummary } from "../../src/data/contract.gen.ts";
import {
  MATCHES_FIRST,
  MATCHES_SHOWN,
  buildTrackRecord,
  splitScored,
  type ComparisonView,
} from "../../src/data/track-record-view.ts";
import {
  comparisonDifference,
  displayVerdict,
  earlyEvidence,
  lockAccounting,
  sampleSentence,
  trackRecordLine,
} from "../../src/format/track-record.ts";
import { MATURE_EXTRA, illustratedSummary, matureSummary } from "../fixtures/illustrated.ts";
import { REAL } from "./helpers.ts";

const asSummary = (x: unknown) => x as TrackRecordSummary;
const real = asSummary(JSON.parse(readFileSync(join(REAL, "track_record", "summary.json"), "utf8")));

describe("track record page model", () => {
  it("empty (the real 29 Sep file): nothing scored, no chart", () => {
    const view = buildTrackRecord(real);
    expect(view.counts.scored).toBe(0);
    expect(view.competitions.map((c) => c.name)).toEqual(["All leagues"]);
    expect(view.latestScored).toEqual([]);
    expect(view.showCalibrationChart).toBe(false);
    expect(view.liveSince).toBe("2026-09-29T16:31:51Z");
  });

  it("a few matches: newest first, still no chart", () => {
    const view = buildTrackRecord(asSummary(illustratedSummary()));
    expect(view.latestScored.map((m) => m.home)).toEqual(["Liverpool", "Chelsea", "Borussia Dortmund"]);
    expect(view.latestScored[2]).toMatchObject({ leagueName: "Bundesliga", score: { home: 3, away: 0 } });
    expect(view.showCalibrationChart).toBe(false);
  });

  it("mature: leagues in the site's order, after all leagues", () => {
    const view = buildTrackRecord(asSummary(matureSummary()));
    expect(view.competitions.map((c) => c.name)).toEqual([
      "All leagues",
      "Premier League",
      "Bundesliga",
      "La Liga",
      "Serie A",
    ]);
  });

  it("mature: enough matches against base rates (183 >= 152) shows the chart; the market (150 < 1,381) is not enough", () => {
    const view = buildTrackRecord(asSummary(matureSummary()));
    const all = view.competitions[0]!;
    expect(all.base?.enoughMatches).toBe(true);
    expect(all.market?.enoughMatches).toBe(false);
    expect(view.showCalibrationChart).toBe(true);
    expect(view.calibration.home).toHaveLength(3);
    expect(view.calibration.draw).toHaveLength(1);
  });

  it(`lists at most ${MATCHES_SHOWN} scored matches`, () => {
    const view = buildTrackRecord(asSummary(matureSummary()));
    expect(view.counts.scored).toBe(3 + MATURE_EXTRA);
    expect(view.latestScored).toHaveLength(MATCHES_SHOWN);
    const kickoffs = view.latestScored.map((m) => m.kickoffUtc ?? "");
    expect([...kickoffs].sort().reverse()).toEqual(kickoffs);
  });

  it(`the first ${MATCHES_FIRST} are open, the rest behind "Show N more", none lost or repeated`, () => {
    const all = buildTrackRecord(asSummary(matureSummary())).latestScored;
    const { first, more } = splitScored(all);
    expect([first.length, more.length]).toEqual([MATCHES_FIRST, MATCHES_SHOWN - MATCHES_FIRST]);
    expect([...first, ...more]).toEqual(all);
    // Ten or fewer: nothing left for a disclosure.
    expect(splitScored(all.slice(0, 10)).more).toEqual([]);
    expect(splitScored(all.slice(0, 17)).more).toHaveLength(7);
    expect(splitScored([])).toEqual({ first: [], more: [] });
  });
});

describe("comparison wording", () => {
  const c = (over: Partial<ComparisonView>): ComparisonView => ({
    against: "base rates",
    n: 120,
    modelLogLoss: 0.98,
    otherLogLoss: 1.05,
    diff: -0.07,
    ci95: 0.03,
    firstHalf: -0.08,
    secondHalf: -0.06,
    verdict: "model better",
    matchesNeeded: 150,
    enoughMatches: false,
    ...over,
  });

  it("difference ± 95% interval, or a dash before there is one", () => {
    expect(comparisonDifference(c({}))).toBe("−0.070 ± 0.030");
    expect(comparisonDifference(c({ ci95: null }))).toBe("–");
  });

  it("an interval that includes zero is always 'no detectable difference'", () => {
    expect(displayVerdict(c({ diff: -0.02, ci95: 0.03, verdict: "model better" }))).toBe(
      "no detectable difference",
    );
    expect(displayVerdict(c({}))).toBe("model better");
    expect(displayVerdict(c({ diff: null, ci95: null, verdict: "too few matches to compare" }))).toBe(
      "too few matches to compare",
    );
  });

  it("too few to judge, with how many are needed and the backtest's gap", () => {
    expect(sampleSentence(c({}))).toBe(
      "120 matches so far, too few to judge: roughly 150 are needed to detect a gap the size the backtest found (0.08 in log loss).",
    );
    expect(sampleSentence(c({ against: "market", matchesNeeded: 1381 }))).toContain("roughly 1,381");
    expect(sampleSentence(c({ against: "market", matchesNeeded: 1381 }))).toContain("(0.02 in log loss)");
  });

  it("no sentence once there are enough matches, or none at all", () => {
    expect(sampleSentence(c({ enoughMatches: true }))).toBeNull();
    expect(sampleSentence(c({ n: 0 }))).toBeNull();
  });

  it("early evidence: the same words whether the result is good, bad or neither", () => {
    const label = "Early evidence · 72 of about 87 matches";
    for (const verdict of ["model better", "model worse", "no detectable difference"] as const)
      expect(earlyEvidence(c({ n: 72, matchesNeeded: 87, verdict }))).toBe(label);
    expect(earlyEvidence(c({ n: 1150, matchesNeeded: 1381 }))).toBe(
      "Early evidence · 1,150 of about 1,381 matches",
    );
  });

  it("no early-evidence label once the estimate is reached, or with nothing to judge", () => {
    expect(earlyEvidence(c({ n: 150, enoughMatches: true }))).toBeNull();
    expect(earlyEvidence(c({ n: 0 }))).toBeNull();
    expect(earlyEvidence(c({ n: 1, matchesNeeded: null }))).toBeNull();
  });

  it("the estimate is reached at exactly matches_needed", () => {
    const at = (n: number) => {
      const summary = asSummary(matureSummary());
      const base = summary.competitions[0]!.comparisons[0]!;
      base.n = n;
      base.matches_needed = 87;
      return earlyEvidence(buildTrackRecord(summary).competitions[0]!.base!);
    };
    expect(at(86)).toBe("Early evidence · 86 of about 87 matches");
    expect(at(87)).toBeNull();
  });

  it("one match: too few to compare", () => {
    expect(sampleSentence(c({ n: 1, matchesNeeded: null }))).toBe("1 match so far: too few to compare yet.");
  });

  it("the home page line for the mature fixture", () => {
    expect(trackRecordLine(asSummary(matureSummary()))).toBe(
      "183 matches scored. Compared with league-average forecasts: model better. Compared with bookmakers' odds: too few to judge so far.",
    );
  });
});

describe("where every locked prediction went", () => {
  const counts = asSummary(matureSummary()).counts;

  it("names only what has happened, and adds up", () => {
    expect(lockAccounting(counts)).toBe(
      "189 locked = 183 scored + 3 awaiting a result + 2 voided + 1 not counted",
    );
    expect(
      lockAccounting({
        locks: 408,
        scored: 407,
        voided: 1,
        invalid: 0,
        missed: 4, // a missed match never had a lock
        awaiting_result: 0,
        awarded_not_scored: 0,
      }),
    ).toBe("408 locked = 407 scored + 1 voided");
  });

  it("says nothing rather than a wrong sum, or before the first lock", () => {
    expect(lockAccounting({ ...counts, voided: counts.voided + 1 })).toBeNull();
    expect(lockAccounting(buildTrackRecord(real).counts)).toBeNull();
  });
});
