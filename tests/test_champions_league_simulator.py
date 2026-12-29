"""The Champions League format: real seasons must come out as they did, and the bracket must hold.

``champions_league_matches.csv``: openfootball (CC0); 2025-26 agrees with football-data.org on every match.
``champions_league_final_tables.csv``: the final league-phase tables on Wikipedia, read 29 Dec 2026.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from tabletalk.data.loaders.champions_league import STAGES
from tabletalk.model.dixon_coles import FittedDixonColes
from tabletalk.simulation.champions_league import rank_league_phase, simulate_champions_league

DATA = Path(__file__).parent / "data"
SEASONS = ("2024-25", "2025-26")
MATCHES = pd.read_csv(DATA / "champions_league_matches.csv").assign(played=True)
OFFICIAL = pd.read_csv(DATA / "champions_league_final_tables.csv")
#: The column of ``chances`` that a stage's clubs have reached.
REACHED = {"LAST_16": "round_of_16", "QUARTER_FINALS": "quarter_final", "SEMI_FINALS": "semi_final", "FINAL": "final"}


def _season(season):
    return MATCHES.loc[MATCHES["season"] == season].copy()


def _unplayed(matches, stages):
    out = matches.copy()
    scores = ["home_goals", "away_goals", "home_extra", "away_extra", "home_penalties", "away_penalties"]
    rows = out["stage"].isin(stages)
    out.loc[rows, "played"] = False
    out.loc[rows, scores] = np.nan
    return out


def _model(clubs, strong=(), strength=0.0, sd=1e-4, home_advantage=0.3):
    clubs = tuple(sorted(clubs))
    n = len(clubs)
    rating = np.array([strength if club in strong else 0.0 for club in clubs])
    return FittedDixonColes(
        teams=clubs, attack=rating, defence=rating.copy(), intercept=0.1, home_advantage=home_advantage, rho=-0.05,
        division_offsets={}, base_division="european", as_of=pd.Timestamp("2026-01-01"), half_life_days=365,
        max_goals=10, n_matches=0, effective_matches=0.0, objective=0.0, converged=True, optimiser_message="",
        covariance=np.diag([sd**2] * (2 * n) + [1e-8] * 3),
    )


def _simulate(matches, runs=2000, **model):
    return simulate_champions_league(
        _model(set(matches["home_team"]), **model), matches, n_simulations=runs, seed=1)


@pytest.mark.parametrize("season", SEASONS)
def test_official_league_phase_table(season):
    league = _season(season).query("stage == 'LEAGUE_STAGE'")
    official = OFFICIAL.loc[OFFICIAL["season"] == season].set_index("position")
    clubs = sorted(official["team"])
    goals = [np.repeat(league[[side]].to_numpy(), 50, axis=1) for side in ("home_goals", "away_goals")]
    order, points = rank_league_phase(
        league["home_team"].map(clubs.index), league["away_team"].map(clubs.index), *goals, 36, np.random.default_rng(1))
    assert (order == order[:, :1]).all(), "a place was settled by coin flip"
    assert [clubs[i] for i in order[:, 0]] == official["team"].tolist()
    assert points[order[:, 0], 0].tolist() == official["points"].tolist()


@pytest.mark.parametrize("season", SEASONS)
def test_a_finished_season_comes_out_as_it_did(season):
    matches = _season(season)
    result = _simulate(matches, runs=50)
    assert set(np.unique(result.chances)) == {0.0, 1.0}
    for stage, column in REACHED.items():
        rows = matches.loc[matches["stage"] == stage]
        assert set(result.chances.index[result.chances[column] == 1]) == set(rows["home_team"]) | set(rows["away_team"])
    # Paris Saint-Germain won both: 5-0 in 2025, on penalties in 2026.
    assert result.chances["winner"].idxmax() == "Paris Saint-Germain"


@pytest.mark.parametrize("season", SEASONS)
@pytest.mark.parametrize("stage", REACHED)
def test_real_draws_fit_the_bracket_at_every_point_of_the_season(season, stage):
    """Before a round is played: its own ties are kept, and no later one is known."""
    position = STAGES.index(stage)
    matches = _season(season)
    matches = _unplayed(matches.loc[matches["stage"].isin(STAGES[: position + 1])], [stage])
    result = _simulate(matches)
    following = {"LAST_16": "quarter_final", "QUARTER_FINALS": "semi_final", "SEMI_FINALS": "final", "FINAL": "winner"}[stage]
    ties = {frozenset(pair) for pair in matches.loc[matches["stage"] == stage, ["home_team", "away_team"]].to_numpy()}
    for tie in ties:
        assert result.chances.loc[list(tie), following].sum() == pytest.approx(1.0)


def test_a_draw_that_does_not_fit_stops_the_run():
    matches = _season("2025-26")
    rows = matches["stage"] == "LAST_16"
    swap = {"Arsenal": "Liverpool", "Liverpool": "Arsenal"}  # 1st and 3rd: different pairs.
    matches.loc[rows, ["home_team", "away_team"]] = matches.loc[rows, ["home_team", "away_team"]].replace(swap)
    with pytest.raises(ValueError, match="LAST_16.*does not fit"):
        _simulate(matches, runs=10)


def test_a_result_that_would_be_ignored_stops_the_run():
    matches = _season("2025-26")
    matches.loc[matches["stage"] == "SEMI_FINALS", "matchday"] = "Leg 2"
    turned = (matches["stage"] == "SEMI_FINALS") & (matches["home_team"] == "Arsenal")
    matches.loc[turned, ["home_team", "away_team"]] = matches.loc[turned, ["away_team", "home_team"]].to_numpy()
    with pytest.raises(ValueError, match="not used"):
        _simulate(matches, runs=10)


def test_a_missing_shoot_out_stops_the_run():
    matches = _season("2025-26")
    matches.loc[matches["stage"] == "FINAL", ["home_penalties", "away_penalties"]] = np.nan
    with pytest.raises(ValueError, match="level with no shoot-out"):
        _simulate(matches, runs=10)


@pytest.mark.parametrize("places, both_in_the_final", [((1, 2), 1.0), ((1, 3), 0.5), ((1, 7), 0.5), ((3, 4), 1.0)])
def test_who_can_meet_when(places, both_in_the_final):
    """Two clubs far stronger than the rest: only the bracket decides whether both reach the final."""
    table = OFFICIAL.loc[OFFICIAL["season"] == "2025-26"].set_index("position")["team"]
    matches = _season("2025-26").query("stage == 'LEAGUE_STAGE'")
    result = _simulate(matches, runs=4000, strong=table[list(places)].tolist(), strength=1.5)
    # Each always reaches the final unless they meet earlier, and then exactly one does.
    expected = (1 + both_in_the_final)
    assert result.chances.loc[table[list(places)], "final"].sum() == pytest.approx(expected, abs=0.04)


def test_an_unfinished_season_adds_up():
    matches = _season("2025-26").query("stage == 'LEAGUE_STAGE'")
    matches = pd.concat([matches.loc[~late].copy() if not i else _unplayed(matches.loc[late], STAGES)
                         for i, late in enumerate([matches["matchday"] >= "Matchday 7"] * 2)])
    result = _simulate(matches, sd=0.2)
    assert result.positions.sum(axis=0).to_numpy() == pytest.approx(np.ones(36))
    assert result.positions.sum(axis=1).to_numpy() == pytest.approx(np.ones(36))
    assert result.chances.sum().tolist() == pytest.approx([8, 24, 16, 8, 4, 2, 1])
    rounds = result.chances[["round_of_16", "quarter_final", "semi_final", "final", "winner"]].to_numpy()
    assert (np.diff(rounds, axis=1) <= 0).all()
    assert (result.points["low"] <= result.points["expected"]).all()


def test_opponents_separate_clubs_level_on_everything_else():
    """Clubs 0 and 1 have the same record; 1's opponent did better elsewhere, so 1 is above."""
    home, away = [0, 1, 3, 2], [2, 3, 4, 5]
    goals = np.array([[1, 1, 2, 0], [0, 0, 0, 1]])
    order, _ = rank_league_phase(home, away, *(np.repeat(side[:, None], 40, axis=1) for side in goals), 6,
                                 np.random.default_rng(1))
    places = order.argsort(axis=0)
    assert (places[1] < places[0]).all()


