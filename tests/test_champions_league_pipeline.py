"""The Champions League's daily step: what it publishes, and what it must never touch.

Offline: made-up ratings and a made-up season with the real 36 clubs, read through the
real loader. The model and the simulator have their own tests.
"""

from __future__ import annotations

import dataclasses
import json
import shutil

import numpy as np
import pandas as pd
import pytest

from tabletalk.data.european import CHAMPIONS_LEAGUE, load_champions_league_config, load_history
from tabletalk.data.loaders.champions_league import ChampionsLeagueLoader, load_draws
from tabletalk.data.schema import SchemaError
from tabletalk.pipeline import champions_league as ucl
from tabletalk.pipeline import raw_manifest, state, track_record, update
from tabletalk.pipeline.locks import LockStore
from tabletalk.pipeline.snapshot import CONTRACT_VERSION, validate
from tabletalk.simulation.champions_league import simulate_champions_league

T = pd.Timestamp
CONFIG = load_champions_league_config()
CLUBS = [name for name, _country in CONFIG["clubs"].values()]
NIGHT, NEXT_NIGHT = T("2027-01-19T04:00:00Z"), T("2027-01-20T04:00:00Z")
LOCK = {"event": "lock", "lock_id": "fdorg:1#1", "match_id": "fdorg:1", "competition": "premier_league",
        "season": "2026-27", "home_team": "Arsenal", "away_team": "Leeds United", "predicted_at": "2026-10-03T07:05:00Z",
        "model": {"code_commit": None, "config_hash": "x"}, "probabilities": {"home": 0.6, "draw": 0.25, "away": 0.15}}


def _season(changes: dict[int, dict] | None = None, extra: list[dict] = ()) -> list[dict]:
    """The API's answer: every club at home to the next four on the list. Seven rounds of eight are played."""
    ids = list(CONFIG["clubs"])
    goals = np.random.default_rng(3).poisson(1.4, (144, 2)).tolist()
    matches = []
    for number in range(144):
        step, club = divmod(number, 36)
        played = number < 126
        matches.append({
            "id": 9000 + number, "status": "FINISHED" if played else "TIMED", "stage": "LEAGUE_STAGE",
            "utcDate": f"2026-{9 + step:02d}-15T19:00:00Z" if played else "2027-01-19T20:00:00Z", "matchday": 1 + step,
            "homeTeam": {"id": ids[club]}, "awayTeam": {"id": ids[(club + step + 1) % 36]},
            "score": {"duration": "REGULAR", "fullTime": dict(zip(("home", "away"), goals[number] if played else (None, None)))},
        })
    for number, change in (changes or {}).items():
        matches[number] |= change
    return [*matches, *extra]


def _score(home, away):
    return {"duration": "REGULAR", "fullTime": {"home": home, "away": away}}


PLAYED_LAST = {n: {"status": "FINISHED", "score": _score(2, 0)} for n in range(126, 144)}


@pytest.fixture
def source(monkeypatch):
    """Set what football-data.org answers."""
    def answer(matches):
        monkeypatch.setattr(ChampionsLeagueLoader, "_payload", lambda *_args, **_kw: json.dumps({"matches": matches}))
    answer(_season())
    return answer


def _ratings(out, now=NIGHT, leave_out=()):
    leagues = {}
    for country, league in CONFIG["domestic_leagues"].items():
        clubs = [name for name, where in CONFIG["clubs"].values() if where == country]
        leagues[league] = pd.DataFrame(
            {"attack": 0.2, "attack_sd": 0.1, "defence": 0.2, "defence_sd": 0.1}, index=clubs)
    state.write_domestic_ratings(
        out, generated_at=now, leagues={k: v for k, v in leagues.items() if k not in leave_out})


def _files(out):
    return {path.relative_to(out).as_posix(): path.read_bytes() for path in out.rglob("*") if path.is_file()}


def _run(out, now=NIGHT, **kwargs):
    return ucl.run_champions_league(out, now=now, locked_at=now, n_simulations=200, **kwargs)


