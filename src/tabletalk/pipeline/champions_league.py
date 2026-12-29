"""The Champions League's daily update: ``python -m tabletalk update-ucl``.

It runs after ``update``, in its own process, and reads the domestic ratings that
left in ``state/domestic_ratings.json``. In order: fetch, fit, simulate, check, write,
lock, score (docs/design/champions-league.md, section 5). Whatever goes wrong here:

- no domestic file changes: this step writes only the files below, and to the lock
  store only a checked copy that keeps every old line (:func:`_lock`);
- the last good Champions League file stays, and the command exits with an error.

    <out>/latest/champions_league.json            the newest file (contracts/champions_league.schema.json)
    <out>/history/<YYYY-MM-DDTHHMMZ>/...          every run's file, never overwritten
    <out>/latest/champions_league_report.md       what this run did, for a person
    <out>/track_record/champions_league.json      its locked predictions, scored on their own
    <out>/track_record/locks.jsonl                the shared lock log
    <out>/state/champions_league_run.json         working file: is today done?
    <out>/state/champions_league_results.json     working file: every score the source has given
"""

from __future__ import annotations

import json
import logging
import shutil
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd

from ..data.european import CHAMPIONS_LEAGUE, CHAMPIONS_LEAGUE_FILE, DRAW_FILE, HISTORY_FILE
from ..data.european import load_champions_league_config, load_history
from ..data.loaders.champions_league import FINAL, LEAGUE_STAGE, STAGES, ChampionsLeagueLoader, load_draws
from ..evaluation.backtest import base_rates
from ..evaluation.metrics import outcomes_from_goals
from ..model.european import EuropeanFit, EuropeanSettings, fit_european
from ..paths import PROJECT_ROOT
from ..simulation.champions_league import ChampionsLeagueResult, rank_league_phase, simulate_champions_league
from . import checks, state, track_record
from .known_results import NOT_RESTORED, Restored
from .locks import LockStore, scoreable_locks, split_by_competition, update_locks, verify_chain
from .snapshot import (
    CONTRACT_VERSION, SEED_RULE, _date, _match_entry, _round, _utc, code_version, config_hash, pipeline_hash, run_seed,
    validate,
)
from .update import (
    DEFAULT_STALE_AFTER, WARNING_PREFIXES, SafetyCheckError, _describe_match, _known_results_notices, _match_record,
    _write_json, _write_text,
)

logger = logging.getLogger(__name__)

SCHEMA = "champions_league.schema.json"
RUN_STATE = Path("state") / "champions_league_run.json"
KNOWN_RESULTS = Path("state") / "champions_league_results.json"
LIVE_SINCE = "champions_league_live_since"

SCORES = ["home_goals", "away_goals", "home_extra", "away_extra", "home_penalties", "away_penalties"]
#: Winning a tie in this round takes a club to ...
NEXT = dict(zip(STAGES[1:], ("round_of_16", "quarter_final", "semi_final", "final", "winner")))
#: How many clubs reach each point, and every pair where the first can't be likelier than the second.
PLACES = {"top_8": 8, "top_24": 24, "round_of_16": 16, "quarter_final": 8, "semi_final": 4, "final": 2, "winner": 1}
NESTED = [("top_8", "top_24"), ("top_8", "round_of_16"), ("round_of_16", "top_24"), ("quarter_final", "round_of_16"),
          ("semi_final", "quarter_final"), ("final", "semi_final"), ("winner", "final")]

#: The gap to base rates in the backtest (reports/champions_league/report.json).
BACKTEST_GAP = 0.12
NOTES = (
    "Only predictions locked before kick-off by the daily run are scored, on the score after 90 minutes, also in "
    "knockout matches. Who goes through a tie is not scored.",
    "Differences are the model's log loss minus that of base rates, how often past Champions League matches ended "
    "in a home win, a draw or an away win (negative = model better), with a 95% interval. Matches needed is "
    "roughly how many matches it would take to detect a gap the size the backtest found (0.12). At most 81 "
    "matches are left this season, so no clear difference is expected before next season.",
    "There is no comparison with the betting market: we have no free Champions League odds.",
)


@dataclass
class Outcome:
    """What one run did."""

    snapshot: dict | None = None
    errors: list[str] = field(default_factory=list)
    events: list[dict] = field(default_factory=list)
    last_try: bool = False

    @property
    def warnings(self) -> list[str]:
        return [n for n in (self.snapshot or {}).get("notices", []) if n.startswith(WARNING_PREFIXES)]

    @property
    def ok(self) -> bool:
        """As for the leagues: results still missing fail the run only on the day's last try."""
        late = self.last_try and self.snapshot is not None and not self.snapshot["results_complete"]
        return self.snapshot is not None and not self.errors and not self.warnings and not late


