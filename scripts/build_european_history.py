"""Build configs/european/history.csv, the European results the Champions League model learns from.

    pip install pyarrow        # to read one source; not a project dependency
    python scripts/build_european_history.py

Run by hand, not nightly: the output is committed. Two free sources, pinned to a
commit so a rebuild gives the same file (credit and licences: configs/european/README.md):

- schochastics/football-data: all three competitions with qualifiers, from 2010-11
  to 18 Sep 2025. Its scores include extra time, and from 2023-24 it no longer
  says which ones do.
- openfootball/champions-league: fewer seasons, but states the 90-minute score,
  and has the whole 2025-26 Champions League.

Rules (docs/design/champions-league.md, section 1.2): scores are after 90 minutes.
Where both have a match, openfootball's score is used. Otherwise a match marked as
extra time or penalties is dropped, because its 90-minute score is unknown. Awarded
and cancelled matches are dropped. Anything unexpected stops the script.
"""

from __future__ import annotations

import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from tabletalk.data.european import EUROPEAN_CONFIG_DIR, HISTORY_COLUMNS, HISTORY_FILE  # noqa: E402
from tabletalk.data.normalise import TeamNameNormaliser, default_normaliser, fingerprint  # noqa: E402
from tabletalk.paths import RAW_DATA_DIR, ensure_dir  # noqa: E402

RAW = RAW_DATA_DIR / "european_history"
SCHOCHASTICS = (
    "https://raw.githubusercontent.com/schochastics/football-data/"
    "6ba5e7e8f8657b6ccdeb0e89778765423f8d5aaf/data/results/games.parquet"
)
OPENFOOTBALL = (
    "https://raw.githubusercontent.com/openfootball/champions-league/"
    "abfaeddc2ee3d14f99ecc163c9ddb46cb4d67cef"
)
#: openfootball's files: name -> (competition, first and last season it has).
OPENFOOTBALL_FILES = {
    "cl": ("CL", 2011, 2025), "clq": ("CL", 2024, 2025),
    "el": ("EL", 2020, 2024), "elq": ("EL", 2024, 2025),
    "conf": ("ECL", 2021, 2024), "confq": ("ECL", 2024, 2025),
}
COMPETITIONS = {"UEFA CL": "CL", "UEFA EL": "EL", "UEFA CONF L": "ECL"}

FIRST_DAY = pd.Timestamp("2010-06-15")
OUR_COUNTRIES = {"England", "Spain", "Italy", "Germany", "France"}

#: openfootball's country codes, as this file names the countries.
COUNTRY = dict(
    pair.split("=") for pair in (
        "ALB=Albania AND=Andorra ARM=Armenia AUT=Austria AZE=Azerbaijan BEL=Belgium BIH=Bosnia_Herzegovina "
        "BLR=Belarus BUL=Bulgaria CRO=Croatia CYP=Cyprus CZE=Czech_Republic DEN=Denmark ENG=England ESP=Spain "
        "EST=Estonia FIN=Finland FRA=France FRO=Faroe_Islands GEO=Georgia GER=Germany GIB=Gibraltar GRE=Greece "
        "HUN=Hungary IRL=Ireland ISL=Iceland ISR=Israel ITA=Italy KAZ=Kazakhstan KOS=Kosovo LIE=Liechtenstein "
        "LTU=Lithuania LUX=Luxembourg LVA=Latvia MCO=France MDA=Moldova MKD=North_Macedonia MLT=Malta MNE=Montenegro "
        "NED=Netherlands NIR=Northern_Ireland NOR=Norway POL=Poland POR=Portugal ROU=Romania RUS=Russia "
        "SCO=Scotland SMR=San_Marino SRB=Serbia SUI=Switzerland SVK=Slovakia SVN=Slovenia SWE=Sweden TUR=Turkey "
        "UKR=Ukraine WAL=Wales"
    ).split()
)
COUNTRY = {code: name.replace("_", " ") for code, name in COUNTRY.items()}

