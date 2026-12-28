"""The Champions League's data: API answers, the frozen history, the starting guess. Offline."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pandas as pd
import pytest

from tabletalk.data.european import league_starting_scores, load_champions_league_config, load_history
from tabletalk.data.loaders import football_data_org as fdorg
from tabletalk.data.loaders.champions_league import ChampionsLeagueLoader
from tabletalk.data.normalise import default_normaliser

ROOT = Path(__file__).resolve().parents[1]
CONFIG = load_champions_league_config()
CLUBS = list(CONFIG["clubs"])


@pytest.fixture(autouse=True)
def _fresh_run_cache():
    fdorg.clear_run_cache()
    yield
    fdorg.clear_run_cache()


def _match(match_id, home, away, *, stage="LEAGUE_STAGE", matchday=1, status="TIMED", score=None):
    return {
        "id": match_id, "utcDate": "2027-01-19T20:00:00Z", "status": status, "matchday": matchday, "stage": stage,
        "homeTeam": {"id": home, "name": "?"}, "awayTeam": {"id": away, "name": "?"},
        "score": score or {"duration": "REGULAR", "fullTime": {"home": None, "away": None}},
    }


def _league_phase():
    """36 clubs, each at home to the next four."""
    return [_match(1000 + 10 * i + step, club, CLUBS[(i + step) % 36], matchday=step)
            for i, club in enumerate(CLUBS) for step in range(1, 5)]


def _load(tmp_path, matches):
    (tmp_path / "CL_2026-27.json").write_text(json.dumps({"matches": matches}), encoding="utf-8")
    return ChampionsLeagueLoader(cache_dir=str(tmp_path)).load().set_index("source_id")


def test_knockout_scores_are_after_90_minutes(tmp_path):
    """The real score blocks of the 2026 final and of Juventus v Galatasaray."""
    final = {"winner": "HOME_TEAM", "duration": "PENALTY_SHOOTOUT", "fullTime": {"home": 5, "away": 4},
             "regularTime": {"home": 1, "away": 1}, "extraTime": {"home": 0, "away": 0},
             "penalties": {"home": 4, "away": 3}}
    second_leg = {"winner": "HOME_TEAM", "duration": "EXTRA_TIME", "fullTime": {"home": 3, "away": 2},
                  "regularTime": {"home": 3, "away": 0}, "extraTime": {"home": 0, "away": 2}}
    loaded = _load(tmp_path, [
        *_league_phase(),
        _match(1, 57, 524, stage="FINAL", matchday=None, status="FINISHED", score=final),
        _match(2, 108, 610, stage="PLAYOFFS", matchday=2, status="FINISHED", score=second_leg),
        _match(3, None, None, stage="LAST_16"),
    ])
    goals = ["home_goals", "away_goals", "home_extra", "away_extra"]
    assert loaded.loc["fdorg:1", [*goals, "home_penalties", "away_penalties"]].tolist() == [1, 1, 0, 0, 4, 3]
    assert loaded.loc["fdorg:2", goals].tolist() == [3, 0, 0, 2]
    assert loaded.loc["fdorg:2", "matchday"] == "Leg 2"
    assert loaded.loc["fdorg:1", "home_team"] == "Arsenal"
    assert loaded["neutral"].sum() == 1 and loaded.loc["fdorg:1", "neutral"]
    assert "fdorg:3" not in loaded.index, "a tie with no clubs yet is skipped"


def test_a_score_without_its_90_minutes_stops_the_run(tmp_path):
    score = {"duration": "EXTRA_TIME", "fullTime": {"home": 3, "away": 2}}
    with pytest.raises(fdorg.FootballDataOrgError, match="no full-time score"):
        _load(tmp_path, [*_league_phase(), _match(1, 57, 58, stage="LAST_16", status="FINISHED", score=score)])


@pytest.mark.parametrize("change, message", [
    (lambda m: m.pop(), "league phase"),
    (lambda m: m[0].update(stage="GROUP_STAGE"), "unknown Champions League stage"),
    (lambda m: m[0]["homeTeam"].update(id=999), "club 999"),
    (lambda m: m[0]["homeTeam"].update(id=None), "has no club"),
    (lambda m: m[0].update(status="NEW"), "unknown match status"),
])
def test_anything_unexpected_stops_the_run(tmp_path, change, message):
    matches = _league_phase()
    change(matches)
    with pytest.raises(fdorg.FootballDataOrgError, match=message):
        _load(tmp_path, matches)


# ---------------------------------------------------------------------------
# The frozen history
# ---------------------------------------------------------------------------


@pytest.fixture(scope="module")
def history():
    return load_history()


def test_history_has_every_champions_league_match_openfootball_covers(history):
    main = history.loc[(history["competition"] == "CL") & (history["phase"] == "main")]
    counts = main["season"].value_counts()
    expected = {f"{y}-{y - 1999}": 125 for y in range(2011, 2024)} | {"2019-20": 119, "2024-25": 189, "2025-26": 189}
    assert {season: counts[season] for season in expected} == expected
    assert not history.duplicated(["date", "home_team", "away_team"]).any()
    assert history["date"].is_monotonic_increasing


@pytest.mark.parametrize("date, home, score", [
    ("2015-03-11", "Chelsea", (1, 1)),                          # 2-2 after extra time
    ("2024-08-13", "Ludogorets Razgrad (Bulgaria)", (2, 3)),    # 2-7 after extra time
    ("2026-05-30", "Paris Saint-Germain", (1, 1)),              # won on penalties
])
def test_history_scores_are_after_90_minutes(history, date, home, score):
    row = history.loc[(history["date"] == date) & (history["home_team"] == home)].iloc[0]
    assert (row["home_goals"], row["away_goals"]) == score


def test_clubs_have_one_name_and_country_everywhere(history):
    clubs = pd.concat([history[["home_team", "home_country"]].set_axis(["club", "country"], axis=1),
                       history[["away_team", "away_country"]].set_axis(["club", "country"], axis=1)])
    countries = clubs.drop_duplicates().set_index("club")["country"]
    assert countries.index.is_unique
    ours = countries[countries.isin(CONFIG["domestic_leagues"])]
    normaliser = default_normaliser()
    assert all(normaliser.normalise(club) == club for club in ours.index)

    assert len(CLUBS) == CONFIG["league_phase"]["clubs"]
    for club, country in CONFIG["clubs"].values():
        if country in CONFIG["domestic_leagues"]:
            assert normaliser.normalise(club) == club
        if club != "Como":  # Its first European season.
            assert countries[club] == country


# ---------------------------------------------------------------------------
# The starting guess
# ---------------------------------------------------------------------------


def _row(season, phase, home, away, score):
    return {"season": season, "phase": phase, "home_team": home, "away_team": away,
            "home_country": home[0], "away_country": away[0], "home_goals": score[0], "away_goals": score[1]}


def test_starting_score_by_hand():
    toy = pd.DataFrame([
        _row("2010-11", "main", "A1", "B1", (2, 0)),        # A 2
        _row("2010-11", "qualifying", "A2", "B1", (1, 1)),  # A 0.5, B 0.5: A (2.5 / 2 clubs), B 0.5
        _row("2011-12", "main", "B1", "A1", (0, 3)),        # A 2, B 0
    ])
    scores = league_starting_scores(toy, "2015-16")
    assert scores.to_dict() == {"A": (1.25 + 2) / 2, "B": 0.25}
    with pytest.raises(ValueError, match="fewer than 2"):
        league_starting_scores(toy, "2014-15")


def test_starting_score_uses_only_the_five_seasons_before_the_fitted_ones(history):
    """For 2026-27: 2018-19 to 2022-23. Nothing the model learns from, and nothing later."""
    window = history["season"].between("2018-19", "2022-23")
    changed = history.copy()
    changed.loc[~window, ["home_goals", "away_goals"]] = [99, 0]
    expected = league_starting_scores(history, "2026-27")
    pd.testing.assert_series_equal(league_starting_scores(changed, "2026-27"), expected)
    changed.loc[window, ["home_goals", "away_goals"]] = [99, 0]
    assert not league_starting_scores(changed, "2026-27").equals(expected)


# ---------------------------------------------------------------------------
# Reading openfootball
# ---------------------------------------------------------------------------


def test_openfootball_scores_and_dates():
    spec = importlib.util.spec_from_file_location("build_history", ROOT / "scripts" / "build_european_history.py")
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    text = """
  Tue Sep 17 2019
    21:00  A (ESP)  v B (MCO)   4-0 (1-0)
           A (ESP)  v C (GER)   0-0
  Wed Mar 11
           A (ESP)  v B (ENG)   2-3 a.e.t. (1-0, 1-0)
           A (ESP)  v C (ENG)   8-7 pen. 0-0 a.e.t. (0-0)
  Fri Aug 7
           A (ESP)  v D (ENG)   5-6 pen. 1-2 a.e.t. (0-1, 0-0)
           A (ESP)  v E (ENG)   3-0    [awarded]
"""
    rows = script.parse_openfootball(text, "CL", 2019, False)
    assert [row["goals"] for row in rows] == [(4, 0), (0, 0), (1, 0), (0, 0), (0, 1), None]
    assert [str(row["date"].date()) for row in rows[::2]] == ["2019-09-17", "2020-03-11", "2020-08-07"]
    assert rows[0]["away"] == ("B", "France")
    with pytest.raises(ValueError, match="cannot read the score"):
        script.parse_openfootball(text.replace("4-0 (1-0)", "4:0"), "CL", 2019, False)