# ---------------------------------------------------------------------------
# Results
# ---------------------------------------------------------------------------


def _scores(row) -> dict:
    return {column: None if pd.isna(row[column]) else int(row[column]) for column in SCORES}


def restore_results(matches: pd.DataFrame, known: dict[str, dict]) -> Restored:
    """As ``known_results.restore``, but by match id: two clubs can meet twice at the same ground here."""
    out = Restored(matches=matches.copy())
    for match_id, entry in sorted(known.items()):
        rows = matches.index[matches["source_id"] == match_id]
        if len(rows) != 1:
            out.withdrawn.append((entry, "no longer in the fixture list"))
            continue
        row = matches.loc[rows[0]]
        remembered = {column: entry[column] for column in SCORES}
        if row["status"] in NOT_RESTORED:
            out.withdrawn.append((entry, f"now listed as {row['status']}"))
        elif not row["played"]:
            for column, value in remembered.items():
                out.matches.loc[rows[0], column] = pd.NA if value is None else value
            out.matches.loc[rows[0], "played"] = True
            out.restored.append(entry)
        elif _scores(row) != remembered:
            out.changed.append((entry, (int(row["home_goals"]), int(row["away_goals"]))))
    return out


def _read_known(out_dir: Path, season: str) -> dict[str, dict]:
    path = out_dir / KNOWN_RESULTS
    document = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    return document["matches"] if document.get("season") == season else {}


def _remember(out_dir: Path, season: str, matches: pd.DataFrame) -> None:
    played = matches.loc[matches["played"].astype(bool) & (matches["status"] != "AWARDED")]
    entries = {
        row["source_id"]: {"home_team": row["home_team"], "away_team": row["away_team"], "date": _date(row["date"]),
                           **_scores(row)}
        for _, row in played.iterrows()
    }
    path = out_dir / KNOWN_RESULTS
    path.parent.mkdir(parents=True, exist_ok=True)
    _write_json(path, {"season": season, "matches": entries})


def with_this_season(history: pd.DataFrame, matches: pd.DataFrame, config: dict) -> pd.DataFrame:
    """The frozen history plus this season's results so far, in the same layout.

    An awarded score was not played, so the model never sees it.
    """
    country = dict(config["clubs"].values())
    played = matches.loc[matches["played"].astype(bool) & (matches["status"] != "AWARDED")]
    live = pd.DataFrame({
        "date": played["date"], "season": config["season"], "competition": "CL", "phase": "main",
        "home_team": played["home_team"].astype(object), "away_team": played["away_team"].astype(object),
        "home_country": played["home_team"].map(country), "away_country": played["away_team"].map(country),
        "home_goals": played["home_goals"].astype("int64"), "away_goals": played["away_goals"].astype("int64"),
        "neutral": played["neutral"].astype(bool), "source": "football_data_org",
    })
    already = (history["season"] == config["season"]) & (history["competition"] == "CL")
    return pd.concat([history.loc[~already], live], ignore_index=True)


# ---------------------------------------------------------------------------
# The published file
# ---------------------------------------------------------------------------


def league_table(matches: pd.DataFrame) -> pd.DataFrame:
    """The league-phase table so far, best first. Clubs no rule separates stay in the same (random) order."""
    league = matches.loc[matches["stage"] == LEAGUE_STAGE]
    clubs = sorted(set(league["home_team"]))
    played = league.loc[league["played"].astype(bool)]
    sides = pd.concat([
        pd.DataFrame({"team": played[f"{us}_team"], "goals_for": played[f"{us}_goals"].astype(int),
                      "goals_against": played[f"{them}_goals"].astype(int)})
        for us, them in (("home", "away"), ("away", "home"))
    ])
    margin = sides["goals_for"] - sides["goals_against"]
    sides = sides.assign(played=1, won=(margin > 0) * 1, drawn=(margin == 0) * 1, lost=(margin < 0) * 1)
    table = sides.groupby("team").sum().reindex(clubs, fill_value=0)
    table["goal_difference"] = table["goals_for"] - table["goals_against"]
    order, points = rank_league_phase(
        played["home_team"].map(clubs.index), played["away_team"].map(clubs.index),
        *(played[[f"{side}_goals"]].to_numpy(dtype=int) for side in ("home", "away")), len(clubs),
        np.random.default_rng(0))
    table["points"], table["points_deducted"] = points[:, 0], 0
    table = table.iloc[order[:, 0]].reset_index()
    return table.assign(position=range(1, len(table) + 1))