#: Clubs whose identifier in schochastics is wrong or missing: identifier -> (name, country).
#: A club counts for the country whose league it plays in.
CLUB_FIXES = {
    "Swansea City (Wales)": ("Swansea City", "England"),
    "Derry City (Northern Ireland)": ("Derry City", "Ireland"),
    " ()": ("Spaeri", "Georgia"),
    "Corvinul (Hungary)": ("Corvinul Hunedoara", "Romania"),
}


def season_start(date: pd.Timestamp) -> int:
    """The first qualifiers are in late June; the latest final so far was on 10 June."""
    return date.year if (date.month, date.day) >= (6, 15) else date.year - 1


def label(start: int) -> str:
    return f"{start}-{(start + 1) % 100:02d}"


# ---------------------------------------------------------------------------
# Reading the sources
# ---------------------------------------------------------------------------


def download(url: str, path: Path) -> Path:
    if not path.exists():
        print("downloading", url)
        response = requests.get(url, timeout=120)
        response.raise_for_status()
        ensure_dir(path.parent)
        path.write_bytes(response.content)
    return path


def read_schochastics() -> pd.DataFrame:
    raw = pd.read_parquet(download(SCHOCHASTICS, RAW / "games.parquet"))
    raw = raw.loc[raw["competition"].isin(COMPETITIONS)].copy()
    raw["date"] = pd.to_datetime(raw["date"])
    raw = raw.loc[raw["date"] >= FIRST_DAY]
    key = ["date", "home_ident", "away_ident"]
    repeated = raw.duplicated(key)
    assert (repeated == raw.duplicated([*key, "gh", "ga"])).all(), "a repeated match has two scores"
    print(f"schochastics: {len(raw)} rows, {repeated.sum()} duplicates removed")
    raw = raw.loc[~repeated]

    ours, extra = default_normaliser(), TeamNameNormaliser.from_file(EUROPEAN_CONFIG_DIR / "aliases.yaml")

    def club(ident: str, slug: str) -> tuple[str, str]:
        name, country = CLUB_FIXES.get(ident) or (
            ident.rsplit(" (", 1)[0], slug.replace("ireland-republic", "ireland").replace("-", " ").title()
        )
        if country in OUR_COUNTRIES:
            return ours.get(name) or extra.normalise(name), country
        assert country in COUNTRY.values(), f"{ident}: unknown country {country!r}"
        return f"{name} ({country})", country

    home = [club(i, c) for i, c in zip(raw["home_ident"], raw["home_country"])]
    away = [club(i, c) for i, c in zip(raw["away_ident"], raw["away_country"])]
    return pd.DataFrame({
        "date": raw["date"].to_numpy(),
        "competition": raw["competition"].map(COMPETITIONS).to_numpy(),
        "home_team": [n for n, _ in home], "away_team": [n for n, _ in away],
        "home_country": [c for _, c in home], "away_country": [c for _, c in away],
        "home_goals": raw["gh"].astype(int).to_numpy(), "away_goals": raw["ga"].astype(int).to_numpy(),
        "normal_time": raw["full_time"].eq("F").to_numpy(),
    })


DAY = re.compile(r"\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\w{3}) (\d+)(?: (\d{4}))?$")
MATCH = re.compile(r"\s*(?:\d\d:\d\d)?\s*(.+?) \((\w{3})\)\s+v (.+?) \((\w{3})\)\s+(.+)$")
SCORE = re.compile(r"(\d+)-(\d+)(?: \(\d+-\d+\))?$")
#: "5-6 pen. 1-2 a.e.t. (0-1, 0-0)": the first score in the brackets is after 90 minutes.
#: "0-0 a.e.t. (0-0)" gives one, always 0-0: the half-time score of a match goalless at 90
#: minutes is left out, as it is in "0-0" without extra time.
AFTER_EXTRA_TIME = re.compile(r"(?:\d+-\d+ pen\. )?\d+-\d+ a\.e\.t\. \((?:(\d+)-(\d+), \d+-\d+|(0)-(0))\)$")
NOT_PLAYED = re.compile(r"(?:\d+-\d+\s+)?\[(?:awarded|cancelled)\]$")


