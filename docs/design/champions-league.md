# Champions League 2026-27: design

Step 0, written 29 Dec 2026. Investigation and design only: no code, workflow, contract, site or
data-branch change was made, and **no forecast has been tested yet**. The decision rules in
[section 4](#4-backtest-rules-fixed-before-any-test) are fixed by merging this file before the
first test runs.

**Amended 29 Dec 2026, before any forecast was tested:** decisions D1-D6 recorded, the API's real
answers added, the no-look-ahead rule made stricter ([4.1a](#41a-no-look-ahead)), and the search for
missing European results written up. The amended file must also be merged before the first test runs.

**Backtest result, 29 Dec 2026: P1 to P4 pass.** Form and head-to-head stay out. **P5 passes too**, checked
when the daily step was built. Numbers: [results](../results.md#the-champions-league).

**Deadline:** built and merged by 3 Jan 2027. The first match it can predict is on 19 Jan 2027.
**Budget:** $0.

## Summary

- Matches come from football-data.org (already in use): **one extra API call a night**.
- History comes from two free datasets, merged once and committed as a frozen file. The nightly run
  never downloads it.
- A new, separate European model takes each club's domestic rating **as an input**, adds one
  strength number per league, and updates both with European results. It never writes back, so
  domestic forecasts cannot move.
- The Champions League runs as its own workflow step after the domestic update has finished writing.
  If it crashes, hangs or fails a check, the domestic files are already on disk and still publish.
- If the backtest fails its rules, nothing ships.

### What is verified and what is not

| Claim | Status |
|---|---|
| Format, tiebreakers and bracket | Read in UEFA's 2026/27 regulations |
| The 36 clubs, matchdays 7 and 8 | Confirmed by the API's answers, 29 Dec 2026 |
| Knockout dates | Read on Wikipedia, 29 Dec 2026. The API doesn't list knockout matches yet |
| History coverage and score agreement | Measured on the downloaded files |
| Champions League is in the free plan, code `CL` | Confirmed: our free key returns it, including 2025-26 |
| Stage names, team ids, standings shape | Confirmed. See [what the probe showed](#what-the-probe-showed) |
| How soon the API lists knockout ties after a draw | **Not verified.** It can only be seen after the 29 Jan draw |

## 1. Data

### 1.1 Current season: football-data.org

| Question | Answer |
|---|---|
| Matches | `/v4/competitions/CL/matches?season=2026`: fixtures, results, UTC kick-off times, status and stage in one response |
| Standings | `/v4/competitions/CL/standings`: not needed nightly. We work the table out from results, as we do for the leagues |
| Teams | `/v4/competitions/CL/teams`: needed once, to map ids. Not nightly |
| Extra calls per night | **1** (five today, six after). At most 4 more a day if every scheduled try runs. The limit is 10 a minute |
| Scores | Delayed on the free plan, which doesn't matter for a nightly run |
| Remaining league phase | Matchday 7 on 19-20 Jan and matchday 8 on 27 Jan: 36 matches |
| Knockout draw | Play-off draw 29 Jan, last-16 draw 26 Feb. How soon the API lists the ties is unknown |
| Past seasons on the free plan | 2025-26 is available in full. Older seasons were not tried, and the design does not need them |

**Trap: the API's `fullTime` score includes extra time and penalties.** Confirmed on real data: the
2026 final was 1-1, went to penalties, and has `fullTime` 5-4. Our existing loader reads
`fullTime`, which is right for leagues and wrong here. The Champions League loader must read
`regularTime` whenever `duration` is not `REGULAR`, and keep extra time and penalties separately to
decide who went through.

**Other loader rules.** Knockout matches with no teams yet are skipped, not treated as errors. The
league phase must have exactly 144 matches and 36 clubs, 8 matches each, or the run stops. An
unknown stage or status also stops it.

**Team ids match our clubs.** All 21 ids from our own domestic files (1.4) appear in the API's
Champions League list, and the other 15 clubs each have an id. We match on id, not name.

#### What the probe showed

Run by the owner on 29 Dec 2026. The raw answers are in a git-ignored folder.

| Question | Answer |
|---|---|
| Stage names | `LEAGUE_STAGE`, `PLAYOFFS`, `LAST_16`, `QUARTER_FINALS`, `SEMI_FINALS`, `FINAL` |
| Legs | In two-legged rounds `matchday` is the leg, 1 or 2. It is empty for the final |
| 2026-27 | 144 league-phase matches, 36 clubs, 4 home and 4 away each. 108 finished; the other 36 are dated 19, 20 and 27 Jan |
| Knockout matches before the draw | Not listed at all, so there are no empty ties to skip today. The rule for matches with no teams stays |
| Table | The API's order after matchday 6 equals ours, worked out from results with tiebreakers a to e |
| 2025-26 | All 189 matches. Two ended in extra time and one on penalties |
| 90-minute scores, 2025-26 | All 189 agree with openfootball, matched by date and score |
| `winner` | The winner of that match, not of the tie. Juventus are the "winner" of a second leg after which Galatasaray went through. We work out who goes through from both legs |

#### How to repeat the probe

It saves the raw answers in a git-ignored folder and never prints the key. It makes four calls.

```powershell
$dir = "data/raw/football_data_org_probe"
New-Item -ItemType Directory -Force $dir | Out-Null
$h = @{ "X-Auth-Token" = $env:FOOTBALL_DATA_API_KEY }
$base = "https://api.football-data.org/v4/competitions/CL"
foreach ($p in @(@("matches?season=2026","matches"), @("standings?season=2026","standings"), @("teams?season=2026","teams"), @("matches?season=2025","matches-2025"))) {
  try { Invoke-WebRequest "$base/$($p[0])" -Headers $h -UseBasicParsing -OutFile "$dir/$($p[1]).json"; "$($p[1]): saved" }
  catch { "$($p[1]): $($_.Exception.Message)" }
}
```

### 1.2 History for the backtest and league strength

| Source | Licence | Coverage from 2010-11 | Verdict |
|---|---|---|---|
| [schochastics/football-data](https://github.com/schochastics/football-data) | ODC Attribution (stated in its README; no licence file) | All three competitions **with qualifiers**, to 18 Sep 2025 | **Main source** |
| [openfootball/champions-league](https://github.com/openfootball/champions-league) | CC0 | Champions League 2011-12 to 2025-26 complete. Europa League from 2020-21 and Conference League from 2021-22, both to 2024-25. Qualifiers for 2024-25 and 2025-26 only | **Second source**: 90-minute scores, and the 2025-26 Champions League |
| football-data.org | Existing free key | Champions League 2025-26 confirmed | Current season, and a check on 2025-26 |
| UEFA.com, Wikipedia tables | Terms not checked / share-alike | Full | Not used as data |

**Recommendation: use both free datasets, merged.** Neither is enough alone. openfootball lacks the
2010s Europa League, which holds much of the evidence between leagues. schochastics stops in
September 2025.

**Quality, measured:**

- **Measured again while building the file (29 Dec):** of 4,246 openfootball matches, 171 fall after the
  other dataset ends. Of the rest, 4,072 pair up on the same day and between the same clubs, and only 3 do
  not: two cancelled and one awarded. The 23 left over in the first count were spelling differences.
- 58 of the paired scores differ. In each case openfootball gives a match that went to extra time, and its
  90-minute score is used.
- The two may share an upstream source, so agreement shows consistency, not independent proof.
- schochastics has 43 duplicate rows, 3 with a missing club name and 89 with a blank country code
  (the country is still in the club's identifier). All can be cleaned by rule.
- **Its scores include extra time.** It marks such matches up to 2022-23, then marks none from
  2023-24 on. Rule: use openfootball's 90-minute score where there is one; otherwise drop matches
  marked as extra time or penalties. Some unmarked ones will remain in the 2023-24 qualifiers.
- Four awarded matches (not decided on the pitch) are marked in openfootball. They are excluded.
- schochastics does not say where its results were first collected. Its licence allows our use with
  credit, but I can't check the origin.

**Known gap: the Europa and Conference League since the August 2025 qualifiers.** Checked on 29 Dec 2026:

| Source | 2025-26 after August | 2026-27 |
|---|---|---|
| openfootball `champions-league` | Champions League only. The Europa and Conference League files stop with the qualifiers, on 28 Aug 2025 | No folder yet |
| openfootball's other repositories (`europe`, `football.json`, `leagues`, `world`, `world.more`, `club-worldcup` and others) | Domestic leagues, national teams or the Club World Cup. None has these competitions | The same |
| schochastics | Stops on 28 Aug 2025 for these two, 18 Sep for the Champions League | None |
| [OpenLigaDB](https://www.openligadb.de/lizenz) (free, no key, entered by volunteers) | A Europa League knockout list of 17 matches without results. No Conference League | **Complete so far:** 108 Europa League and 108 Conference League matches with results |
| Web search for an open dataset | None found | None found |

**Nothing free that we found fills the 2025-26 gap, so it is a known limitation and goes on the
methodology page (section 6).** Clubs that spent last season in those competitions (Roma, Aston
Villa, Real Betis, Porto, Fenerbahçe and others) are rated on older European evidence plus this
season's Champions League. The backtest's last season has the same gap. The 2026-27 qualifiers of all
three competitions are missing too: the API lists the Champions League from the league phase on.

**OpenLigaDB is not used in v1.** It looks reliable: its 108 Champions League results this season all
agree with football-data.org by kick-off time and score. But it would not help the clubs above,
because none of this season's 36 plays in the other two competitions; it would only sharpen this
season's league strengths. It would also need about 70 more club names matched, and its licence (ODbL)
requires a published database built from it to carry the same licence. It is a post-launch option.

**Names.** Our alias file already resolves 84 of the 91 clubs from our five countries in
schochastics; 7 need an alias (such as `Olympique Lyon`), and openfootball needs 4. Clubs from other
countries keep the dataset's own "Name (Country)" identifier, so there is no need for 600 aliases.
New aliases go in a separate European file, because editing `team_aliases.yaml` would change every
domestic snapshot's `config_hash`. Monaco, coded `MCO`, must be counted as France.

**Storage.** One cleaned file, `configs/european/history.csv`, made by a script and committed once
with credit to both sources. Being under `configs/`, it is covered by `pipeline_hash`.

### 1.3 League strength starting guess

**Recommendation: calculate it from the history file, not from UEFA's published numbers.** That
avoids any question about UEFA's terms, and it can be worked out for any past date, which the
backtest needs.

- It follows Annex D.3: 2 points for a win and 1 for a draw (half that in qualifying), divided by the
  country's number of clubs. Bonus points are left out because their rules changed over the years. It
  is therefore a *coefficient-style score*, and the site must not call it the UEFA coefficient.
- **No double counting.** A coefficient is made of the same results the model learns from. So the
  model learns from this season and the three before it, and the starting guess uses only the **five
  seasons before those**. No match is used twice.

### 1.4 The 36 clubs

We have domestic results for **21 of 36**.

| League (ours) | Clubs, with the football-data.org id in our domestic files |
|---|---|
| Premier League (5) | Arsenal 57, Aston Villa 58, Liverpool 64, Manchester City 65, Manchester United 66 |
| La Liga (5) | Atlético Madrid 78, Barcelona 81, Real Madrid 86, Real Betis 90, Villarreal 94 |
| Serie A (4) | Roma 100, Inter 108, Napoli 113, Como 7397 |
| Bundesliga (4) | Borussia Dortmund 4, Bayern Munich 5, Stuttgart 10, RB Leipzig 721 |
| Ligue 1 (3) | Lille 521, Paris Saint-Germain 524, Lens 546 |

The other 15 have **no domestic results** with us. The count is European matches in the history file
from July 2022, before this season's:

| Club | Country | Matches | Club | Country | Matches |
|---|---|---|---|---|---|
| Bodø/Glimt | Norway | 65 | Porto | Portugal | 26 |
| Slovan Bratislava | Slovakia | 54 | Shakhtar Donetsk | Ukraine | 34 |
| Club Brugge | Belgium | 51 | Feyenoord | Netherlands | 32 |
| Fenerbahçe | Turkey | 50 | AEK Athens | Greece | 20 |
| Sporting CP | Portugal | 44 | LASK | Austria | 16 |
| PSV Eindhoven | Netherlands | 44 | Sabah | Azerbaijan | 14 |
| Slavia Prague | Czech Republic | 43 | Viking | Norway | 10 |
| Galatasaray | Turkey | 37 | | | |

- **Thin evidence:** Viking, Sabah and LASK. Among our own clubs, Como has no earlier European
  matches at all, but does have a domestic rating.
- **Post-launch improvement (D3):** add domestic results for PSV, Feyenoord, Sporting and Porto from
  football-data.org, the free API we already use (Dutch league `DED`, Portuguese league `PPL`). That
  means one more nightly call per league. Still to check: how many past seasons our key returns. It
  changes the model, so it needs its own backtest under rules written first.
- **Another later option:** football-data.co.uk, which we also use, has free, current files for seven
  more leagues. They cover 11 of these 15 (all but Slavia Prague, Shakhtar, Sabah and Slovan).

## 2. Model

### 2.1 How it works

A second, separate fit, after the five domestic fits:

```text
European attack  of club c = domestic attack  + league strength + European adjustment (attack)
European defence of club c = domestic defence + league strength + European adjustment (defence)

log(home goals) = base + home advantage + attack[home] - defence[away]
log(away goals) = base                  + attack[away] - defence[home]
```

The low-score correction (`rho`) works as in the domestic model. The base goal rate, home advantage
and `rho` are fitted on European matches only.

| Part | Where it comes from |
|---|---|
| Domestic rating | Tonight's domestic fit, measured against the average club in that league this season |
| League strength | One number per league, fitted from matches between leagues. It starts at the coefficient-style guess, and the fewer matches a league has, the closer it stays there |
| European adjustment | Starts at zero and is moved by the club's own European results. How far depends on how certain the domestic rating is |

- **Recency.** European results fade with a half-life, like domestic ones. This is how "recent record
  in the competition" enters the model.
- **No extra inputs by default.** Recent results already count more, and past meetings already move
  both clubs' ratings, so a form bonus or a head-to-head input risks counting them twice. Both are
  tested as candidates. Each stays out unless it passes rule T2 in section 4.
- **No double counting.** Domestic matches enter only through the domestic rating, European matches
  only through this fit, and older seasons only through the starting guess.

### 2.1a Details fixed before the first test

Written on 29 Dec 2026 while building `ucl-model`, before any forecast was scored. Section 4's rules are
unchanged; these are the details it left open.

- **Domestic rating:** attack and defence minus the average of that league's clubs this season. The margin
  of the European adjustment is the domestic fit's own standard error for that club, one for attack and one
  for defence. It is not tuned. The rating is today's, also for matches up to three seasons old.
- **From starting score to strength:** strength = b x log(1 + score) + c (only for leagues we don't cover) +
  a league's own difference. The difference has the T1 margin (0.15 or 0.30). `b` and `c` are fitted with
  everything else on the European matches in the window, with a weak prior (standard deviation 1). `c` is
  the "own baseline" of section 2.2. A country with no matches in the starting seasons scores 0.
- **A club of ours with no domestic rating** (a cup winner from a second division) starts as an average club
  of its league, with the T1 margin for unrated clubs.
- **Form and head-to-head:** "expected" goal difference comes from the plain model fitted as of the match
  date. Weights are the European half-life's for head-to-head and 1 for each form match. The effect adds
  size x input to the log of one side's expected goals and subtracts it from the other's.
- **Size of the effect:** the value between -1 and 1 with the lowest log loss on the earlier tuning
  seasons' matches, with the T1 settings.
- **Base rates** count the group or league phase onwards, the matches being forecast, not qualifiers.
- **Halves** are the first and second half of the matches in date order.
- **Calibration (P4)** uses ten equal bins, as the leagues' match calibration does.

### 2.2 Clubs from leagues we don't cover

They have no domestic rating, so they start at their league's strength with a wide margin, and only
European results move them. For these leagues "strength" means *a typical club that league sends to
Europe*, not its average club, so they get their own baseline in the starting guess.

Wider uncertainty shows in two places:

- the season simulation draws each club's strength from its own margin, so these clubs get wider
  points ranges and less extreme chances;
- the site marks them "Rated from European results only".

Single-match percentages use the best estimate, as they do for the leagues, so they do **not** widen.
The label has to say so.

### 2.3 Domestic forecasts must not change

- The European code only reads the domestic ratings. It is a new module, and `dixon_coles.py` and
  `simulation/league.py` are not edited.
- The domestic update gains one output, a small working file of ratings (`state/domestic_ratings.json`).
  A failure to write it is caught and logged.
- **Release test:** run the domestic update before and after, on the same cached data, date and
  seed. All five snapshots must be identical except for the version, commit, hash and time fields.

### 2.4 Assumptions

- A league's strength is one number, applied equally to attack and defence.
- A high-scoring league is treated as a style, not as a sign of strength.
- One rating per club is used for matches up to three seasons old; only the fading allows for change.
- Injuries, transfers, rotation and matches with nothing at stake are not modelled. Matchday 8 may
  have several of those.

### 2.5 History windows and time decay

| What | Matches used | How they fade | Status |
|---|---|---|---|
| Domestic ratings | From 2010-11, all five leagues | Weight halves every 365 days. Below 0.001 a match is dropped, which is about 10 years | Existing settings, **unchanged** |
| European results (club adjustments, base goal rate, home advantage) | This season and the three before it, all three competitions with qualifiers | Weight halves every 365, 730 or 1,095 days | Half-life chosen by rule T1 |
| League strength, fitted part | The same European matches; only those between clubs of different leagues say anything about it | The same half-life. It has none of its own | Follows T1 |
| League strength, starting guess | The five seasons **before** that window (at least two in the early backtest seasons) | No fading: five equal seasons, as UEFA counts them | Fixed here |
| Head-to-head (candidate) | European meetings of the two clubs in the three seasons before this one | The same half-life as European results | Rule T2 |
| Form bonus (candidate) | The club's last five European matches in the window | Equal weight | Rule T2 |
| Base rates (the comparison) | All earlier Champions League matches from 2010-11 | No fading | Fixed here |

For this season the European window is 2023-24 to 2026-27 and the starting guess uses 2018-19 to
2022-23, so no match is in both.

What each half-life means for a match's weight:

| Age of the match | 365 days | 730 days | 1,095 days |
|---|---|---|---|
| 1 year | 50% | 71% | 79% |
| 2 years | 25% | 50% | 63% |
| 3 years | 13% | 35% | 50% |
| 4 years (the oldest possible) | 6% | 25% | 40% |

- **Why the European window is short.** Clubs change, and the seasons before it are needed for the
  starting guess. The cost is a hard edge: with a long half-life, a match can still weigh up to 40%
  when it drops out at the start of a season.
- **Why league strength has no half-life of its own.** It would add a setting to tune on few matches
  between leagues. Leagues probably change more slowly than clubs, so this is a simplification.

## 3. Format

Source: *Regulations of the UEFA Champions League 2026/27*
([UEFA](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-18-Equality-of-points-league-phase-Online),
[full PDF hosted by the Spanish federation](https://rfef.es/sites/default/files/uefa_ucl_2627.pdf)).

### 3.1 The rules

| Rule | Article |
|---|---|
| 36 clubs, 8 matches each (4 home, 4 away), one table, 3/1/0 points | 17.01, 17.03 |
| 1st-8th go to the last 16, 9th-24th to the play-offs, 25th-36th are out | 17.04 |
| Play-off pairs: 9/10 v 23/24, 11/12 v 21/22, 13/14 v 19/20, 15/16 v 17/18, by draw | 19.02 |
| Last 16: 1/2, 3/4, 5/6 and 7/8 are each drawn into one of two bracket positions | 19.03 |
| Quarter-finals and semi-finals follow the fixed bracket; there is no further draw | 19.04, Annex B |
| Second leg at home: the seeded club (play-offs, last 16), then places 1-4 (quarter-finals) and 1-2 (semi-finals) | 19.02c, 19.03c, 19.04 |
| A club that knocks out a seeded club **takes over its seeding position** | 19.04 |
| Two legs, aggregate goals. The rules have no away-goals tiebreak | 20.01, 20.03, 21.01 |
| Level on aggregate: 30 minutes of extra time in the second leg, then penalties | 21.01 |
| Final: one match at a neutral ground, then extra time and penalties | 22.01 |

**Bracket (Annex B).** It has two halves, silver and blue, each with the same shape. One club from
each pair of places goes into each half, so 1st and 2nd can only meet in the final.

```text
5/6  v (11/12 or 21/22) --+
                          +-- quarter-final --+
3/4  v (13/14 or 19/20) --+                   |
                                              +-- semi-final -- final
7/8  v (9/10 or 23/24)  --+                   |
                          +-- quarter-final --+
1/2  v (15/16 or 17/18) --+
```

### 3.2 Tiebreakers (Article 18.01)

| Order | Criterion | In the simulation |
|---|---|---|
| a | Goal difference | Exact |
| b | Goals scored | Exact |
| c | Away goals scored | Exact |
| d | Wins | Exact |
| e | Away wins | Exact |
| f | Points of all eight opponents together | Exact |
| g | Goal difference of all opponents together | Exact |
| h | Goals scored by all opponents together | Exact |
| i | Fewer disciplinary points | **No card data: settled 50/50** |
| j | Higher club coefficient | Never reached, because of the 50/50 above |

Article 18.01 applies the full list once the league phase is complete. Until then the displayed table
uses a to e, then the alphabet. a to e already exist in our tiebreaker list; f to h are new.

### 3.3 Simulation assumptions

- **Home advantage** is a single value for all clubs, fitted on European matches. It applies in both
  legs and in extra time, and is zero in the final.
- **Neutral or moved home matches** (such as Shakhtar's) count as normal home matches, because our
  sources don't mark them.
- **Extra time** is 30 minutes at one third of the 90-minute goal rate, with no low-score correction.
  As a sense check, 149 past extra-time matches averaged 0.99 goals in extra time, and a third of the
  Champions League's 90-minute average is 1.01.
- **Penalties** are 50/50.
- **Draws** are fair coin flips within the pairs above, until the real ties are published. Then the
  real ones are used. Country protection is not applied: Article 19 sets none, though UEFA may change
  the conditions (19.06).
- **Halves of the bracket.** The API lists ties, not bracket positions. Until the ties that show who is in
  which half are listed, the simulator treats it as a coin flip, even if UEFA has already drawn it. A
  person can enter the draw earlier in `configs/european/knockout_draw.yaml`, through a reviewed pull
  request and never on the data branch ([runbook](../runbook.md#entering-a-knockout-draw-by-hand)).
- **Checked against real seasons (29 Dec 2026).** The code reproduces the official 2024-25 and 2025-26
  tables, with no place settled by coin flip, and both brackets through to the winner.
- **One strength per simulated season.** Each run draws a club's strength once and uses it from
  matchday 7 to the final.
- **A withdrawn club** (Article 29.03) is not modelled. The run stops for a person to look.

## 4. Backtest: rules fixed before any test

### 4.1 Data split

| Set | Seasons | Champions League matches |
|---|---|---|
| Tune | 2015-16 to 2018-19 | 500 |
| Report | 2021-22 to 2025-26 | 753 (442 with at least one club from a league we don't cover; first counted as 453, with Monaco wrongly among them) |
| Neither, but still used as history | 2019-20 and 2020-21 | COVID: single-leg ties, neutral grounds, empty stadiums |

- Forecasts are for **home win, draw or away win after 90 minutes**, from the group or league phase
  on. Awarded matches are excluded.
- Every forecast uses only what was known before that day: see 4.1a.
- **Base rates** are the shares of home wins, draws and away wins in earlier Champions League matches,
  the same method as for the leagues.
- Seasons before 2018-19 have fewer than five seasons for the starting guess. They use what exists,
  at least two.

### 4.1a No look-ahead

**Every backtest forecast uses only data from before the day of the match.** Matches on the same day
don't count either, even if they kicked off earlier. For each Champions League match date D:

| Input | What it may use |
|---|---|
| Domestic ratings | All five leagues **refitted as of D**, from matches before D. Never a season-end rating, and never one fit reused for a later date |
| European results: club adjustments, base goal rate, home advantage, `rho` | The window rolls: it ends the day before D and starts three seasons before D's season |
| League strength, fitted part | Refitted as of D, from the same window |
| League strength, starting guess | Only the finished seasons before that window |
| Form and head-to-head | Meetings before D, compared with ratings that also use only matches before D |
| Size of the form and head-to-head effect | Only seasons **before** D's season (see T2) |
| Base rates | Champions League matches before D |

Which clubs are in a league or in the competition is known before the season starts, so it may be used.

**Settings are not refitted by date.** T1 and T2 are chosen once, on seasons that end before the report
seasons begin. The domestic 365-day half-life was chosen on Premier League seasons 2012-13 to 2017-18,
also before every report season. Those seasons overlap the tuning seasons here, so tuning scores may
look slightly too good. They are only used to choose settings and are never quoted as results.

**The test that proves it** (built with the backtest in `ucl-model`; no score may be computed until it
passes):

1. **Delete the future.** Make the forecasts for D with all the data, then again with every domestic
   and European match on or after D removed. All inputs in the table and the forecasts must be equal.
2. **Falsify the future.** Replace those matches' scores with absurd ones instead. Again, nothing may
   change. This catches code that reads future results without needing them.
3. **Check that the test works.** Move the cut-off so that the matches on D leak in. The test must then
   fail.

It runs on a small made-up dataset in the normal test suite, because our domestic data isn't in the
repository. The backtest command also runs steps 1 and 2 on the real data, for the first, middle and
last match date of every tuning and report season, and stops without scoring if anything differs.

### 4.2 Choices made on the tuning seasons only

**T1. Settings.** Lowest average log loss over this grid wins:

- half-life of European results: 365, 730 or 1,095 days;
- margin around a league's starting guess: 0.15 or 0.30;
- margin for a club with no domestic rating: 0.25 or 0.50.

**T2. Extra inputs.** Two candidates, tested with the T1 settings: **form** and **head-to-head**. The
same rule applies to both, and to any other input someone suggests later:

- An input is added only if (model with it minus model without it) in log loss has a 95% interval
  **entirely below 0**, and is below 0 in both halves of the matches compared.
- Otherwise it stays out, and the result is written up. "Slightly better, but the interval includes 0"
  means out.
- Each is compared with the plain model over 2016-17 to 2018-19 (about 375 matches). 2015-16 has no
  earlier tuning season to estimate the size of the effect from, so it only supplies that estimate.
  If both pass, the bigger improvement
  goes in, and the other is added only if it passes again on top of it.
- The report seasons play no part in this choice.

How each input is defined, fixed now so it can't be adjusted to fit:

| | Head-to-head | Form |
|---|---|---|
| Looks at | European meetings of these two clubs in the three seasons before this one | The club's last five European matches in the window |
| Measures | Actual goal difference minus the one the ratings expect, averaged with the European half-life | The same difference, averaged equally |
| With little evidence | Pulled towards 0: total weight / (total weight + 1) | Pulled towards 0 the same way |
| Effect | Raises one side's expected goals and lowers the other's by the same proportion | The same, using the gap between the two clubs' form |
| Size of effect | One number, estimated for each season from the **earlier** tuning seasons only. For the report seasons, from all four | The same |

- **Why "minus the expected".** Real Madrid winning most past meetings with a weaker club says they are
  stronger, which the ratings already know. Head-to-head should only count what the ratings can't
  explain.
- **Changed on 29 Dec, before any test.** The size of the effect was first to be estimated from the other
  three tuning seasons, which for early seasons meant later ones. That broke the no-look-ahead rule.
  The price is a smaller, weaker test.
- **Why not meetings from the same season.** About half of the tuning matches had one, mostly the
  reverse group fixture, which the new league phase doesn't have. Counting them would test something
  we could hardly use. First legs already reach the model through the ratings.
- **Domestic meetings don't count.** They are already in the domestic ratings.
- **Expect a weak test.** Only about 1 in 5 tuning matches is between clubs that met in the three
  seasons before (a count, not a forecast). A real but small effect would probably not be detected, so
  "stays out" would mean "not shown to help", not "shown not to matter".

### 4.3 Pass or fail, on the report seasons, run once

| # | Rule | Pass |
|---|---|---|
| P1 | Model minus base rates, log loss, all report matches | The 95% interval is entirely below 0, and both halves are below 0 |
| P2 | Size of that difference | At least 0.04 better (half the gap our league models showed) |
| P3 | Only matches with a club from a league we don't cover | Average difference below 0 |
| P4 | Calibration: expected calibration error for home, draw and away pooled | 0.05 or less |
| P5 | Domestic snapshots unchanged (section 2.3) | Identical |

**All five must pass. If any fails, nothing ships**: no page, no locks, no menu entry. The result is
written up either way. There is no second run with other settings on the report seasons. A bug may be
fixed and the test rerun, but only if the bug and both sets of numbers are published.

**Wording.** Results are quoted as a difference plus or minus its 95% interval. If the interval
includes 0, it is "no detectable difference". If only one half agrees, it is "consistently better but
modest". Never "beats".

**What this does not test.** The chances of reaching each round, or of winning, can't be validated:
the new format has only two finished seasons. The site must say so. The format code is tested
instead: it must reproduce the official final tables and brackets of 2024-25 and 2025-26 from their
results.

**Honest caveat.** I know roughly how those seasons went, and I looked at score totals while checking
the data. No forecast was scored before these rules were written.

## 5. Pipeline and records

### 5.1 The nightly step

```text
existing step  update               domestic: fetch, fit, simulate, write, lock, score
new step       update-ucl           1 API call, European fit, simulate, check, write, lock, score
existing step  bundle and publish   commits whatever is on disk
```

- **It can't block the domestic publish.** It is a separate process that starts after the domestic
  files are written, with its own time limit (8 minutes) and its exit code captured, as the update
  step does today. The job is marked failed only after the bundle is made, so you still get the email.
- **On failure**, the last good Champions League file stays, and the page shows its age.
- **Own "done today" record** (`state/champions_league_run.json`), so a later try can redo the
  Champions League without redoing the leagues.
- **If a domestic league failed tonight**, its ratings are missing or old, so the Champions League
  keeps its previous file rather than mixing dates.
- **Config** goes in `configs/european/`, not `configs/competitions/`. Every file in the second folder
  is run as a domestic league automatically.
- **Remembered results** are keyed by match id. Today's key is season, home and away, and two clubs
  can meet twice at the same ground here: once in the league phase and again in the knockouts.
- **Run again when the leagues were:** a day also counts as not done if the leagues ran again after the
  Champions League did, for a late result. The later try then uses the newer ratings.
- **The raw-download record** must know that this season's file changes daily. Otherwise the second night
  would fail as if a past season had been rewritten. Fixed with this step.
- **For the release:** a step stopped by its time limit can leave a `*.tmp` file behind. If that were
  published, the next night would be refused for deleting it, for the leagues too. So the workflow must
  delete `*.tmp` from `outputs/` before the commit.
- **Checks before writing:** probabilities add up to 1; exactly 8 clubs in the top 8 and 24 in the
  top 24; exactly 16, 8, 4, 2 and 1 clubs in each later round; no club more likely to reach a round
  than the one before it.

### 5.2 Locked predictions

They go into the same `locks.jsonl`, with the same rules and hash chain. The chain links lines and
doesn't look at the competition, so its verification doesn't change. Four things need care:

1. **Domestic scoring must skip Champions League lines.** Today it loads a domestic config for every
   competition in the log, so the first Champions League line would break the whole track record. This
   filter has to be merged before the first lock.
2. **A separate start date.** Matches since the log began in September with no lock are recorded as
   "missed". Without its own start date, the Champions League would log dozens of false misses.
3. **A failed write must not damage the log.** The step works on a copy of the lock store. The copy
   replaces the real files only if its chain verifies and every old line is unchanged. (First planned as
   cutting the log back after a failure; a copy also covers a step that is killed half way.)
4. **Knockout matches are scored on the 90-minute result**, not on who went through. The page says so.

### 5.3 Track record, split by competition

- `track_record/summary.json` stays the five leagues only, and "all" still means those five.
- `track_record/champions_league.json` is new, with the same shape. A scoring failure can't touch the
  domestic record.
- It is compared with base rates only. We have no free Champions League odds, so there is no market
  comparison.
- **Expect no verdict this season.** At most 81 matches are left: 36 in the league phase and 45 in the
  knockouts. That will probably be too few to show a difference.

### 5.4 Contract 1.2.0 to 1.3.0

A minor version, because files are only added. The 1.2.0 schemas are first copied to
`web/contracts/1.2.0/`.

| File | Contents |
|---|---|
| `latest/champions_league.json` and its `history/` copy | New schema, below |
| `track_record/champions_league.json` | The existing track-record shape |
| `locks.jsonl` | Champions League lines also have `stage` |
| `latest/champions_league_report.md` | What the last run did, for a person |
| Domestic files | Only the version number changes |

```text
contract_version, competition, generated_at, data_through, phase, provisional, notices, run, sources
results_complete, missing_results[]
table[]             36 rows, same fields as a league table
teams[]             team, country, rated_from (domestic_and_european | european_only),
                    points now, expected points and 80% range, finishing_positions[36],
                    chances: top_8, top_24, round_of_16, quarter_final, semi_final, final, winner
ties[]              round, clubs, each leg's score, extra time, penalties, chance to go through
upcoming_matches[]  as for the leagues, plus stage and neutral
```

`index.json` keeps listing only the five leagues, so the current site isn't affected.
`pipeline_hash` will change with each pipeline merge although no domestic number does. The changelog
will say so.

## 6. Site

Existing redesign components only.

| Where | What | Built from |
|---|---|---|
| `/champions-league/` | Header with season, update time and how to read it | `LeagueHero`, `UpdatedStamp` |
| | League-phase table with chances of top 8 and top 24 | `LeagueTable`, with two new zones |
| | Chance of reaching each round and of winning, one row per club | `PositionsHeatmap`'s table |
| | Knockout ties by round, once drawn | `MatchList` groups |
| | Match cards | `MatchCard` |
| Team page (21 clubs) | A Champions League section: place, chances, next match | Existing card, tiles and `TeamMatchCard` |
| Leagues menu, footer | One entry after the five leagues | Existing list |
| Track record page | Champions League rows, below and separate from "All leagues" | `ComparisonTable`, `ScoredTable` |

- **The bracket is a table, not a drawing.** The redesign has no bracket component, so a drawn one
  would be new design. Before the draw, most positions are unknown anyway.
- **The competition is not added to the `LEAGUES` list.** That list also drives the home page, team
  picker, favourites and team pages. It gets its own entry, used only in the places above.
- **Artwork.** The 15 clubs without a crest get our generated badge: the club's colour with a
  three-letter code, drawn by the existing `clubBadge`. No official crest and no team page link. Colours
  start from the API's club colours; Sabah has none there, and Bodø/Glimt's code there is only `FK`, so
  those two are set by hand. The competition gets a plain text entry. No UEFA logo: it is a trademark.
- **Clubs that go out** keep their section, marked as eliminated.
- **Hidden until there is data.** The page, menu entry and sections are built only when
  `latest/champions_league.json` exists and a one-line switch is on. Site merges before the release
  therefore change nothing visitors see, and the switch is also the way to take it down.
- **Text the page must carry:** match percentages are for 90 minutes; the round-by-round chances have
  not been validated; what "Rated from European results only" means.
- **Text the methodology page must carry:**
  - the credit line (D1): "European results: [schochastics/football-data](https://github.com/schochastics/football-data)
    (Open Data Commons Attribution License) and [openfootball](https://github.com/openfootball/champions-league)
    (public domain)";
  - the known limitation: "We have no Europa League or Conference League results after August 2025,
    including this
    season's, and no qualifiers from this season. Clubs that played there last season are rated on older European
    results."

## 7. Plan

Each branch is cut from `main`, has a PR back into `main`, and ends with a review stop. You make every
commit, push and merge.

| Day | Branch | Contents | Review stop |
|---|---|---|---|
| Tue 29 Dec | `ucl-design`, then `ucl-design-rules` | This file, then its amendments. **Merge both before any test runs** | Decisions below; run the probe |
| Tue 29 Dec | `ucl-data` | History file and its script, European config and aliases, API loader, starting guess | Row counts, the 23 unpaired matches, club mapping |
| Wed 30 Dec | `ucl-model` | European fit, no-look-ahead test, head-to-head and form tests, backtest, results written up | **Pass or fail. A fail stops the project here** |
| Thu 31 Dec | `ucl-simulator` | League phase, tiebreakers, bracket, extra time, penalties | 2024-25 and 2025-26 reproduced |
| Fri 1 Jan | `ucl-pipeline` | `update-ucl` command, contract 1.3.0, locks, track record. **Not in the workflow yet** | Domestic files identical; forced failure tests |
| Sat 2 Jan | `ucl-site` | Page, team section, menu, footer, track record rows | Preview build with real output |
| Sat 2 Jan | `ucl-release` | The new workflow step, runbook, changelog | Release checklist |
| Sun 3 Jan | none | Spare day, then live checks only | |

**Release merge:** between **14:00 and 23:00 UTC** on 2 Jan (or 3 Jan). The data window is
01:37-07:37 UTC, but GitHub has started runs up to about six hours late. Then start the daily update
by hand with "force" ticked and check: five leagues updated, Champions League file present, lock
chain verified, page live. No Champions League match is played before 19 Jan, so there are over two
weeks to watch it.

**If something goes wrong after release:** turn the site switch off and remove the workflow step.
Files already on the data branch stay there, because its checks forbid deletions.

### What gets cut first

1. The Champions League section on team pages.
2. The knockout ties list. No ties exist before 29 Jan, so it can follow in January.
3. The new rows on the track record page. Nothing can be scored before 19 Jan. Locks are still recorded.

**Never cut:** the backtest rules, the no-look-ahead test, the head-to-head and form tests (they share
one piece of code), the domestic-unchanged test, the failure isolation, the lock rules or the
"not validated" wording. If those can't be finished by 3 Jan, the release waits. The real limit is the first kick-off on 19 Jan.

## 8. Decisions

Decided by the owner on 29 Dec 2026.

| # | Question | Decision |
|---|---|---|
| D1 | Use schochastics (credit required, original source not stated) together with openfootball? | Yes, with a credit line on the methodology page |
| D2 | Accept rules T1, T2 and P1-P5, including the 0.04 minimum and the head-to-head definition? | Yes. They can't change after the first test |
| D3 | Rate the 15 uncovered clubs from European results only? | Yes for v1. Domestic results for PSV, Feyenoord, Sporting and Porto are a post-launch improvement (1.4) |
| D4 | Keep the Champions League out of the "All leagues" track record? | Yes |
| D5 | Show the bracket as a table of chances plus a list of ties, not a drawing? | Yes |
| D6 | Badges for the 15 clubs, and no competition logo? | Yes: our generated colour-and-letters badges |

## Sources

- UEFA, *Regulations of the UEFA Champions League 2026/27*: Articles 13, 16-22, 29, Annexes B and D
- football-data.org: [coverage](https://www.football-data.org/coverage),
  [match](https://docs.football-data.org/general/v4/match.html),
  [overtime](https://docs.football-data.org/general/v4/overtime.html),
  [lookup tables](https://docs.football-data.org/general/v4/lookup_tables.html),
  [policies](https://docs.football-data.org/general/v4/policies.html)
- Clubs, fixtures and dates: Wikipedia,
  [league phase](https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Champions_League_league_phase) and
  [competition](https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Champions_League), read 29 Dec 2026
- History: [schochastics/football-data](https://github.com/schochastics/football-data) (ODC-BY 1.0),
  [openfootball/champions-league](https://github.com/openfootball/champions-league) (CC0 1.0)
- Search for missing results: [openfootball's repositories](https://github.com/orgs/openfootball/repositories)
  and [OpenLigaDB](https://www.openligadb.de/lizenz) (ODbL 1.0; checked, not used), 29 Dec 2026