def phase(matches: pd.DataFrame) -> str:
    """The first round that is not finished, drawn or not."""
    for stage in STAGES:
        rows = matches.loc[matches["stage"] == stage]
        if rows.empty or not rows["played"].all():
            return stage
    return "FINISHED"


def ties(matches: pd.DataFrame, chances: pd.DataFrame) -> list[dict]:
    """Every drawn knockout tie: its matches, and each club's chance of going through."""
    out = []
    for stage in STAGES[1:]:
        rows = matches.loc[matches["stage"] == stage].sort_values(["date", "matchday"])
        pairs = [frozenset(pair) for pair in zip(rows["home_team"], rows["away_team"])]
        for pair in dict.fromkeys(pairs):
            legs = rows.loc[[other == pair for other in pairs]]
            first = legs.iloc[0]
            out.append({
                "round": stage,
                "clubs": [{"team": str(club), "goes_through": _round(chances.loc[club, NEXT[stage]])}
                          for club in (first["home_team"], first["away_team"])],
                "matches": [{
                    "match_id": str(leg["source_id"]), "date": _date(leg["date"]),
                    "kickoff_utc": None if pd.isna(leg["kickoff_utc"]) else _utc(leg["kickoff_utc"]),
                    "status": str(leg["status"]), "home_team": str(leg["home_team"]), "away_team": str(leg["away_team"]),
                    **_scores(leg),
                } for _, leg in legs.iterrows()],
            })
    return out


def check_result(result: ChampionsLeagueResult, table: pd.DataFrame, matches: pd.DataFrame) -> list[str]:
    """What must hold before anything is written (section 5.1). Returns the problems in plain English."""
    chances, positions = result.chances, result.positions
    problems = []
    for name, clubs in PLACES.items():
        if abs(chances[name].sum() - clubs) > 1e-6:
            problems.append(f"{name}: the chances add up to {chances[name].sum():.6f} clubs, not {clubs}")
    for later, earlier in NESTED:
        wrong = chances.index[chances[later] > chances[earlier] + checks.TOLERANCE]
        if len(wrong):
            problems.append(f"{later} is likelier than {earlier} for {list(wrong)}")
    if (positions.sum(axis=1).sub(1).abs() > 1e-6).any() or (positions.sum(axis=0).sub(1).abs() > 1e-6).any():
        problems.append("the finishing places are not one club per place and one place per club")
    for name, last in (("top_8", 8), ("top_24", 24)):
        if (positions.loc[:, :last].sum(axis=1).sub(chances[name]).abs() > 1e-6).any():
            problems.append(f"{name} does not match the finishing places")
    if not (table["points"] == 3 * table["won"] + table["drawn"]).all():
        problems.append("the table's points do not match its wins and draws")
    now = table.set_index("team")["points"]
    left = matches.loc[(matches["stage"] == LEAGUE_STAGE) & ~matches["played"].astype(bool)]
    left = pd.concat([left["home_team"], left["away_team"]]).value_counts().reindex(now.index, fill_value=0)
    expected = result.points["expected"].reindex(now.index)
    if ((expected < now - checks.TOLERANCE) | (expected > now + 3 * left + checks.TOLERANCE)).any():
        problems.append("a club's expected points are not possible")
    drawn = matches.loc[matches["stage"] != LEAGUE_STAGE]
    for match in drawn.itertuples():
        total = chances.loc[[match.home_team, match.away_team], NEXT[match.stage]].sum()
        if abs(total - 1) > 1e-6:
            problems.append(f"{match.home_team} v {match.away_team}: the chances of going through add up to {total:.6f}")
    return problems


def _teams(result: ChampionsLeagueResult, table: pd.DataFrame, config: dict) -> list[dict]:
    country = dict(config["clubs"].values())
    now = table.set_index("team")
    average = result.positions @ result.positions.columns.to_numpy(dtype=float)
    return [{
        "team": club, "country": country[club],
        "rated_from": "domestic_and_european" if country[club] in config["domestic_leagues"] else "european_only",
        "position_now": int(now.loc[club, "position"]), "points_now": int(now.loc[club, "points"]),
        "expected_points": _round(result.points.loc[club, "expected"]),
        "points_p10": _round(result.points.loc[club, "low"]), "points_p90": _round(result.points.loc[club, "high"]),
        "expected_position": _round(average[club]),
        "finishing_positions": [_round(p) for p in result.positions.loc[club]],
        "chances": {name: _round(result.chances.loc[club, name]) for name in PLACES},
    } for club in average.sort_values(kind="stable").index]


