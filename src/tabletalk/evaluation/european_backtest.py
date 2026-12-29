"""The Champions League backtest: rules T1, T2 and P1-P4 of docs/design/champions-league.md, section 4.

    python -m tabletalk.evaluation.european_backtest tune      # choose settings, 2015-16 to 2018-19
    python -m tabletalk.evaluation.european_backtest report    # pass or fail, 2021-22 to 2025-26, once

Every forecast for a match on day D uses only matches before D (section 4.1a). Both
commands first prove it on the real data (:func:`check_no_look_ahead`) and stop
before scoring anything if it fails.
"""

from __future__ import annotations

import itertools
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from typing import Callable, Iterable

import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar

from ..config import CompetitionConfig, load_competition
from ..data import load_matches
from ..data.european import load_champions_league_config, load_history
from ..model.dixon_coles import FittedDixonColes, decay_weights, outcome_probabilities, score_matrix
from ..model.european import EuropeanSettings, european_window, fit_european, relative_ratings
from ..model.promoted import estimate_promoted_prior, fit_competition_model, teams_in_season
from ..paths import PROJECT_ROOT
from .backtest import base_rates, per_match_log_loss
from .calibration import DECILE_EDGES, calibration_table, expected_calibration_error
from .metrics import outcomes_from_goals

TUNE_SEASONS = ("2015-16", "2016-17", "2017-18", "2018-19")
REPORT_SEASONS = ("2021-22", "2022-23", "2023-24", "2024-25", "2025-26")
GRID = tuple(EuropeanSettings(*point) for point in itertools.product((365, 730, 1095), (0.15, 0.30), (0.25, 0.50)))
INPUTS = ("form", "head_to_head")
FORM_MATCHES = 5
RESULTS_DIR = PROJECT_ROOT / "reports" / "champions_league"

PROBS = ["p_home", "p_draw", "p_away"]


# ---------------------------------------------------------------------------
# One match day
# ---------------------------------------------------------------------------


def champions_league(history: pd.DataFrame) -> pd.DataFrame:
    """The matches to forecast: the group or league phase onwards."""
    return history.loc[(history["competition"] == "CL") & (history["phase"] == "main")]


def domestic_ratings(
    config: CompetitionConfig, matches: pd.DataFrame, season: str, as_of: pd.Timestamp, prior=None
) -> pd.DataFrame:
    """One league refitted as of ``as_of``, exactly as the nightly update fits it."""
    fit = fit_competition_model(config, matches, season=season, as_of=as_of, prior=prior, compute_covariance=True)
    return relative_ratings(fit.model, sorted(teams_in_season(matches, config.id, season)))


def _surprise(model: FittedDixonColes, past: pd.DataFrame, club: str) -> np.ndarray:
    """Actual minus expected goal difference in each past match, from ``club``'s side."""
    out = []
    for match in past.itertuples():
        expected_home, expected_away = model.expected_goals(match.home_team, match.away_team, neutral=match.neutral)
        gap = (match.home_goals - match.away_goals) - (expected_home - expected_away)
        out.append(gap if match.home_team == club else -gap)
    return np.array(out)


def _shrunk_average(values: np.ndarray, weights: np.ndarray) -> float:
    return float(values @ weights / (weights.sum() + 1.0)) if len(values) else 0.0


def extra_inputs(
    model: FittedDixonColes, window: pd.DataFrame, home: str, away: str, season: str, as_of: pd.Timestamp
) -> dict[str, float]:
    """Form and head-to-head, from the home side's view. ``window`` holds only matches before ``as_of``."""
    def form(club: str) -> float:
        last = window.loc[(window["home_team"] == club) | (window["away_team"] == club)].tail(FORM_MATCHES)
        return _shrunk_average(_surprise(model, last, club), np.ones(len(last)))

    pair = {home, away}
    met = window.loc[window["home_team"].isin(pair) & window["away_team"].isin(pair) & (window["season"] != season)]
    weights = decay_weights((as_of - met["date"]).dt.days.to_numpy(dtype=float), model.half_life_days)
    return {
        "form": form(home) - form(away),
        "head_to_head": _shrunk_average(_surprise(model, met, home), weights),
    }


