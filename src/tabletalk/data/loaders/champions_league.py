"""The Champions League from football-data.org: 90-minute scores and stages.

Same API, key and rate limit as the leagues (``football_data_org.py``), with
three differences, all seen in real answers on 29 Dec 2026:

- ``fullTime`` includes extra time and penalties (the 2026 final, 1-1, is
  "5-4"). The 90-minute score is ``regularTime`` when a match went further.
- Clubs are matched by id, not name; the list is in
  ``configs/european/champions_league.yaml``.
- ``winner`` is the winner of that match, not of the tie, so it is not used.
"""

from __future__ import annotations

from typing import Any

import pandas as pd

from ..european import load_champions_league_config
from ..seasons import Season
from .football_data_org import FootballDataOrgError, FootballDataOrgLoader

LEAGUE_STAGE = "LEAGUE_STAGE"
TWO_LEGGED_STAGES = ("PLAYOFFS", "LAST_16", "QUARTER_FINALS", "SEMI_FINALS")
FINAL = "FINAL"
STAGES = (LEAGUE_STAGE, *TWO_LEGGED_STAGES, FINAL)


class ChampionsLeagueLoader(FootballDataOrgLoader):
    """This season's Champions League matches, played and unplayed."""

    name = "football_data_org"

    def __init__(self, config: dict | None = None, **params):
        config = config or load_champions_league_config()
        super().__init__(
            config["id"], competition_code=config["competition_code"], seasons=[config["season"]], **params
        )
        self.clubs = {club_id: name for club_id, (name, _country) in config["clubs"].items()}
        self.league_phase = config["league_phase"]

    def match_record(self, match: dict[str, Any], season: Season) -> dict[str, Any]:
        record = super().match_record(match, season)
        score = match.get("score") or {}
        if score.get("duration", "REGULAR") != "REGULAR":
            regular = score.get("regularTime") or {}
            record["home_goals"], record["away_goals"] = regular.get("home"), regular.get("away")
        for column, part in (("extra", "extraTime"), ("penalties", "penalties")):
            for side in ("home", "away"):
                record[f"{side}_{column}"] = (score.get(part) or {}).get(side)
        for side in ("home", "away"):
            record[f"{side}_team"] = self._club(match.get(f"{side}Team") or {})
        return {**record, "stage": match.get("stage")}

    def _club(self, team: dict[str, Any]) -> str | None:
        if team.get("id") is None:
            return None  # A knockout match whose clubs aren't known yet.
        if team["id"] not in self.clubs:
            raise FootballDataOrgError(
                f"club {team['id']} ({team.get('name')}) is not in configs/european/champions_league.yaml"
            )
        return self.clubs[team["id"]]

    def to_standard(self, raw: pd.DataFrame) -> pd.DataFrame:
        unknown = sorted(set(raw["stage"].astype(str)) - set(STAGES))
        if unknown:
            raise FootballDataOrgError(f"unknown Champions League stage(s) {unknown}")
        drawn = raw["home_team"].notna() & raw["away_team"].notna()
        if (~drawn & raw["stage"].eq(LEAGUE_STAGE)).any():
            raise FootballDataOrgError("a league-phase match has no club")
        raw = raw.loc[drawn].reset_index(drop=True)
        self._check_league_phase(raw.loc[raw["stage"] == LEAGUE_STAGE])

        out = super().to_standard(raw)
        out["stage"] = raw["stage"].astype("string")
        out["neutral"] = raw["stage"].eq(FINAL)
        # In a two-legged round the API's matchday is the leg.
        two_legged = raw["stage"].isin(TWO_LEGGED_STAGES)
        out["matchday"] = out["matchday"].where(~two_legged, out["matchday"].str.replace("Matchday", "Leg"))
        for column in ("home_extra", "away_extra", "home_penalties", "away_penalties"):
            goals = pd.to_numeric(raw[column], errors="coerce").astype("Int64")
            out[column] = goals.where(out["played"])  # A match still going on has no result.
        return out

    def _check_league_phase(self, league: pd.DataFrame) -> None:
        clubs, each = self.league_phase["clubs"], self.league_phase["matches_per_club"]
        for side in ("home_team", "away_team"):
            counts = league[side].value_counts()
            if len(counts) != clubs or not counts.eq(each // 2).all():
                raise FootballDataOrgError(
                    f"league phase: expected {clubs} clubs with {each // 2} {side.split('_')[0]} matches each, "
                    f"got {len(league)} matches and {len(counts)} clubs"
                )

    def normalise_team_names(self, frame: pd.DataFrame, *, strict: bool = True) -> pd.DataFrame:
        return frame  # Already our names: they came from the club ids.