def parse_openfootball(text: str, competition: str, start: int, qualifying: bool) -> list[dict]:
    rows, day = [], None
    for line in text.splitlines():
        if match := DAY.match(line.rstrip()):
            month, number, year = match.groups()
            if year is None:  # Only the first date has a year: July to December is the first one.
                month_number = pd.Timestamp(f"1 {month} 2000").month
                year = start if month_number >= 7 and not (start == 2019 and month_number == 8) else start + 1
            day = pd.Timestamp(f"{number} {month} {year}")
        elif match := MATCH.match(line.rstrip()):
            home, home_code, away, away_code, score = match.groups()
            score = score.strip()
            if NOT_PLAYED.match(score):
                goals = None
            elif found := SCORE.match(score) or AFTER_EXTRA_TIME.match(score):
                goals = tuple(int(g) for g in found.groups() if g is not None)
            else:
                raise ValueError(f"{competition} {start}: cannot read the score in {line!r}")
            rows.append({
                "date": day, "competition": competition, "start": start, "qualifying": qualifying,
                "home": (home, COUNTRY[home_code]), "away": (away, COUNTRY[away_code]), "goals": goals,
            })
        elif " v " in line:
            raise ValueError(f"{competition} {start}: cannot read {line!r}")
    return rows


def read_openfootball() -> list[dict]:
    rows = []
    for name, (competition, first, last) in OPENFOOTBALL_FILES.items():
        for start in range(first, last + 1):
            path = download(f"{OPENFOOTBALL}/{label(start)}/{name}.txt", RAW / f"{label(start)}-{name}.txt")
            rows += parse_openfootball(path.read_text(encoding="utf-8"), competition, start, name.endswith("q"))
    return rows


# ---------------------------------------------------------------------------
# Joining them
# ---------------------------------------------------------------------------


def match_clubs(base: pd.DataFrame, extra: list[dict]) -> dict[tuple[str, str], str]:
    """openfootball's (name, country) -> our name, found from shared date, countries and score.

    Beats 380 hand-written aliases: two spellings are the same club when their
    matches are. Pairs whose names share no word are printed for a person to read.
    """
    by_day = defaultdict(list)
    for row in base.itertuples():
        by_day[(row.date, row.home_country, row.away_country)].append(row)
    votes: dict[tuple[str, str], Counter] = defaultdict(Counter)
    for match in extra:
        for row in by_day[(match["date"], match["home"][1], match["away"][1])]:
            if (row.home_goals, row.away_goals) == match["goals"]:
                votes[match["home"]][row.home_team] += 1
                votes[match["away"]][row.away_team] += 1
    found, owner = {}, {}
    for club in sorted({match[side] for match in extra for side in ("home", "away")}):
        ranked = votes[club].most_common(2)
        assert ranked and (len(ranked) == 1 or ranked[0][1] > ranked[1][1]), f"no clear match for {club}: {ranked}"
        found[club] = ranked[0][0]
        if not set(fingerprint(club[0]).split()) & set(fingerprint(ranked[0][0]).split()):
            print(f"  different names, same matches: {club[0]} = {ranked[0][0]} ({ranked[0][1]} matches)")
        owner.setdefault(found[club], set()).add(club[0])
    for ours, names in sorted(owner.items()):
        if len(names) > 1:
            print(f"  several spellings: {ours} = {', '.join(sorted(names))}")
    return found