def forecast_day(
    history: pd.DataFrame, domestic: pd.DataFrame, day: pd.Timestamp, settings: EuropeanSettings,
    rated_countries: set[str], *, cutoff: pd.Timestamp | None = None,
) -> tuple[pd.DataFrame, dict[str, pd.Series]]:
    """Forecast a day's matches from what was known before it.

    Returns the forecasts and the inputs behind them. ``cutoff`` exists for the test
    that plants a leak; everything else leaves it at ``day``.
    """
    cutoff = cutoff or day
    cl = champions_league(history)
    today = cl.loc[cl["date"] == day]
    season = today["season"].iloc[0]
    # The results are kept apart, so that nothing below can read them.
    fixtures = today.drop(columns=["home_goals", "away_goals"])
    fit = fit_european(history, domestic, fixtures, season=season, as_of=cutoff,
                       settings=settings, rated_countries=rated_countries)
    window = european_window(history, season, cutoff)
    out = fit.model.predict(fixtures)
    out["rho"] = fit.model.rho
    inputs = [extra_inputs(fit.model, window, m.home_team, m.away_team, season, cutoff) for m in fixtures.itertuples()]
    out[list(INPUTS)] = pd.DataFrame(inputs, index=out.index)[list(INPUTS)]
    out[["base_home", "base_draw", "base_away"]] = base_rates(cl.assign(played=True), "CL", cutoff)
    out["covered"] = out["home_country"].isin(rated_countries) & out["away_country"].isin(rated_countries)
    behind = {
        "domestic": domestic.stack(), "strength": fit.league_strength, "start": fit.starting_scores,
        "ratings": pd.Series(fit.model.parameter_vector()),
    }
    return out, behind


# ---------------------------------------------------------------------------
# Real data, in parallel
# ---------------------------------------------------------------------------


@lru_cache(maxsize=1)
def _data() -> tuple[pd.DataFrame, dict[str, tuple[CompetitionConfig, pd.DataFrame]], set[str]]:
    settings = load_champions_league_config()
    leagues = {}
    for league in settings["domestic_leagues"].values():
        config = load_competition(league)
        matches = load_matches(config, save=False, cross_check=False)
        leagues[league] = (config, matches.loc[matches["played"].astype(bool)])
    return load_history(), leagues, set(settings["domestic_leagues"])


@lru_cache(maxsize=None)
def _promoted_prior(league: str, season: str):
    """Depends on earlier seasons only, so it is worked out once per season."""
    config, matches = _data()[1][league]
    return estimate_promoted_prior(
        matches, league, season, rating_prior_sd=float(config.model.get("rating_prior_sd", 1.0)))


def _ratings_job(job: tuple[str, str, pd.Timestamp]) -> pd.DataFrame:
    league, season, day = job
    config, matches = _data()[1][league]
    return domestic_ratings(config, matches, season, day, _promoted_prior(league, season))


def _forecast_job(job: tuple[pd.DataFrame, pd.Timestamp, EuropeanSettings]) -> pd.DataFrame:
    domestic, day, settings = job
    history, _, rated = _data()
    out, _ = forecast_day(history, domestic, day, settings, rated)
    results = history.loc[out.index]
    return out.assign(outcome=outcomes_from_goals(results["home_goals"], results["away_goals"]))


def tampered(frame: pd.DataFrame, day: pd.Timestamp, how: str) -> pd.DataFrame:
    """The data with every result on or after ``day`` deleted, or replaced with absurd ones."""
    future = frame["date"] >= day
    if how == "delete":
        return frame.loc[~future]
    out = frame.copy()
    out.loc[future, "home_goals"], out.loc[future, "away_goals"] = 0, 19
    return out


def look_ahead(
    history: pd.DataFrame, leagues: dict[str, tuple[CompetitionConfig, pd.DataFrame]], rated: set[str],
    day: pd.Timestamp, settings: EuropeanSettings, *, leak_days: int = 0,
) -> list[str]:
    """What changes in the forecasts for ``day`` when later results are deleted or falsified. Should be nothing."""
    cutoff = day + pd.Timedelta(days=leak_days)
    season = history.loc[history["date"] == day, "season"].iloc[0]

    def run(change: Callable[[pd.DataFrame], pd.DataFrame]) -> dict[str, np.ndarray]:
        domestic = pd.concat([
            domestic_ratings(config, change(matches), season, cutoff) for config, matches in leagues.values()])
        changed = change(history)
        if not (changed["date"] == day).any():
            # The day's fixture list is known beforehand: add it back, with made-up scores.
            today = champions_league(history)
            today = today.loc[today["date"] == day].assign(home_goals=0, away_goals=19)
            changed = pd.concat([changed, today])
        out, behind = forecast_day(changed, domestic, day, settings, rated, cutoff=cutoff)
        out = out.sort_values("home_team").drop(columns=["home_goals", "away_goals"], errors="ignore")
        return {**{name: values.to_numpy(dtype=float) for name, values in behind.items()},
                "forecasts": out.select_dtypes("number").to_numpy(dtype=float)}

    real = run(lambda frame: frame)
    problems = []
    for how in ("delete", "falsify"):
        other = run(lambda frame: tampered(frame, day, how))
        problems += [f"{day.date()} {how}: {name} changed" for name in real
                     if real[name].shape != other[name].shape or not np.allclose(real[name], other[name], rtol=0, atol=1e-9)]
    return problems


