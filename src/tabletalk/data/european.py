"""European club results, and the settings of the Champions League model.

``configs/european/`` holds a frozen history of 90-minute scores (built once by
``scripts/build_european_history.py``) and one settings file. Clubs of our five
leagues have the same names as in the domestic data; every other club is
"Name (Country)".
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd
import yaml

from ..paths import CONFIG_DIR
from .schema import SchemaError
from .seasons import Season

#: The competition's id, in its settings file, the lock log and the published files.
CHAMPIONS_LEAGUE = "champions_league"

EUROPEAN_CONFIG_DIR = CONFIG_DIR / "european"
HISTORY_FILE = EUROPEAN_CONFIG_DIR / "history.csv"
CHAMPIONS_LEAGUE_FILE = EUROPEAN_CONFIG_DIR / "champions_league.yaml"
DRAW_FILE = EUROPEAN_CONFIG_DIR / "knockout_draw.yaml"

HISTORY_COLUMNS = (
    "date", "season", "competition", "phase", "home_team", "away_team",
    "home_country", "away_country", "home_goals", "away_goals", "neutral", "source",
)

#: The model learns from a season and the three before it; the starting guess
#: uses the five before those, so no match counts twice.
FITTED_SEASONS_BEFORE = 3
GUESS_SEASONS = 5
MIN_GUESS_SEASONS = 2


def load_champions_league_config(path: Path | None = None) -> dict:
    return yaml.safe_load((path or CHAMPIONS_LEAGUE_FILE).read_text(encoding="utf-8"))


def load_history(path: Path | None = None) -> pd.DataFrame:
    """The frozen European results, oldest first."""
    history = pd.read_csv(path or HISTORY_FILE, parse_dates=["date"], encoding="utf-8")
    if tuple(history.columns) != HISTORY_COLUMNS or history.isna().any(axis=None):
        raise SchemaError(f"{path or HISTORY_FILE}: unexpected columns or empty cells")
    return history


def league_starting_scores(history: pd.DataFrame, season: str) -> pd.Series:
    """How well each country's clubs did in Europe before the seasons the model learns from.

    A coefficient-style score, not the UEFA coefficient: 2 points for a win and
    1 for a draw after 90 minutes, half that in qualifying, divided by the
    country's clubs that season; then the average over the seasons it took part in.
    """
    last = Season.parse(season).start_year - FITTED_SEASONS_BEFORE - 1
    seasons = [Season(year).label for year in range(last - GUESS_SEASONS + 1, last + 1)]
    past = history.loc[history["season"].isin(seasons)]
    if past["season"].nunique() < MIN_GUESS_SEASONS:
        raise ValueError(f"{season}: fewer than {MIN_GUESS_SEASONS} earlier seasons for a starting guess")
    weight = past["phase"].map({"main": 1.0, "qualifying": 0.5})
    margin = past["home_goals"] - past["away_goals"]
    sides = pd.concat([
        pd.DataFrame({"season": past["season"], "country": past[f"{side}_country"], "club": past[f"{side}_team"],
                      "points": weight * ((sign * margin > 0) * 2 + (margin == 0) * 1)})
        for side, sign in (("home", 1), ("away", -1))
    ])
    by_season = sides.groupby(["season", "country"]).agg(points=("points", "sum"), clubs=("club", "nunique"))
    return (by_season["points"] / by_season["clubs"]).groupby("country").mean().sort_values(ascending=False)