def _published(out, name=f"latest/{CHAMPIONS_LEAGUE}.json"):
    return json.loads((out / name).read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def night(tmp_path_factory):
    """One good night after a domestic run. Copied by the tests, so the slow fit runs once."""
    out = tmp_path_factory.mktemp("night")
    for name in ("latest/premier_league.json", "latest/index.json", "latest/run_report.md", "state/run_state.json",
                 "state/known_results.json", "track_record/summary.json", "track_record/report.md"):
        (out / name).parent.mkdir(parents=True, exist_ok=True)
        (out / name).write_text(f"domestic: {name}", encoding="utf-8")
    store = LockStore(out / "track_record")
    store.live_since(T("2026-09-29T04:00:00Z"))
    store.append([LOCK])
    store.save_pending({"fdorg:2": {"competition": "premier_league", "match_id": "fdorg:2"}})
    _ratings(out)
    before = _files(out)
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(ChampionsLeagueLoader, "_payload", lambda *_a, **_k: json.dumps({"matches": _season()}))
        outcome = _run(out)
    assert outcome.ok, outcome.errors + outcome.warnings
    return out, before


@pytest.fixture
def out(night, tmp_path):
    shutil.copytree(night[0], tmp_path / "out")
    return tmp_path / "out"


# ---------------------------------------------------------------------------
# A good night
# ---------------------------------------------------------------------------


def test_the_id_in_the_code_is_the_one_in_the_settings():
    assert CONFIG["id"] == CHAMPIONS_LEAGUE


def test_a_good_night_publishes_its_own_files_and_changes_no_domestic_one(night):
    out, before = night
    after = _files(out)
    shared = {"track_record/meta.json", "track_record/pending.json"}  # the lock store's working files
    assert {name for name in before if after[name] != before[name]} <= shared
    assert set(after) - set(before) == {
        "latest/champions_league.json", "latest/champions_league_report.md", "history/2027-01-19T0400Z/champions_league.json",
        "track_record/champions_league.json", "state/champions_league_run.json", "state/champions_league_results.json"}
    pending = json.loads(after["track_record/pending.json"])
    assert pending.pop("fdorg:2") == {"competition": "premier_league", "match_id": "fdorg:2"}
    assert len(pending) == 18 and {entry["stage"] for entry in pending.values()} == {"LEAGUE_STAGE"}
    assert json.loads(after["track_record/meta.json"])["live_since"] == "2026-09-29T04:00:00Z"


def test_the_published_file_follows_the_contract(night):
    snapshot = _published(night[0])
    assert validate(snapshot, ucl.SCHEMA) == [] and snapshot["contract_version"] == CONTRACT_VERSION == "1.3.0"
    assert snapshot["phase"] == "LEAGUE_STAGE" and snapshot["data_through"] == "2026-12-15" and snapshot["ties"] == []
    assert snapshot["run"]["model"]["fitted_through"] == "2027-01-18"
    assert sum(team["rated_from"] == "european_only" for team in snapshot["teams"]) == 15
    assert [row["position"] for row in snapshot["table"]] == list(range(1, 37))
    assert len(snapshot["upcoming_matches"]) == 18 and not any(m["neutral"] for m in snapshot["upcoming_matches"])


def test_the_same_night_twice_gives_the_same_numbers(out, source):
    first = _published(out)
    assert _run(out).ok
    assert _published(out) == first


def test_results_of_the_match_day_itself_never_reach_the_model(out, source):
    """As in the backtest (section 4.1a): a run on the evening of a match day learns from earlier days only."""
    first = {m["match_id"]: m["probabilities"] for m in _published(out)["upcoming_matches"]}
    source(_season({126: {"status": "FINISHED", "utcDate": "2027-01-19T01:00:00Z", "score": _score(9, 0)}}))
    assert _run(out).ok
    later = {m["match_id"]: m["probabilities"] for m in _published(out)["upcoming_matches"]}
    assert len(later) == 17 and all(first[match] == later[match] for match in later)


# ---------------------------------------------------------------------------
# Failures
# ---------------------------------------------------------------------------


def _boom(*_args, **_kwargs):
    raise RuntimeError("forced failure")


def _bad_simulation(*args, **kwargs):
    result = simulate_champions_league(*args, **kwargs)
    result.chances["winner"] += 0.1
    return result


def _half_written_log(store, **_kwargs):
    with store.log_path.open("a", encoding="utf-8") as log:
        log.write('{"event":"lock","prev":"not the line before"}\n{"event":"lo')
    return []


FAILURES = {
    "source": (ChampionsLeagueLoader, "_payload", _boom),
    "fit": (ucl, "fit_european", _boom),
    "checks": (ucl, "simulate_champions_league", _bad_simulation),
    "write": (ucl, "_write_json", _boom),
    "lock": (ucl, "update_locks", _boom),
    "lock log": (ucl, "update_locks", _half_written_log),
    "score": (track_record, "summarise", _boom),
}


@pytest.mark.parametrize("step", FAILURES)
def test_a_failure_at_any_step_leaves_everything_else_alone(night, out, source, monkeypatch, step):
    where, name, broken = FAILURES[step]
    good = _files(out)
    source(_season(PLAYED_LAST))  # the next night has results to lock, so there is something to damage
    _ratings(out, NEXT_NIGHT)
    if step in ("write", "lock", "lock log", "score"):  # past the model: no need to run it again
        api = ChampionsLeagueLoader(CONFIG).load()
        monkeypatch.setattr(ucl, "compute", lambda *_a, **_k: (_published(night[0]), api, load_history()))
    if step == "write":
        broken = lambda path, document: (  # noqa: E731
            _boom() if path.name == f"{CHAMPIONS_LEAGUE}.json" else update._write_json(path, document))
    monkeypatch.setattr(where, name, broken)

    outcome = _run(out, NEXT_NIGHT)

    assert not outcome.ok and outcome.errors
    now = _files(out)
    own = {"latest/champions_league_report.md", "state/champions_league_run.json", "state/domestic_ratings.json"}
    if step in ("lock", "lock log", "score"):  # the file itself was fine, so it is published
        own |= {"latest/champions_league.json", "state/champions_league_results.json"}
    if step == "score":
        own |= {"track_record/locks.jsonl", "track_record/pending.json"}
        assert now["track_record/locks.jsonl"].startswith(good["track_record/locks.jsonl"])
    assert {name for name in good if now[name] != good[name]} <= own
    LockStore(out / "track_record").events()  # the chain still verifies
    assert not [name for name in now if name.endswith(".tmp")]
    assert not ucl.done_today(out, NEXT_NIGHT)
    assert "Failed" in now["latest/champions_league_report.md"].decode()


def test_ratings_that_are_missing_old_or_incomplete_stop_the_update(out, source):
    good = _published(out)
    assert "are from 2027-01-19, not 2027-01-20" in _run(out, NEXT_NIGHT).errors[0]
    _ratings(out, NEXT_NIGHT, leave_out=["serie_a"])
    assert "no ratings from today for serie_a" in _run(out, NEXT_NIGHT).errors[0]
    (out / state.DOMESTIC_RATINGS).unlink()
    assert "run `python -m tabletalk update` first" in _run(out, NEXT_NIGHT).errors[0]
    assert _published(out) == good


def test_failing_to_hand_over_the_ratings_never_reaches_the_leagues(tmp_path):
    league = update.LeagueOutcome("aa", "A league", snapshot={"table": [{"team": "A"}]}, model=object())
    update._hand_over_ratings([league], tmp_path, NIGHT)  # logged, not raised
    assert _files(tmp_path) == {}


def test_a_day_is_done_only_with_todays_newest_ratings(out):
    assert ucl.done_today(out, NIGHT)
    assert not ucl.done_today(out, NEXT_NIGHT)
    _ratings(out, NIGHT + pd.Timedelta(hours=2))  # the leagues ran again, for a late result
    assert not ucl.done_today(out, NIGHT)
    assert not ucl.done_today(out / "nothing here", NIGHT)


@pytest.mark.parametrize("change, problem", [
    (lambda r: {"chances": r.chances.assign(top_8=r.chances["top_8"] * 0.9)}, "top_8: the chances add up to"),
    (lambda r: {"chances": r.chances.assign(final=r.chances["final"].iloc[::-1].to_numpy())}, "is likelier than"),
    (lambda r: {"positions": r.positions * 0.5}, "one club per place"),
    (lambda r: {"points": r.points.assign(expected=99.0)}, "expected points"),
])
def test_impossible_results_are_not_published(source, change, problem):
    matches = ChampionsLeagueLoader(CONFIG).load()
    table = ucl.league_table(matches)
    place = pd.DataFrame(np.eye(36), index=table["team"], columns=range(1, 37))
    chances = pd.DataFrame({name: (table["position"] <= clubs) * 1.0 for name, clubs in ucl.PLACES.items()})
    chances.index = place.index
    points = pd.DataFrame({name: table["points"].to_numpy() + 0.0 for name in ("expected", "low", "high")}, index=place.index)
    result = ucl.ChampionsLeagueResult(1, place, chances, points)
    # In this toy the first two are the finalists, the first eight the quarter-finalists, and so on.
    assert ucl.check_result(result, table, matches) == []
    wrong = dataclasses.replace(result, **change(result))
    assert any(problem in found for found in ucl.check_result(wrong, table, matches))


# ---------------------------------------------------------------------------
# Results
# ---------------------------------------------------------------------------


def test_a_result_the_source_stops_giving_is_kept_and_other_changes_are_reported(source):
    before = ChampionsLeagueLoader(CONFIG).load()
    known = {row["source_id"]: {"home_team": row["home_team"], "away_team": row["away_team"],
                                "date": "2026-09-15", **ucl._scores(row)}
             for _, row in before.loc[before["played"]].iterrows()}
    source(_season({0: {"status": "TIMED", "score": {}}, 1: {"score": _score(7, 7)}, 2: {"status": "POSTPONED", "score": {}}}))
    kept = ucl.restore_results(ChampionsLeagueLoader(CONFIG).load(), known)
    assert [entry["home_team"] for entry in kept.restored] == [CLUBS[0]]
    assert ucl._scores(kept.matches.iloc[0]) == ucl._scores(before.iloc[0]) and kept.matches.iloc[0]["played"]
    assert [(entry["home_team"], score) for entry, score in kept.changed] == [(CLUBS[1], (7, 7))]
    assert [(entry["home_team"], why) for entry, why in kept.withdrawn] == [(CLUBS[2], "now listed as POSTPONED")]


def test_an_awarded_result_counts_in_the_table_but_not_in_the_model(source):
    source(_season({0: {"status": "AWARDED", "score": _score(3, 0)}}))
    matches = ChampionsLeagueLoader(CONFIG).load()
    live = ucl.with_this_season(load_history(), matches, CONFIG).query("season == '2026-27'")
    assert len(live) == 125 and ucl.league_table(matches)["played"].sum() == 2 * 126


# ---------------------------------------------------------------------------
# Locks and the track record
# ---------------------------------------------------------------------------


def test_locks_are_scored_apart_from_the_leagues(night, out, source, monkeypatch):
    source(_season(PLAYED_LAST))
    api = ChampionsLeagueLoader(CONFIG).load()
    history = ucl.with_this_season(load_history(), api, CONFIG)
    snapshot = _published(night[0]) | {"upcoming_matches": []}
    monkeypatch.setattr(ucl, "compute", lambda *_a, **_k: (snapshot, api, history))
    assert _run(out, NEXT_NIGHT).ok

    events = LockStore(out / "track_record").events()
    # 18 locks for the 18 predicted matches; nothing "missed" for the 126 played before the first run.
    assert [event["event"] for event in events] == ["lock"] * 19
    assert events[1]["stage"] == "LEAGUE_STAGE" and events[1]["contract_version"] == "1.3.0"
    assert events[1]["snapshot"] == "history/2027-01-19T0400Z/champions_league.json"

    own = _published(out, "track_record/champions_league.json")
    assert own["counts"] == {"locks": 18, "voided": 0, "invalid": 0, "missed": 0, "scored": 18, "awaiting_result": 0,
                             "awarded_not_scored": 0}
    assert own["live_since"] == "2027-01-19T04:00:00Z"
    assert [c["id"] for c in own["competitions"]] == [CHAMPIONS_LEAGUE]
    assert [c["against"] for c in own["competitions"][0]["comparisons"]] == ["base rates"]
    match = own["matches"][0]
    assert match["log_loss"] == pytest.approx(-np.log(match["probabilities"]["home"]), abs=1e-5)  # every one ended 2-0

    # The leagues' own scoring, on the same log, sees their one lock and nothing else.
    config = type("Config", (), {"id": "premier_league"})
    nothing = pd.DataFrame(columns=["match_id", "home_goals", "away_goals", "result_status"])
    monkeypatch.setattr(track_record, "load_competition", {"premier_league": config}.__getitem__)
    monkeypatch.setattr(track_record, "_results", lambda *_a, **_k: nothing)
    _, counts = track_record.score(LockStore(out / "track_record"))
    assert counts["locks"] == 1 and counts["awaiting_result"] == 1 and counts["missed"] == 0


def test_a_knockout_match_is_scored_after_90_minutes_and_listed_in_full(source, tmp_path):
    ids = list(CONFIG["clubs"])
    final = {"id": 9999, "status": "FINISHED", "stage": "FINAL", "utcDate": "2027-06-05T19:00:00Z", "matchday": None,
             "homeTeam": {"id": ids[0]}, "awayTeam": {"id": ids[1]},
             "score": {"duration": "PENALTY_SHOOTOUT", "fullTime": {"home": 5, "away": 4}, "penalties": {"home": 4, "away": 3},
                       "regularTime": {"home": 1, "away": 1}, "extraTime": {"home": 0, "away": 0}}}
    source(_season(PLAYED_LAST, [final]))
    matches = ChampionsLeagueLoader(CONFIG).load()
    chances = pd.DataFrame(0.0, index=CLUBS, columns=list(ucl.PLACES))
    chances.loc[CLUBS[0], "winner"] = 1.0
    (tie,) = ucl.ties(matches, chances)
    assert tie["clubs"] == [{"team": CLUBS[0], "goes_through": 1.0}, {"team": CLUBS[1], "goes_through": 0.0}]
    assert {name: tie["matches"][0][name] for name in ucl.SCORES} == {
        "home_goals": 1, "away_goals": 1, "home_extra": 0, "away_extra": 0, "home_penalties": 4, "away_penalties": 3}

    store = LockStore(tmp_path / "track_record")
    store.live_since(NIGHT, ucl.LIVE_SINCE)
    store.append([{**LOCK, "lock_id": "fdorg:9999#1", "match_id": "fdorg:9999", "competition": CHAMPIONS_LEAGUE}])
    history = ucl.with_this_season(load_history(), matches, CONFIG)
    summary = ucl._score(store, matches, history, T("2027-06-06T04:00:00Z"))
    assert summary["matches"][0]["log_loss"] == pytest.approx(-np.log(0.25), abs=1e-5)  # a draw


def test_the_daily_download_is_not_recorded_as_a_past_season():
    assert "football_data_org/CL_2026-27.json" in raw_manifest.current_season_files()


# ---------------------------------------------------------------------------
# Draws entered by hand (configs/european/knockout_draw.yaml)
# ---------------------------------------------------------------------------

ENTRY = {"stage": "QUARTER_FINALS", "clubs": ["Arsenal", "Lille"], "meet": ["Napoli", "Lens"],
         "source": "https://www.uefa.com/x", "checked": "2027-02-26"}


def _draw_file(tmp_path, *entries, season="2026-27"):
    path = tmp_path / "knockout_draw.yaml"
    text = json.dumps({"season": season, "meetings": list(entries)})
    path.write_text(text.replace('"2027-02-26"', "2027-02-26"), encoding="utf-8")
    return path


def test_the_entries_in_the_repository_are_valid():
    load_draws(CONFIG)


def test_a_complete_entry_is_accepted(tmp_path):
    (entry,) = load_draws(CONFIG, _draw_file(tmp_path, ENTRY))
    assert entry["clubs"] == ["Arsenal", "Lille"]


@pytest.mark.parametrize("change, problem", [
    ({"clubs": ["Arsnal"]}, "clubs not in"), ({"stage": "FINAL"}, "unknown stage"), ({"meet": []}, "no club"),
    ({"meet": ["Arsenal"]}, "twice"), ({"source": "a friend"}, "https link"), ({"checked": "soon"}, "a date"),
    ({"note": "x"}, "exactly"),
])
def test_a_wrong_entry_is_refused(tmp_path, change, problem):
    with pytest.raises(SchemaError, match=problem):
        load_draws(CONFIG, _draw_file(tmp_path, ENTRY | change))


def test_a_club_entered_twice_or_last_seasons_draw_is_refused(tmp_path):
    with pytest.raises(SchemaError, match="twice"):
        load_draws(CONFIG, _draw_file(tmp_path, ENTRY, ENTRY))
    with pytest.raises(SchemaError, match="the season is"):
        load_draws(CONFIG, _draw_file(tmp_path, ENTRY, season="2025-26"))