def _notices(matches: pd.DataFrame, kept: Restored, missing: pd.DataFrame, now: pd.Timestamp) -> list[str]:
    unplayed = matches.loc[~matches["played"].astype(bool)]
    notices = [f"Results may be late: {text}" for text in checks.check_staleness(unplayed, now, max_age=DEFAULT_STALE_AFTER)]
    notices += _known_results_notices(kept)
    if len(missing):
        notices.append(
            f"Results not in yet: {len(missing)} match(es) that should have finished have no final score, so these "
            "predictions do not include them: " + "; ".join(_describe_match(row) for row in missing.itertuples()))
    notices += [f"{str(row.status).capitalize()}: {row.home_team} v {row.away_team}. It counts as still to be played, "
                "and any locked prediction for it is voided." for row in checks.called_off(matches).itertuples()]
    notices += [f"Awarded result: {row.home_team} v {row.away_team} counts as football-data.org reports it. "
                "The model does not learn from it." for row in matches.loc[matches["status"] == "AWARDED"].itertuples()]
    return notices


def compute(
    out_dir: Path, config: dict, api: pd.DataFrame, *, now: pd.Timestamp, n_simulations: int | None = None
) -> tuple[dict, pd.DataFrame, pd.DataFrame]:
    """(the file to publish, the matches with remembered results, the history with this season's results).

    Raises on any problem; nothing is written here.
    """
    run_date = now.strftime("%Y-%m-%d")
    leagues = config["domestic_leagues"]
    ratings, ratings_from = state.read_domestic_ratings(out_dir, date=run_date, leagues=list(leagues.values()))
    country = dict(config["clubs"].values())
    unrated = [club for club, name in country.items() if name in leagues and club not in ratings.index]
    if unrated:
        raise RuntimeError(f"no domestic rating for {unrated}: the names in champions_league.yaml don't match")

    kept = restore_results(api, _read_known(out_dir, config["season"]))
    matches = kept.matches
    history = with_this_season(load_history(), matches, config)
    as_of = pd.Timestamp(run_date)  # Only matches before today, as in the backtest.
    fixtures = matches.assign(home_country=matches["home_team"].map(country), away_country=matches["away_team"].map(country))
    fit: EuropeanFit = fit_european(
        history, ratings, fixtures, season=config["season"], as_of=as_of, settings=EuropeanSettings(**config["model"]),
        rated_countries=set(leagues), compute_covariance=True)
    if not fit.model.converged:
        raise RuntimeError(f"the European fit did not converge: {fit.model.optimiser_message}")
    seed = run_seed(run_date, CHAMPIONS_LEAGUE)
    result = simulate_champions_league(
        fit.model, matches, n_simulations=n_simulations or config["n_simulations"], seed=seed,
        draws=load_draws(config))
    table = league_table(matches)
    upcoming = matches.loc[~matches["played"].astype(bool)].sort_values(["date", "kickoff_utc", "home_team"])
    predictions = fit.model.predict(upcoming)
    problems = check_result(result, table, matches)
    problems += checks.check_match_predictions(predictions) if len(upcoming) else []
    if problems:
        raise SafetyCheckError(CHAMPIONS_LEAGUE, problems)

    missing = checks.missing_results(upcoming, None, now)
    commit, dirty = code_version()
    files = [CHAMPIONS_LEAGUE_FILE, HISTORY_FILE, DRAW_FILE]
    played = matches.loc[matches["played"].astype(bool)]
    snapshot = {
        "contract_version": CONTRACT_VERSION,
        "competition": {"id": config["id"], "name": config["name"], "season": config["season"]},
        "generated_at": _utc(now),
        "data_through": None if played.empty else _date(played["date"].max()),
        "phase": phase(matches),
        "provisional": bool((matches["status"] == "AWARDED").any()),
        "notices": _notices(matches, kept, missing, now),
        "run": {
            "seed": seed, "seed_rule": SEED_RULE, "n_simulations": result.n_simulations,
            "code_commit": commit, "code_dirty": dirty, "pipeline_hash": pipeline_hash(),
            "config_hash": config_hash(files),
            "config_files": [path.relative_to(PROJECT_ROOT).as_posix() for path in files],
            "model": {"fitted_through": _date(as_of - pd.Timedelta(days=1)), "domestic_ratings_from": ratings_from,
                      **config["model"]},
        },
        "sources": [
            {"name": "football-data.org", "used_for": "this season's results and fixtures"},
            {"name": "schochastics/football-data", "used_for": "European results of past seasons"},
            {"name": "openfootball", "used_for": "European results of past seasons"},
        ],
        "results_complete": missing.empty,
        "missing_results": [{key: match[key] for key in ("match_id", "home_team", "away_team", "kickoff_utc")}
                            for match in map(_match_record, missing.itertuples())],
        "table": [{column: str(value) if column == "team" else int(value) for column, value in row.items()}
                  for row in table.to_dict("records")],
        "teams": _teams(result, table, config),
        "ties": ties(matches, result.chances),
        "upcoming_matches": [
            {**_match_entry(row, fit.model), "stage": str(row["stage"]), "neutral": bool(row["neutral"])}
            for _, row in predictions.iterrows()] if len(upcoming) else [],
    }
    if problems := validate(snapshot, SCHEMA):
        raise SafetyCheckError(CHAMPIONS_LEAGUE, [f"data contract: {problem}" for problem in problems])
    return snapshot, matches, history


