// The track record page in every data state, for the browser tests
// (tests/e2e/track-record.spec.ts) and unit tests. Each state is a
// summary the page could be given; the pages are built only for the browser
// tests, at /identity-check/track-record/<state>/. Hand-set illustrations:
// nothing here is, or is mixed with, published data.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { TrackRecordSummary } from "../../src/data/contract.gen.ts";
import type { FileResult } from "../../src/data/load.ts";
import { illustratedSummary, matureSummary } from "./illustrated.ts";

type Comparison = TrackRecordSummary["competitions"][number]["comparisons"][number];

const PATH = "track_record/summary.json";
const ok = (data: TrackRecordSummary): FileResult<TrackRecordSummary> => ({
  status: "ok",
  path: PATH,
  data,
  version: data.contract_version,
});
const mature = () => matureSummary() as unknown as TrackRecordSummary;

function comparison(
  against: Comparison["against"],
  n: number,
  diff: number,
  ci95: number,
  verdict: Comparison["verdict"],
  needed: number,
): Comparison {
  return {
    against,
    n,
    model_log_loss: 1,
    other_log_loss: Math.round((1 - diff) * 1000) / 1000,
    diff,
    ci95,
    first_half: diff,
    second_half: diff,
    verdict,
    matches_needed: needed,
  };
}

/** The mature summary with its all-leagues comparisons replaced. */
function withComparisons(comparisons: Comparison[]): TrackRecordSummary {
  const data = mature();
  return { ...data, competitions: [{ id: "all", n: data.counts.scored, comparisons }] };
}

/** The mature summary cut to its `n` newest scored matches, the counts to match. */
function withMatches(n: number): TrackRecordSummary {
  const data = mature();
  const matches = [...data.matches]
    .sort((a, b) => (a.kickoff_utc ?? "").localeCompare(b.kickoff_utc ?? ""))
    .slice(-n);
  return {
    ...data,
    matches,
    counts: { ...data.counts, scored: n, locks: data.counts.locks - data.counts.scored + n },
  };
}

const NOTHING: Comparison = {
  against: "market",
  n: 0,
  model_log_loss: null,
  other_log_loss: null,
  diff: null,
  ci95: null,
  first_half: null,
  second_half: null,
  verdict: "no scored matches yet",
  matches_needed: null,
};

/** State name (the page's URL) -> what loadSummary() would return. */
export function trackRecordStates(): Record<string, FileResult<TrackRecordSummary>> {
  return {
    // The real file of 29 Sep 2026: recording had just begun.
    "nothing-scored": ok(
      JSON.parse(
        readFileSync(resolve("tests/fixtures/data-16a5512/track_record/summary.json"), "utf8"),
      ) as TrackRecordSummary,
    ),
    // Three scored matches: too few to compare, no calibration chart.
    few: ok({
      ...(illustratedSummary() as unknown as TrackRecordSummary),
      calibration: mature().calibration.map((row) => ({ ...row, n: 1 })),
    }),
    // As on 11 Dec 2026: better than the averages, worse than the odds, both with enough matches.
    "better-and-worse": ok(
      withComparisons([
        comparison("base rates", 183, -0.096, 0.036, "model better", 85),
        comparison("market", 183, 0.015, 0.013, "model worse", 180),
      ]),
    ),
    // Early, the unfavourable way round, on different numbers of matches.
    "early-worse-and-better": ok(
      withComparisons([
        comparison("base rates", 72, 0.051, 0.04, "model worse", 87),
        comparison("market", 60, -0.06, 0.05, "model better", 159),
      ]),
    ),
    "no-difference": ok(
      withComparisons([
        comparison("base rates", 183, -0.01, 0.036, "no detectable difference", 85),
        comparison("market", 183, 0.004, 0.013, "no detectable difference", 180),
      ]),
    ),
    // No odds yet, though matches are scored.
    "no-odds": ok(
      withComparisons([comparison("base rates", 183, -0.072, 0.044, "model better", 152), NOTHING]),
    ),
    // The bookmakers' comparison isn't in the file at all.
    "no-baseline": ok(withComparisons([comparison("base rates", 183, -0.072, 0.044, "model better", 152)])),
    "seven-matches": ok(withMatches(7)),
    "ten-matches": ok(withMatches(10)),
    "seventeen-matches": ok(withMatches(17)),
    // Counts that don't add up: shown as they are, with no sum.
    "counts-disagree": ok({ ...mature(), counts: { ...mature().counts, voided: 5 } }),
    "newer-format": { status: "unsupported", path: PATH, found: "2.0.0" },
    missing: { status: "missing", path: PATH },
  };
}
