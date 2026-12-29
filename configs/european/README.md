# European data and settings

| File | What it is |
|---|---|
| `champions_league.yaml` | This season's settings and clubs |
| `knockout_draw.yaml` | Knockout draws entered by hand while the source is slow to list them. Normally empty. Changed only through a reviewed pull request ([how](../../docs/runbook.md#entering-a-knockout-draw-by-hand)) |
| `history.csv` | Results after 90 minutes: Champions League, Europa League and Conference League, with qualifiers, from 2010-11. Built once by `scripts/build_european_history.py`; never edited by hand |
| `aliases.yaml` | Seven extra club spellings that script needs |

## Sources of history.csv

- [schochastics/football-data](https://github.com/schochastics/football-data), commit `6ba5e7e`,
  [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/).
- [openfootball/champions-league](https://github.com/openfootball/champions-league), commit `abfaedd`, CC0 1.0.

Changes made: the two were joined, club names unified, scores cut back to 90 minutes, and duplicates
and awarded or cancelled matches removed. The `source` column says where each score came from.

## Known limits

- No Europa or Conference League after August 2025, and no qualifiers of 2026-27.
- Matches that went to extra time are missing where openfootball doesn't have the 90-minute score.
- A few scores may still include extra time, mostly 2023-24 qualifiers, where neither source says so.
- Matches awarded in a committee room are only known, and removed, where openfootball marks them.
- Qualifying or main phase is worked out from the date where openfootball doesn't cover the match.
- `neutral` is true for finals only.