def test_extra_time_and_penalties_are_even_for_equal_clubs():
    matches = _season("2025-26")
    matches = _unplayed(matches, ["FINAL"])
    result = _simulate(matches, runs=20_000)
    assert result.chances.loc["Arsenal", "winner"] == pytest.approx(0.5, abs=0.015)


def _by_hand(ties, **changes):
    return [{"stage": "QUARTER_FINALS", "clubs": [tie.home_team], "meet": [tie.away_team], **changes}
            for tie in ties.query("stage == 'QUARTER_FINALS' and matchday == 'Leg 1'").itertuples()]


@pytest.mark.parametrize("season", SEASONS)
def test_a_draw_entered_by_hand_is_used_until_the_source_lists_it(season):
    """The last 16 is played and the quarter-finals are drawn, but not listed yet."""
    matches = _season(season)
    before = matches.loc[matches["stage"].isin(STAGES[:3])]
    entries = _by_hand(matches)

    def pairs(draws):
        chance = simulate_champions_league(
            _model(set(before["home_team"])), before, n_simulations=500, seed=1, draws=draws).chances["semi_final"]
        return [chance[entry["clubs"]].sum() + chance[entry["meet"]].sum() for entry in entries]

    assert pairs(entries) == pytest.approx([1.0] * 4)
    assert pairs(()) != pytest.approx([1.0] * 4)


@pytest.mark.parametrize("season", SEASONS)
def test_a_bracket_entered_by_hand_works_before_the_clubs_are_known(season):
    """The last 16 is drawn but not played: each side of a quarter-final is one of two clubs."""
    matches = _season(season)
    before = _unplayed(matches.loc[matches["stage"].isin(STAGES[:3])], ["LAST_16"])
    last_16 = matches.query("stage == 'LAST_16'")
    opponent = dict(zip(last_16["home_team"], last_16["away_team"]))
    entries = [{**entry, **{side: [entry[side][0], opponent[entry[side][0]]] for side in ("clubs", "meet")}}
               for entry in _by_hand(matches)]
    chance = simulate_champions_league(
        _model(set(before["home_team"])), before, n_simulations=500, seed=1, draws=entries).chances["semi_final"]
    for entry in entries:
        assert chance[entry["clubs"] + entry["meet"]].sum() == pytest.approx(1.0)


def test_an_entry_that_contradicts_the_source_stops_the_run():
    matches = _season("2025-26")
    first, second = _by_hand(matches)[:2]
    wrong = [first | {"meet": second["meet"]}]
    model = _model(set(matches["home_team"]))
    with pytest.raises(ValueError, match="contradicts knockout_draw.yaml"):
        simulate_champions_league(model, matches, n_simulations=50, seed=1, draws=wrong)