def phase_and_season(row) -> tuple[str, int]:
    """schochastics has no rounds, but qualifying always ends before the main phase starts."""
    start = season_start(row.date)
    # 2019-20 finished in August 2020, while 2020-21 was already qualifying. The Champions League
    # is settled by openfootball's list; the Europa League ran to 17 August, then its final.
    if row.competition == "EL" and row.date.year == 2020 and row.date.month == 8:
        if row.date.day <= 17 or {row.home_team, row.away_team} == {"Sevilla", "Inter Milan"}:
            return "main", 2019
    main_from = pd.Timestamp(year=start, month=10 if start == 2020 else 9, day=10)
    return ("main" if row.date >= main_from else "qualifying"), start


def build() -> pd.DataFrame:
    base, extra = read_schochastics(), read_openfootball()
    print(f"openfootball: {len(extra)} matches")
    names = match_clubs(base, extra)
    where = {(row.date, row.home_team, row.away_team): row.Index for row in base.itertuples()}
    base["source"] = "schochastics"
    base[["phase", "start"]] = [phase_and_season(row) for row in base.itertuples()]
    last_day = base["date"].max()

    drop, added, counts, unpaired = [], [], Counter(), []
    for match in extra:
        home, away = names[match["home"]], names[match["away"]]
        index = where.get((match["date"], home, away))
        phase = "qualifying" if match["qualifying"] else "main"
        if index is None:
            counts["only in openfootball" + (" (after schochastics ends)" if match["date"] > last_day else "")] += 1
            if match["date"] <= last_day:
                unpaired.append((match["date"].date(), home, away, match["goals"]))
            if match["goals"]:
                added.append({
                    "date": match["date"], "competition": match["competition"], "home_team": home, "away_team": away,
                    "home_country": match["home"][1], "away_country": match["away"][1],
                    "home_goals": match["goals"][0], "away_goals": match["goals"][1], "normal_time": True,
                    "source": "openfootball", "phase": phase, "start": match["start"],
                })
            continue
        old = base.loc[index]
        counts["in both"] += 1
        if old["competition"] != match["competition"]:
            raise ValueError(f"competition differs: {match} / {old.to_dict()}")
        if match["goals"] is None:
            counts["  awarded or cancelled, dropped"] += 1
            drop.append(index)
            continue
        if (old["home_goals"], old["away_goals"]) != match["goals"]:
            counts["  score differs, marked extra time" if not old["normal_time"] else "  score differs, unmarked"] += 1
            if old["normal_time"]:
                print("  90-minute score taken from openfootball:", match["date"].date(), home, away,
                      f"{old['home_goals']}-{old['away_goals']} -> {match['goals'][0]}-{match['goals'][1]}")
        base.loc[index, ["home_goals", "away_goals", "normal_time", "source", "phase", "start"]] = [
            *match["goals"], True, "openfootball", phase, match["start"]
        ]
    print("\n".join(f"{name}: {count}" for name, count in counts.items()))
    print("only in openfootball although schochastics covers the date:", *unpaired, sep="\n  ")

    everything = pd.concat([base.drop(index=drop), pd.DataFrame(added)], ignore_index=True)
    print("matches per season, before dropping extra time\n",
          everything.groupby(["phase", "competition", "start"]).size().unstack([0, 1]).to_string())
    out = everything.loc[everything["normal_time"].astype(bool)].copy()
    print(f"dropped, 90-minute score unknown: {len(everything) - len(out)}")
    out["season"] = out["start"].astype(int).map(label)
    main = everything.loc[everything["phase"] == "main"]
    finals = set(main.loc[main.groupby(["competition", "start"])["date"].idxmax()].index)
    out["neutral"] = [index in finals for index in out.index]
    return out.sort_values(["date", "competition", "home_team"])[list(HISTORY_COLUMNS)]


if __name__ == "__main__":
    history = build()
    history.to_csv(HISTORY_FILE, index=False, lineterminator="\n", date_format="%Y-%m-%d")
    clubs = set(history["home_team"]) | set(history["away_team"])
    print(f"wrote {len(history)} matches, {len(clubs)} clubs to {HISTORY_FILE.relative_to(ROOT)}")