def _look_ahead_job(day: pd.Timestamp) -> list[str]:
    history, leagues, rated = _data()
    return look_ahead(history, leagues, rated, day, GRID[0])


def match_days(history: pd.DataFrame, seasons: Iterable[str]) -> list[tuple[str, pd.Timestamp]]:
    cl = champions_league(history)
    rows = cl.loc[cl["season"].isin(list(seasons)), ["season", "date"]].drop_duplicates()
    return list(rows.itertuples(index=False, name=None))


def check_no_look_ahead(pool: ProcessPoolExecutor) -> None:
    """Section 4.1a's test on the real data: first, middle and last match day of every season."""
    days = []
    for season in (*TUNE_SEASONS, *REPORT_SEASONS):
        dates = [day for _, day in match_days(_data()[0], [season])]
        days += [dates[0], dates[len(dates) // 2], dates[-1]]
    problems = [problem for found in pool.map(_look_ahead_job, days) for problem in found]
    if problems:
        raise SystemExit("LOOK-AHEAD FOUND, nothing scored:\n" + "\n".join(problems))
    print(f"no look-ahead: {len(days)} match days unchanged when later results are deleted or falsified", flush=True)


def forecasts(
    pool: ProcessPoolExecutor, seasons: Iterable[str], grid: Iterable[EuropeanSettings]
) -> dict[EuropeanSettings, pd.DataFrame]:
    days = match_days(_data()[0], seasons)
    leagues = list(_data()[1])
    jobs = [(league, season, day) for league in leagues for season, day in days]
    ratings = list(pool.map(_ratings_job, jobs, chunksize=4))
    domestic = {day: pd.concat(ratings[i :: len(days)]) for i, (_, day) in enumerate(days)}
    grid = list(grid)
    jobs = [(domestic[day], day, settings) for settings in grid for _, day in days]
    frames = list(pool.map(_forecast_job, jobs, chunksize=4))
    return {settings: pd.concat(frames[i * len(days) : (i + 1) * len(days)]) for i, settings in enumerate(grid)}


# ---------------------------------------------------------------------------
# The rules
# ---------------------------------------------------------------------------


def with_inputs(rows: pd.DataFrame, sizes: dict[str, float]) -> pd.DataFrame:
    """The forecasts with form or head-to-head added, given the size of each one's effect."""
    shift = sum((size * rows[name] for name, size in sizes.items()), pd.Series(0.0, index=rows.index)).to_numpy()
    home, away = rows["expected_home_goals"] * np.exp(shift), rows["expected_away_goals"] * np.exp(-shift)
    out = rows.copy()
    out[PROBS] = [outcome_probabilities(score_matrix(*match)) for match in zip(home, away, rows["rho"])]
    return out


def effect_size(rows: pd.DataFrame, name: str, already: dict[str, float]) -> float:
    """The effect with the lowest log loss on ``rows``."""
    return float(minimize_scalar(
        lambda size: per_match_log_loss(with_inputs(rows, {**already, name: size})).mean(),
        bounds=(-1.0, 1.0), method="bounded", options={"xatol": 1e-4}).x)


def add_input(rows: pd.DataFrame, name: str, kept: tuple[str, ...]) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Forecasts with ``name`` added and without, for each season after the first.

    Each season's effect sizes come from the seasons before it only.
    """
    seasons = sorted(rows["season"].unique())
    pieces = {(): [], (name,): []}
    for position, season in enumerate(seasons[1:], start=1):
        earlier = rows.loc[rows["season"].isin(seasons[:position])]
        now, sizes = rows.loc[rows["season"] == season], {}
        for other in kept:
            sizes[other] = effect_size(earlier, other, dict(sizes))
        pieces[()].append(with_inputs(now, sizes))
        pieces[(name,)].append(with_inputs(now, {**sizes, name: effect_size(earlier, name, dict(sizes))}))
    return pd.concat(pieces[(name,)]), pd.concat(pieces[()])


def comparison(rows: pd.DataFrame, other: pd.DataFrame) -> dict[str, float]:
    """Log loss of ``rows`` minus ``other`` on the same matches, with its 95% interval and halves."""
    difference = (per_match_log_loss(rows) - per_match_log_loss(other)).sort_index(level="date", sort_remaining=True)
    assert len(difference) == len(rows) == len(other) and difference.notna().all()
    half = len(difference) // 2
    return {
        "matches": len(difference), "difference": float(difference.mean()),
        "ci95": float(1.96 * difference.std(ddof=1) / np.sqrt(len(difference))),
        "first_half": float(difference.iloc[:half].mean()), "second_half": float(difference.iloc[half:].mean()),
    }


def clearly_better(result: dict[str, float]) -> bool:
    return (result["difference"] + result["ci95"] < 0) and result["first_half"] < 0 and result["second_half"] < 0


def choose_inputs(rows: pd.DataFrame) -> tuple[list[str], list[dict]]:
    """Rule T2: keep an input only if it is clearly better; the bigger one first, the other on top of it."""
    kept: list[str] = []
    log = []
    while candidates := [name for name in INPUTS if name not in kept]:
        results = {name: comparison(*add_input(rows, name, tuple(kept))) for name in candidates}
        log += [{"input": name, "on_top_of": list(kept), **result, "passes": clearly_better(result)}
                for name, result in results.items()]
        passing = [name for name in candidates if clearly_better(results[name])]
        if not passing:
            break
        kept.append(min(passing, key=lambda name: results[name]["difference"]))
    return kept, log


def verdict(rows: pd.DataFrame) -> dict:
    """Rules P1 to P4 on the report seasons."""
    base = rows.assign(**{f"p_{side}": rows[f"base_{side}"] for side in ("home", "draw", "away")})
    everything, uncovered = comparison(rows, base), comparison(rows[~rows["covered"]], base[~rows["covered"]])
    happened = np.concatenate([rows["outcome"] == code for code in range(3)])
    table = calibration_table(rows[PROBS].to_numpy().T.ravel(), happened, DECILE_EDGES)
    error = expected_calibration_error(table)
    by_season = {season: comparison(part, base.loc[part.index]) for season, part in rows.groupby("season")}
    return {
        "log_loss": {"model": float(per_match_log_loss(rows).mean()), "base_rates": float(per_match_log_loss(base).mean())},
        "all_matches": everything, "with_uncovered_club": uncovered, "calibration_error": error,
        "calibration": table.to_dict("records"), "by_season": by_season,
        "rules": {
            "P1": clearly_better(everything), "P2": everything["difference"] <= -0.04,
            "P3": uncovered["difference"] < 0, "P4": error <= 0.05,
        },
    }


# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------


def _save(name: str, result: dict) -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    text = json.dumps(result, indent=2, default=lambda value: value.item())
    (RESULTS_DIR / name).write_text(text + "\n", encoding="utf-8", newline="\n")
    print(text)


def tune(pool: ProcessPoolExecutor) -> None:
    runs = forecasts(pool, TUNE_SEASONS, GRID)
    losses = {settings: float(per_match_log_loss(rows).mean()) for settings, rows in runs.items()}
    best = min(losses, key=losses.get)
    kept, log = choose_inputs(runs[best])
    sizes: dict[str, float] = {}
    for name in kept:
        sizes[name] = effect_size(runs[best], name, dict(sizes))
    _save("tuning.json", {
        "matches": len(runs[best]), "settings": vars(best), "inputs": sizes, "input_tests": log,
        "grid": [{**vars(settings), "log_loss": loss} for settings, loss in sorted(losses.items(), key=lambda x: x[1])],
    })


def report(pool: ProcessPoolExecutor) -> None:
    chosen = json.loads((RESULTS_DIR / "tuning.json").read_text(encoding="utf-8"))
    settings = EuropeanSettings(**chosen["settings"])
    rows = forecasts(pool, REPORT_SEASONS, [settings])[settings]
    _save("report.json", {"settings": chosen["settings"], "inputs": chosen["inputs"],
                          **verdict(with_inputs(rows, chosen["inputs"]))})


def main(command: str) -> None:
    if command == "report" and (RESULTS_DIR / "report.json").exists():
        raise SystemExit("the report seasons are scored once: see section 4.3 before deleting report.json")
    # One thread per process: the processes already use the cores.
    os.environ.update(OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1", MKL_NUM_THREADS="1")
    with ProcessPoolExecutor(max_workers=max(1, (os.cpu_count() or 2) - 3)) as pool:
        check_no_look_ahead(pool)
        {"tune": tune, "report": report}[command](pool)


if __name__ == "__main__":
    main(sys.argv[1])
