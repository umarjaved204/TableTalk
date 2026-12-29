"""The European match model: domestic ratings, league strengths and European results in one fit.

    European attack  of club c = domestic attack  + league strength + adjustment (attack)
    European defence of club c = domestic defence + league strength + adjustment (defence)

    league strength = b * log(1 + starting score) + c (leagues we don't rate) + own difference

The rest is the domestic Dixon-Coles model, with its own goal rate, home advantage and
rho fitted on European matches only. Domestic ratings are read, never changed. The
reasons and the assumptions: docs/design/champions-league.md, section 2.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from scipy.optimize import minimize

from ..data.european import FITTED_SEASONS_BEFORE, league_starting_scores
from ..data.seasons import Season
from .dixon_coles import RHO_BOUNDS, FittedDixonColes, _FitData, _negative_log_posterior, decay_weights

#: Standard deviation of the weak prior on ``b`` and ``c``.
TREND_SD = 1.0


@dataclass(frozen=True)
class EuropeanSettings:
    """The three numbers chosen by rule T1 on the tuning seasons."""

    half_life_days: float
    league_sd: float
    unrated_club_sd: float


@dataclass
class EuropeanFit:
    model: FittedDixonColes
    league_strength: pd.Series      # country -> strength, on the log-goals scale
    starting_scores: pd.Series


def relative_ratings(fit: FittedDixonColes, season_teams: list[str]) -> pd.DataFrame:
    """Every club's rating against the season's average club, with its standard error."""
    n = len(fit.teams)
    members = [fit.team_index(team) for team in season_teams]
    # Row i of `relative` turns the ratings into club i's rating minus the members' average.
    relative = np.eye(n)
    relative[:, members] -= 1.0 / len(members)
    out = pd.DataFrame(index=pd.Index(fit.teams, name="team"))
    for name, values, start in (("attack", fit.attack, 0), ("defence", fit.defence, n)):
        block = fit.covariance[start : start + n, start : start + n]
        out[name] = relative @ values
        out[f"{name}_sd"] = np.sqrt(np.einsum("ij,jk,ik->i", relative, block, relative))
    return out


def european_window(history: pd.DataFrame, season: str, before: pd.Timestamp) -> pd.DataFrame:
    """The matches the model learns from: this season and the three before it, up to ``before``."""
    start = Season.parse(season).start_year
    seasons = [Season(year).label for year in range(start - FITTED_SEASONS_BEFORE, start + 1)]
    return history.loc[history["season"].isin(seasons) & (history["date"] < before)]


def fit_european(
    history: pd.DataFrame,
    domestic: pd.DataFrame,
    fixtures: pd.DataFrame,
    *,
    season: str,
    as_of: pd.Timestamp,
    settings: EuropeanSettings,
    rated_countries: set[str],
    compute_covariance: bool = False,
) -> EuropeanFit:
    """Fit on European matches before ``as_of``.

    Args:
        history: 90-minute results, in the layout of ``configs/european/history.csv``.
        domestic: :func:`relative_ratings` of all our leagues, stacked, as of the same date.
        fixtures: the matches to forecast. Only their clubs and countries are read, so
            that a club with no European match yet still gets a rating.
        rated_countries: the countries whose leagues we rate.
        compute_covariance: also estimate how uncertain the ratings are, to simulate with.
    """
    train = european_window(history, season, as_of)
    both = pd.concat([train, fixtures])
    country = pd.concat([both.set_index("home_team")["home_country"], both.set_index("away_team")["away_country"]])
    country = country[~country.index.duplicated()].sort_index()
    clubs, countries = list(country.index), sorted(set(country))
    index = {club: i for i, club in enumerate(clubs)}
    league = country.map({name: i for i, name in enumerate(countries)}).to_numpy()
    n, k = len(clubs), len(countries)

    scores = league_starting_scores(history, season).reindex(countries).fillna(0.0)
    trend = np.log1p(scores.to_numpy())
    trend = trend - trend.mean()
    unrated = np.array([float(name not in rated_countries) for name in countries])

    rating = domestic.reindex(clubs)
    known = rating["attack"].notna().to_numpy()
    start = rating[["attack", "defence"]].fillna(0.0).to_numpy().T
    spread = np.where(known, rating[["attack_sd", "defence_sd"]].to_numpy().T, settings.unrated_club_sd)

    age = (as_of - train["date"]).dt.days.to_numpy(dtype=float)
    data = _FitData(
        home=train["home_team"].map(index).to_numpy(dtype=int),
        away=train["away_team"].map(index).to_numpy(dtype=int),
        home_goals=train["home_goals"].to_numpy(dtype=float),
        away_goals=train["away_goals"].to_numpy(dtype=float),
        home_flag=(~train["neutral"].astype(bool)).to_numpy(dtype=float),
        division=np.zeros(len(train), dtype=int),
        weights=decay_weights(age, settings.half_life_days),
        n_teams=n, n_offsets=0,
        # The priors here are on the parts of a rating, not on the rating: switch these off.
        prior_attack=np.zeros(n), prior_defence=np.zeros(n), prior_sd=np.full(n, np.inf),
    )

    # theta = [attack adjustment (n) | defence adjustment (n) | league difference (k) | b | c | goal rate, home, rho]
    # The first 2n + k + 2 are in units of their prior's standard deviation, so that prior is N(0, 1).
    size = 2 * n + k + 2

    def strengths(theta: np.ndarray) -> np.ndarray:
        difference, (b, c) = theta[2 * n : 2 * n + k], theta[2 * n + k : size]
        return settings.league_sd * difference + TREND_SD * (b * trend + c * unrated)

    def ratings(theta: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        level = strengths(theta)[league]
        return (start[0] + level + spread[0] * theta[:n], start[1] + level + spread[1] * theta[n : 2 * n])

    def objective(theta: np.ndarray) -> tuple[float, np.ndarray]:
        value, inner = _negative_log_posterior(np.concatenate((*ratings(theta), theta[size:])), data)
        grad_attack, grad_defence = inner[:n], inner[n : 2 * n]
        by_league = np.bincount(league, grad_attack + grad_defence, k)
        grad = np.concatenate((
            spread[0] * grad_attack, spread[1] * grad_defence, settings.league_sd * by_league,
            [TREND_SD * by_league @ trend, TREND_SD * by_league @ unrated], inner[2 * n :],
        ))
        grad[:size] += theta[:size]
        return value + 0.5 * float(theta[:size] @ theta[:size]), grad

    mean_goals = np.average((data.home_goals + data.away_goals) / 2, weights=data.weights)
    result = minimize(
        objective, np.concatenate((np.zeros(size), [np.log(mean_goals), 0.2, 0.0])), jac=True, method="L-BFGS-B",
        bounds=[(None, None)] * (size + 2) + [RHO_BOUNDS],
        options={"maxiter": 10_000, "maxfun": 20_000, "ftol": 1e-12, "gtol": 1e-7},
    )
    attack, defence = ratings(result.x)
    intercept, home_advantage, rho = result.x[size:]

    covariance = None
    if compute_covariance:
        # As dixon_coles.parameter_covariance, then carried over from theta to the ratings, which are linear in it.
        step = 1e-5 * np.eye(size + 3)
        hessian = np.array([(objective(result.x + h)[1] - objective(result.x - h)[1]) / 2e-5 for h in step])
        level = np.zeros((n, size + 3))
        level[np.arange(n), 2 * n + league] = settings.league_sd
        level[:, 2 * n + k], level[:, 2 * n + k + 1] = TREND_SD * trend[league], TREND_SD * unrated[league]
        to_ratings = np.vstack((level, level, np.eye(size + 3)[size:]))
        to_ratings[np.arange(2 * n), np.arange(2 * n)] += spread.ravel()
        covariance = to_ratings @ np.linalg.inv((hessian + hessian.T) / 2) @ to_ratings.T

    model = FittedDixonColes(
        teams=tuple(clubs), attack=attack, defence=defence,
        intercept=float(intercept), home_advantage=float(home_advantage), rho=float(rho),
        division_offsets={}, base_division="european", as_of=as_of, half_life_days=settings.half_life_days,
        max_goals=10, n_matches=len(train), effective_matches=float(data.weights.sum()),
        objective=float(result.fun), converged=bool(result.success), optimiser_message=str(result.message),
        covariance=covariance,
    )
    return EuropeanFit(model, pd.Series(strengths(result.x), index=countries), scores)
