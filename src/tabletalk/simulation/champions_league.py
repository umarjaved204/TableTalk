"""Simulating the Champions League: league phase, play-offs, bracket and final.

Rules and assumptions: docs/design/champions-league.md, section 3. Real results are
used wherever there are any, and real ties once they are drawn; the rest is simulated.
Each simulated season draws every club's strength once and keeps it to the final.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

import numpy as np
import pandas as pd

from ..data.loaders.champions_league import FINAL, LEAGUE_STAGE, TWO_LEGGED_STAGES
from ..model.dixon_coles import RHO_BOUNDS, FittedDixonColes
from .uncertainty import draw_parameters, sample_dixon_coles

#: Extra time is 30 minutes, at a third of the 90-minute goal rate.
EXTRA_TIME = 1 / 3

#: Places that meet in the play-offs (Article 19.02), best first.
PLAYOFF_PLACES = {"9-10": ((9, 10), (23, 24)), "11-12": ((11, 12), (21, 22)),
                  "13-14": ((13, 14), (19, 20)), "15-16": ((15, 16), (17, 18))}
#: The bracket (Annex B): the seeded places and the play-off they meet in the last 16.
LAST_16 = {(1, 2): "15-16", (3, 4): "13-14", (5, 6): "11-12", (7, 8): "9-10"}


@dataclass
class ChampionsLeagueResult:
    n_simulations: int
    #: One row per club: chance of each finishing place, columns 1 to 36.
    positions: pd.DataFrame
    #: One row per club: chance of top_8, top_24, round_of_16, quarter_final, semi_final, final, winner.
    chances: pd.DataFrame
    #: One row per club: expected points and the 80% range (low, high).
    points: pd.DataFrame


def rank_league_phase(home, away, home_goals, away_goals, n_clubs: int, rng: np.random.Generator):
    """Places after the league phase, by Article 18.01. Returns (order, points), each (clubs, runs).

    ``home`` and ``away`` hold club numbers, one per match; the goals are (matches, runs).
    ``order[p]`` is the club in place p + 1.
    """
    runs = home_goals.shape[1]
    totals = {name: np.zeros((n_clubs, runs), dtype=int)
              for name in ("points", "difference", "goals", "away_goals", "wins", "away_wins")}
    opponents = np.zeros((n_clubs, n_clubs), dtype=int)
    for h, a, x, y in zip(home, away, home_goals.astype(int), away_goals.astype(int)):
        opponents[h, a] += 1
        opponents[a, h] += 1
        for club, scored, conceded, is_away in ((h, x, y, False), (a, y, x, True)):
            won = scored > conceded
            totals["points"][club] += 3 * won + (scored == conceded)
            totals["difference"][club] += scored - conceded
            totals["goals"][club] += scored
            totals["wins"][club] += won
            if is_away:
                totals["away_goals"][club] += scored
                totals["away_wins"][club] += won
    criteria = [totals[name] for name in ("points", "difference", "goals", "away_goals", "wins", "away_wins")]
    criteria += [opponents @ totals[name] for name in ("points", "difference", "goals")]
    # Then disciplinary points, which we don't have: settled at random.
    order = np.lexsort([rng.random((n_clubs, runs)), *(-c for c in reversed(criteria))], axis=0)
    return order, totals["points"]


class _Season:
    """Every run of one season, side by side. Clubs are numbers; an array has one entry per run."""

    def __init__(self, model: FittedDixonColes, matches: pd.DataFrame, draws: Sequence[dict], runs: int,
                 rng: np.random.Generator):
        league = matches.loc[matches["stage"] == LEAGUE_STAGE]
        self.clubs = sorted(set(league["home_team"]))
        self.number = {club: i for i, club in enumerate(self.clubs)}
        self.matches, self.draws, self.runs, self.rng = matches, draws, runs, rng
        self.used = pd.Series(0, index=matches.index)  # In how many runs each real knockout result counted.
        drawn, n = draw_parameters(model, runs, rng), len(model.teams)
        rated = [model.team_index(club) for club in self.clubs]
        self.attack, self.defence = drawn[:, rated].T, drawn[:, [n + i for i in rated]].T
        self.base, self.home_advantage = drawn[:, 2 * n], drawn[:, 2 * n + 1]
        self.rho = np.clip(drawn[:, 2 * n + 2], *RHO_BOUNDS)

    def rates(self, home, away, neutral: bool = False) -> tuple[np.ndarray, np.ndarray]:
        run = np.arange(self.runs)
        advantage = 0.0 if neutral else self.home_advantage
        return (np.exp(self.base + advantage + self.attack[home, run] - self.defence[away, run]),
                np.exp(self.base + self.attack[away, run] - self.defence[home, run]))

    def league_phase(self) -> tuple[np.ndarray, np.ndarray]:
        league = self.matches.loc[self.matches["stage"] == LEAGUE_STAGE]
        home, away = league["home_team"].map(self.number).to_numpy(), league["away_team"].map(self.number).to_numpy()
        goals = np.empty((2, len(league), self.runs), dtype=int)
        for i, match in enumerate(league.itertuples()):
            if match.played:
                goals[:, i] = [[match.home_goals], [match.away_goals]]
            else:
                goals[:, i] = sample_dixon_coles(*self.rates(home[i], away[i]), self.rho, self.rng)
        return rank_league_phase(home, away, *goals, len(self.clubs), self.rng)

    def meetings(self, stage: str) -> np.ndarray:
        """Which clubs can meet in this round, as far as it is drawn: (clubs, clubs), True or False."""
        by_hand = np.zeros((len(self.clubs),) * 2, dtype=bool)
        for entry in self.draws:
            if entry["stage"] == stage:
                sides = [[self.number[club] for club in entry[side]] for side in ("clubs", "meet")]
                by_hand[np.ix_(*sides)] = by_hand[np.ix_(*reversed(sides))] = True
        out = by_hand.copy()
        for match in self.matches.loc[self.matches["stage"] == stage].itertuples():
            h, a = self.number[match.home_team], self.number[match.away_team]
            if (by_hand[h].any() or by_hand[a].any()) and not by_hand[h, a]:
                raise ValueError(f"{stage}: {match.home_team} v {match.away_team} contradicts knockout_draw.yaml")
            out[h, a] = out[a, h] = True
        return out

    def pair(self, stage: str, seeded: np.ndarray, others: np.ndarray) -> np.ndarray:
        """``others`` (2, runs) in the order they meet ``seeded``: the real draw if known, else by coin flip."""
        possible = self.meetings(stage)
        known = possible[seeded].any(axis=-1)
        meets = possible[seeded[:, None], others[None]]  # (seeded, others, runs)
        if (known & ~meets.any(axis=1)).any():
            raise ValueError(f"{stage}: a drawn tie does not fit the league table and bracket; a person has to look")
        swap = self.rng.random(self.runs) < 0.5
        swap = np.where(known[0], meets[0, 1], np.where(known[1], meets[1, 0], swap))
        return np.where(swap, others[::-1], others)

    def play_tie(self, stage: str, seeded: np.ndarray, other: np.ndarray) -> np.ndarray:
        """Who goes through. The seeded club is at home in the second leg; the final is one neutral match."""
        real = self.matches.loc[self.matches["stage"] == stage]
        # A real tie says who is at home first; in 2024-25 it wasn't always the unseeded club.
        opening = real if stage == FINAL else real.loc[real["matchday"] == "Leg 1"]
        swap = np.isin(seeded, opening["home_team"].map(self.number).to_numpy())
        first = (np.where(swap, seeded, other), np.where(swap, other, seeded))
        legs = [first] if stage == FINAL else [first, first[::-1]]
        lead = np.zeros(self.runs, dtype=int)  # Goals the seeded club is ahead by.
        shootout = np.where(self.rng.random(self.runs) < 0.5, 1, -1)
        for number, (home, away) in enumerate(legs, start=1):
            rates = self.rates(home, away, neutral=stage == FINAL)
            goals = np.array(sample_dixon_coles(*rates, self.rho, self.rng), dtype=int)
            extra = self.rng.poisson(EXTRA_TIME * np.array(rates))
            finished = np.zeros(self.runs, dtype=bool)
            for match in real.loc[real["played"].astype(bool)].itertuples():
                here = (home == self.number[match.home_team]) & (away == self.number[match.away_team])
                goals[:, here] = [[match.home_goals], [match.away_goals]]
                finished |= here
                self.used[match.Index] += here.sum()
                went_on = pd.notna(match.home_extra)
                extra[:, here] = [[match.home_extra], [match.away_extra]] if went_on else 0
                if pd.notna(match.home_penalties):
                    home_won = match.home_penalties > match.away_penalties
                    shootout[here] = np.where((home == seeded) == home_won, 1, -1)[here]
                elif number == len(legs) and here.any():
                    side = np.where(home == seeded, 1, -1)[here]
                    if (lead[here] + side * (goals[0] - goals[1] + extra[0] - extra[1])[here] == 0).any():
                        raise ValueError(f"{stage}: {match.home_team} v {match.away_team} is level with no shoot-out")
            side = np.where(home == seeded, 1, -1)
            lead += side * (goals[0] - goals[1])
            if number == len(legs):
                lead += np.where((lead == 0) | finished, side * (extra[0] - extra[1]), 0)
        return np.where(np.where(lead == 0, shootout, lead) > 0, seeded, other)

    def play_round(self, stage: str, seeded: np.ndarray, others: np.ndarray) -> np.ndarray:
        others = self.pair(stage, seeded, others)
        return np.array([self.play_tie(stage, *tie) for tie in zip(seeded, others)])


def simulate_champions_league(
    model: FittedDixonColes, matches: pd.DataFrame, *, n_simulations: int, seed: int, draws: Sequence[dict] = ()
) -> ChampionsLeagueResult:
    """Play out the season ``n_simulations`` times.

    ``matches`` comes from ``ChampionsLeagueLoader``; ``model`` from ``fit_european`` with
    ``compute_covariance=True`` and must rate all its clubs. ``draws`` (``load_draws``) are the
    meetings entered by hand. What neither shows as drawn is settled by coin flip.
    """
    season = _Season(model, matches, draws, n_simulations, np.random.default_rng(seed))
    order, points = season.league_phase()
    place = lambda pair: order[[p - 1 for p in pair]]  # noqa: E731
    playoffs, last_16, quarters, semis = TWO_LEGGED_STAGES

    qualified = {name: season.play_round(playoffs, place(seeded), place(others))
                 for name, (seeded, others) in PLAYOFF_PLACES.items()}
    winners = {seeded: season.play_round(last_16, place(seeded), qualified[name])
               for seeded, name in LAST_16.items()}
    # A club takes over the seeding of the one it knocks out (19.04), so the pair is what counts.
    top = season.play_round(quarters, winners[(1, 2)], winners[(7, 8)])
    bottom = season.play_round(quarters, winners[(3, 4)], winners[(5, 6)])
    finalists = season.play_round(semis, top, bottom)
    champion = season.play_tie(FINAL, *finalists)

    finished = matches.loc[matches["played"].astype(bool) & (matches["stage"] != LEAGUE_STAGE)]
    ignored = finished.loc[season.used[finished.index] != n_simulations]
    if len(ignored):
        raise ValueError(f"real knockout results not used:\n{ignored[['stage', 'home_team', 'away_team']]}")

    reached = {
        "top_8": order[:8], "top_24": order[:24],
        "round_of_16": np.concatenate((order[:8], *qualified.values())),
        "quarter_final": np.concatenate(list(winners.values())),
        "semi_final": np.concatenate((top, bottom)), "final": finalists, "winner": champion[None],
    }
    n = len(season.clubs)

    def share(clubs: np.ndarray) -> np.ndarray:
        return np.bincount(clubs.ravel(), minlength=n) / n_simulations

    index = pd.Index(season.clubs, name="team")
    low, high = np.percentile(points, [10, 90], axis=1)
    return ChampionsLeagueResult(
        n_simulations=n_simulations,
        positions=pd.DataFrame({p + 1: share(order[p]) for p in range(n)}, index=index),
        chances=pd.DataFrame({name: share(clubs) for name, clubs in reached.items()}, index=index),
        points=pd.DataFrame({"expected": points.mean(axis=1), "low": low, "high": high}, index=index),
    )