# ---------------------------------------------------------------------------
# Locks and track record
# ---------------------------------------------------------------------------


def _lock(store: LockStore, snapshot: dict, api: pd.DataFrame, written_at: pd.Timestamp, snapshot_file: str) -> list[dict]:
    """Apply the locking rule on a copy, and put it back only if it checks out.

    The log is shared with the leagues, so nothing here may leave it half written: the real
    files change by renaming a finished copy, the log first.
    """
    names = [path.name for path in (store.log_path, store.pending_path, store.meta_path)]
    with tempfile.TemporaryDirectory() as folder:
        copy = LockStore(Path(folder))
        for name in names:
            if (store.directory / name).exists():
                shutil.copyfile(store.directory / name, copy.directory / name)
        before = copy.log_path.read_bytes() if copy.log_path.exists() else b""
        events = update_locks(
            copy, competition=CHAMPIONS_LEAGUE, snapshot=snapshot, fixtures=api, predicted_at=written_at,
            snapshot_file=snapshot_file, live_since_key=LIVE_SINCE)
        verify_chain(copy.log_path)
        after = copy.log_path.read_bytes() if copy.log_path.exists() else b""
        if not after.startswith(before):
            raise RuntimeError("the lock log's old lines changed")
        store.directory.mkdir(parents=True, exist_ok=True)
        for name in names:
            if (copy.directory / name).exists():
                temporary = store.directory / f"{name}.tmp"
                shutil.copyfile(copy.directory / name, temporary)
                temporary.replace(store.directory / name)
    return events


def _score(store: LockStore, matches: pd.DataFrame, history: pd.DataFrame, now: pd.Timestamp) -> dict:
    """Score this competition's locks on the 90-minute result, against base rates only."""
    events, _ = split_by_competition(store.events(), CHAMPIONS_LEAGUE)
    locks, counts = scoreable_locks(events)
    results = pd.DataFrame({
        "match_id": matches["source_id"].astype(object), "date": matches["date"], "kickoff": matches["kickoff_utc"],
        "home_goals": matches["home_goals"], "away_goals": matches["away_goals"], "played": matches["played"].astype(bool),
        "awarded": matches["status"] == "AWARDED",
    })
    joined = locks.merge(results, on="match_id", how="left")
    played, awarded = (joined[name].eq(True) for name in ("played", "awarded"))
    scored = joined.loc[played & ~awarded].reset_index(drop=True)
    counts |= {"scored": len(scored), "awaiting_result": int((~played).sum()), "awarded_not_scored": int(awarded.sum())}
    if len(scored):
        scored["outcome"] = outcomes_from_goals(scored["home_goals"], scored["away_goals"])
        past = history.loc[history["phase"] == "main"].assign(played=True)
        scored[["b_home", "b_draw", "b_away"]] = np.vstack([base_rates(past, "CL", day) for day in scored["date"]])
        track_record.add_log_losses(scored, {"p": "ll_model", "b": "ll_base"})
    summary = track_record.summarise(
        scored, counts, live_since=json.loads(store.meta_path.read_text(encoding="utf-8"))[LIVE_SINCE],
        generated_at=now, competition=CHAMPIONS_LEAGUE, gaps={"base rates": BACKTEST_GAP}, notes=NOTES)
    if problems := validate(summary, "track_record.schema.json"):
        raise RuntimeError(f"track record breaks the data contract: {problems}")
    return summary


