"""The European model and its backtest rules, on made-up data. Offline, and no real forecast is scored."""

from __future__ import annotations

import json

import numpy as np
import pandas as pd
import pytest

from tabletalk.config import load_competition
from tabletalk.data.european import load_champions_league_config
from tabletalk.evaluation import european_backtest as backtest
from tabletalk.model.european import EuropeanSettings, fit_european

SETTINGS = EuropeanSettings(half_life_days=1095, league_sd=0.3, unrated_club_sd=0.5)
RATED = {"England", "Spain"}
CLUBS = {
    "England": [f"E{i}" for i in range(6)], "Spain": [f"S{i}" for i in range(6)], "Norway": [f"N{i}" for i in range(4)],
}
COUNTRY = {club: country for country, clubs in CLUBS.items() for club in clubs}
STRENGTH = {"England": 0.3, "Spain": 0.1, "Norway": -0.4}


def _european(rng, start, day, home, away, competition="CL", phase="main"):
    gap = STRENGTH[COUNTRY[home]] - STRENGTH[COUNTRY[away]]
    return {
        "date": day, "season": f"{start}-{start - 1999}", "competition": competition, "phase": phase,
        "home_team": home, "away_team": away, "home_country": COUNTRY[home], "away_country": COUNTRY[away],
        "home_goals": rng.poisson(np.exp(0.3 + gap)), "away_goals": rng.poisson(np.exp(0.1 - gap)),
        "neutral": False, "source": "test",
    }


def _history(seed, repeats=1):
    """2010-11 to 2016-17: eight match days a season, each club playing abroad."""
    rng = np.random.default_rng(seed)
    rows = []
    for start in range(2010, 2017):
        for week in np.repeat(range(8), repeats):
            order = rng.permutation(list(COUNTRY))
            for home, away in zip(order[::2], order[1::2]):
                if COUNTRY[home] != COUNTRY[away]:
                    rows.append(_european(rng, start, pd.Timestamp(start, 9, 15) + pd.Timedelta(days=14 * int(week)), home, away))
    return pd.DataFrame(rows)


@pytest.fixture(scope="module")
def history():
    return _history(1)