# ---------------------------------------------------------------------------
# The command
# ---------------------------------------------------------------------------


def done_today(out_dir: Path, now: pd.Timestamp | None = None) -> bool:
    """True if today's run went well, had every result, and used the newest domestic ratings.

    Anything unexpected in the files means False (run again), as for the leagues.
    """
    today = (now or pd.Timestamp.now(tz="UTC")).tz_convert("UTC").strftime("%Y-%m-%d")
    try:
        run = json.loads((out_dir / RUN_STATE).read_text(encoding="utf-8"))
        ratings = json.loads((out_dir / state.DOMESTIC_RATINGS).read_text(encoding="utf-8"))
        return run["date"] == today and run["done"] is True and run["domestic_ratings_from"] == ratings["generated_at"]
    except (OSError, ValueError, KeyError, TypeError):
        return False


def run_champions_league(
    out_dir: Path, *, refresh: bool = True, n_simulations: int | None = None, now: pd.Timestamp | None = None,
    locked_at: pd.Timestamp | None = None, last_try: bool = False,
) -> Outcome:
    """The whole step. Never raises: a failure is in the outcome, the report and the exit code.

    ``locked_at`` (tests only) stands in for the moment the predictions were written.
    """
    now = (now or pd.Timestamp.now(tz="UTC")).tz_convert("UTC").floor("s")
    outcome = Outcome(last_try=last_try)
    store = LockStore(out_dir / "track_record")
    try:
        config = load_champions_league_config()
        api = ChampionsLeagueLoader(config).load(refresh={config["season"]} if refresh else False)
        snapshot, matches, history = compute(out_dir, config, api, now=now, n_simulations=n_simulations)
        folder = out_dir / "history" / now.strftime("%Y-%m-%dT%H%MZ")
        for directory in (folder, out_dir / "latest"):
            directory.mkdir(parents=True, exist_ok=True)
            _write_json(directory / f"{CHAMPIONS_LEAGUE}.json", snapshot)
        outcome.snapshot = snapshot
        _remember(out_dir, config["season"], matches)
        written_at = (locked_at or pd.Timestamp.now(tz="UTC")).tz_convert("UTC").floor("s")
        outcome.events = _lock(store, snapshot, api, written_at,
                               f"{folder.relative_to(out_dir).as_posix()}/{CHAMPIONS_LEAGUE}.json")
        _write_json(store.directory / f"{CHAMPIONS_LEAGUE}.json", _score(store, matches, history, now))
    # The step's boundary: whatever it was, report it and leave the rest of the night alone.
    except Exception as exc:  # noqa: BLE001
        logger.exception("the Champions League update failed")
        outcome.errors.append(f"{type(exc).__name__}: {exc}")

    done = outcome.snapshot is not None and not outcome.errors and outcome.snapshot["results_complete"]
    for name in ("state", "latest"):
        (out_dir / name).mkdir(parents=True, exist_ok=True)
    _write_text(out_dir / "latest" / "champions_league_report.md", report(outcome, now))
    _write_json(out_dir / RUN_STATE, {
        "date": now.strftime("%Y-%m-%d"), "generated_at": _utc(now), "done": done,
        "domestic_ratings_from": outcome.snapshot["run"]["model"]["domestic_ratings_from"] if outcome.snapshot else None,
    })
    return outcome


def report(outcome: Outcome, now: pd.Timestamp) -> str:
    lines = [f"# Champions League update, {_utc(now)}", ""]
    snapshot = outcome.snapshot
    if snapshot:
        best = sorted(snapshot["teams"], key=lambda team: -team["chances"]["winner"])[:5]
        lines += [f"- Updated: results through {snapshot['data_through']}; round: {snapshot['phase']}; "
                  f"{len(snapshot['upcoming_matches'])} listed matches still to play",
                  "- Most likely winners: " + ", ".join(f"{t['team']} {t['chances']['winner']:.0%}" for t in best)]
        lines += [f"- {notice}" for notice in snapshot["notices"]]
    else:
        lines.append("- FAILED: the last good Champions League file was kept")
    counted = [event["event"] for event in outcome.events]
    lines += [f"- Lock log: {counted.count(kind)} {kind}" for kind in dict.fromkeys(counted)]
    for error in outcome.errors:
        lines += ["", "## Failed", "", *error.splitlines(), "", "No domestic file was touched."]
    return "\n".join(lines) + "\n"