@pytest.fixture(scope="module")
def leagues():
    """A double round robin a season in two of our leagues, some of it on European match days."""
    rng = np.random.default_rng(2)
    out = {}
    for league, country in (("premier_league", "England"), ("la_liga", "Spain")):
        pairs = [(a, b) for a in CLUBS[country] for b in CLUBS[country] if a != b]
        rows = [
            {"date": pd.Timestamp(start, 7, 15) + pd.Timedelta(days=int(i) * 31 // 6), "competition": league,
             "season": f"{start}-{start - 1999}", "home_team": home, "away_team": away,
             "home_goals": rng.poisson(1.5), "away_goals": rng.poisson(1.2), "neutral": False, "played": True}
            for start in range(2010, 2017) for i, (home, away) in enumerate(rng.permutation(pairs))
        ]
        out[league] = (load_competition(league), pd.DataFrame(rows))
    return out


def _flat(clubs):
    return pd.DataFrame({"attack": 0.0, "defence": 0.0, "attack_sd": 0.05, "defence_sd": 0.05}, index=clubs)


def test_the_fit_recovers_league_strengths():
    history = _history(1, repeats=25)
    fit = fit_european(history, _flat(CLUBS["England"] + CLUBS["Spain"]), history.head(1), season="2016-17",
                       as_of=pd.Timestamp("2017-06-01"), settings=SETTINGS, rated_countries=RATED)
    assert fit.model.converged
    strength = fit.league_strength
    assert strength["England"] - strength["Norway"] == pytest.approx(0.7, abs=0.15)
    assert strength["England"] - strength["Spain"] == pytest.approx(0.2, abs=0.15)


def test_domestic_ratings_are_the_starting_point(history):
    """With no European match of its own, a club is its domestic rating plus its league's strength."""
    domestic = _flat(CLUBS["England"] + CLUBS["Spain"])
    domestic.loc["New", :] = [0.4, 0.2, 0.05, 0.05]
    fixture = history.head(1).assign(home_team="New", home_country="England")
    fit = fit_european(history, domestic, fixture, season="2016-17", as_of=pd.Timestamp("2017-06-01"),
                       settings=SETTINGS, rated_countries=RATED)
    i = fit.model.team_index("New")
    assert fit.model.attack[i] == pytest.approx(0.4 + fit.league_strength["England"], abs=1e-4)
    assert fit.model.defence[i] == pytest.approx(0.2 + fit.league_strength["England"], abs=1e-4)


def test_uncertainty_is_each_clubs_own_margin(history):
    """A club with no matches keeps its margin exactly; one with only European evidence is wider than a rated one."""
    domestic = _flat(CLUBS["England"] + CLUBS["Spain"])
    domestic.loc["New", :] = [0.4, 0.2, 0.05, 0.07]
    fixture = history.head(1).assign(home_team="New", home_country="England")
    model = fit_european(history, domestic, fixture, season="2016-17", as_of=pd.Timestamp("2017-06-01"),
                         settings=SETTINGS, rated_countries=RATED, compute_covariance=True).model
    n = len(model.teams)

    def variance(club):  # Attack minus defence: the league's strength cancels out.
        i = model.team_index(club)
        return model.covariance[i, i] + model.covariance[n + i, n + i] - 2 * model.covariance[i, n + i]

    assert variance("New") == pytest.approx(0.05**2 + 0.07**2, rel=0.01)
    assert variance("N0") > 3 * variance("E0")


# ---------------------------------------------------------------------------
# No look-ahead (design, section 4.1a)
# ---------------------------------------------------------------------------


def _day_with_domestic_matches(history, leagues):
    days = set(history.loc[history["season"] == "2016-17", "date"])
    for _, matches in leagues.values():
        days &= set(matches["date"])
    return sorted(days)[0]


def test_later_results_change_nothing(history, leagues):
    day = _day_with_domestic_matches(history, leagues)
    assert backtest.look_ahead(history, leagues, RATED, day, SETTINGS) == []


def test_the_look_ahead_test_catches_a_leak(history, leagues):
    """Let the match day's own results in: both ways of testing must notice, in both kinds of data."""
    day = _day_with_domestic_matches(history, leagues)
    problems = backtest.look_ahead(history, leagues, RATED, day, SETTINGS, leak_days=1)
    for how in ("delete", "falsify"):
        for part in ("domestic", "strength", "forecasts"):
            assert f"{day.date()} {how}: {part} changed" in problems


def _rows(rng, seasons=("2015-16", "2016-17", "2017-18"), n=60):
    frame = pd.DataFrame({
        "season": np.repeat(seasons, n), "date": pd.date_range("2015-09-15", periods=n * len(seasons)),
        "home_team": "A", "away_team": "B", "expected_home_goals": 1.5, "expected_away_goals": 1.1, "rho": -0.05,
        "form": rng.normal(size=n * len(seasons)), "head_to_head": 0.0,
    })
    gap = np.exp(0.3 * frame["form"])
    frame["outcome"] = backtest.outcomes_from_goals(rng.poisson(1.5 * gap), rng.poisson(1.1 / gap))
    return frame


def test_effect_sizes_come_from_earlier_seasons_only():
    rows = _rows(np.random.default_rng(3))
    changed = rows.copy()
    changed.loc[changed["season"] >= "2016-17", "outcome"] = 0
    before, _ = backtest.add_input(rows, "form", ())
    after, _ = backtest.add_input(changed, "form", ())
    second = before["season"] == "2016-17"
    assert set(before["season"]) == {"2016-17", "2017-18"}
    pd.testing.assert_frame_equal(before.loc[second, backtest.PROBS], after.loc[second, backtest.PROBS])
    assert not np.allclose(before.loc[~second, backtest.PROBS], after.loc[~second, backtest.PROBS])


# ---------------------------------------------------------------------------
# Form, head-to-head and the rules
# ---------------------------------------------------------------------------


def test_extra_inputs_by_hand(history):
    fit = fit_european(history, _flat(CLUBS["England"]), history.head(1), season="2016-17",
                       as_of=pd.Timestamp("2016-09-01"), settings=SETTINGS, rated_countries=RATED).model
    fit.attack[:] = fit.defence[:] = 0.0
    fit.intercept = fit.home_advantage = 0.0  # Every match is expected to end level.
    day = pd.Timestamp("2016-09-01")

    def match(home, away, score, age, season="2015-16"):
        return {"date": day - pd.Timedelta(days=age), "season": season, "home_team": home, "away_team": away,
                "home_goals": score[0], "away_goals": score[1], "neutral": False}

    window = pd.DataFrame([
        match("S0", "E0", (3, 0), 1095), match("E0", "S0", (2, 1), 0), match("E0", "S0", (9, 0), 0, "2016-17"),
    ])
    found = backtest.extra_inputs(fit, window, "E0", "S0", "2016-17", day)
    # Head-to-head leaves out this season: (-3 x 0.5 + 1 x 1) / (0.5 + 1 + 1).
    assert found["head_to_head"] == pytest.approx(-0.5 / 2.5)
    # Form: E0 has (-3 + 1 + 9) / (3 + 1), S0 the opposite.
    assert found["form"] == pytest.approx(2 * 7 / 4)


def test_an_input_that_helps_is_kept_and_a_useless_one_is_not():
    kept, log = backtest.choose_inputs(_rows(np.random.default_rng(4), n=400))
    assert kept == ["form"]
    assert [(test["input"], test["on_top_of"]) for test in log] == [
        ("form", []), ("head_to_head", []), ("head_to_head", ["form"])]


@pytest.mark.parametrize("change, passes", [
    ({}, True), ({"ci95": 0.06}, False), ({"first_half": 0.001}, False), ({"second_half": 0.001}, False),
])
def test_clearly_better_needs_the_interval_and_both_halves(change, passes):
    result = {"difference": -0.05, "ci95": 0.03, "first_half": -0.04, "second_half": -0.06, **change}
    assert backtest.clearly_better(result) is passes


def test_verdict_applies_the_four_rules():
    rows = _rows(np.random.default_rng(5), n=300).assign(covered=False, base_home=0.4, base_draw=0.3, base_away=0.3)
    good = backtest.verdict(backtest.with_inputs(rows, {"form": 0.3}))
    assert good["rules"] == {"P1": True, "P2": True, "P3": True, "P4": True}
    bad = backtest.verdict(backtest.with_inputs(rows, {"form": -1.0}))
    assert not any(bad["rules"].values())


def test_the_settings_in_use_are_the_ones_that_were_tested():
    results = [json.loads((backtest.RESULTS_DIR / name).read_text(encoding="utf-8")) for name in ("tuning.json", "report.json")]
    for result in results:
        assert result["settings"] == load_champions_league_config()["model"]
        assert result["inputs"] == {}
    assert all(results[1]["rules"].values())
