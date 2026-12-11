# Limitations and roadmap

What the model does not know, where it is known to be wrong, and what comes next.

Contents:

- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)

[Back to the README](../README.md)

## Known limitations

- **Nothing about teams beyond results.** No injuries, suspensions, transfers,
  managerial changes, European or cup fixture congestion, or motivation at the end
  of a season. Off-pitch pressures (forced player sales, a transfer ban) reach the
  ratings only through results, as late as any sudden change in strength.
- **Future points deductions are not anticipated.** Only decisions already
  announced are applied. A club facing an open charge is simulated as if it will
  keep every point, so its forecast is too optimistic until a verdict arrives. This
  may matter more from 2026-27, when the Squad Cost Ratio rules bring automatic
  deductions for overspending.
- **Promoted teams start from one shared prior**, however they were built, and it
  weights a promoted team from 2011 the same as one from 2025 although promoted
  sides have been getting weaker. See [Promoted teams](results.md#promoted-teams).
- **Home advantage and rho are single numbers per fit.** Home advantage differs by
  ground and has drifted downwards for a decade; rho is poorly determined by a
  time-decayed sample.
- **Ratings lag a genuinely declining team.** Late in a season the model still
  trusts ratings partly built on last season, where the table has already moved
  (in 4 of 6 report seasons the bottom three at 75% played was the final one);
  and forecasts made mid-to-late season are slightly under-confident. See
  [what is still wrong](results.md#what-is-still-wrong).
- **It cannot pick out likely draws.** Draw forecasts are calibrated but almost
  all sit between 20% and 30%; the betting market's barely vary more.
- **It trails the betting market**, by 0.020 in log loss on the report seasons
  (it closes 83% of the gap from knowing nothing). Part of that is information it
  never sees: team news, line-ups, managerial changes.
- **Strength is assumed to drift slowly.** Time decay is a blunt instrument: it
  cannot capture a team that changes overnight.
- **Early-season forecasts are weakly informed** by the current season and lean on
  previous ones.
- **Cross-league strengths are not comparable** until Phase 3 addresses it: a
  strong team in a weak league looks better than it is.
- **Cups are not modelled**, so European places that depend on cup winners are
  indicative.
- **Single-match forecasts use best-estimate ratings.** Season simulations draw
  ratings from their uncertainty, but `ratings` and the match-level backtest
  report each match from the point estimates. For one match the difference is
  small; it matters when the same uncertainty is shared across a whole season.
- **One home advantage for everyone.** Some grounds are genuinely harder to visit
  than others; the model does not know that.
- **The schedule is taken as given.** Postponements and rearrangements are only
  picked up when the fixture source is refreshed.

## Roadmap

- **Phase 1 — core model + Premier League.** Data layer ✅ · Dixon-Coles ✅ ·
  match-level backtest vs a base-rate baseline ✅ · LeagueSimulator ✅ · season-level
  backtest, calibration plots and results notebook ✅
- **Clean tune/report split** ✅: settings chosen on 2012-13 to 2017-18, results
  reported on 2018-19 and 2021-22 to 2025-26 (see
  [how the settings were chosen](results.md#how-the-settings-were-chosen)).
- **Rating uncertainty in season simulations** ✅, which fixed the early-season
  over-confidence the backtest found (see [the fix](results.md#fixing-the-early-over-confidence)).
  Candidates for the next model iteration, both pointed to by the backtest: an
  explicitly time-varying strength (for the late-season lag), and modelling change
  between seasons separately from change within them (for the mild mid-season
  under-confidence).
- **Phase 2 — La Liga, Serie A, Bundesliga, Ligue 1**, by config; per-league fit
  and per-league validation. ✅ All five leagues, every official final table
  reproduced; rules versioned by season (see [Phase 2](../README.md#phase-2-the-five-leagues-side-by-side)). openfootball already covers all four schedules
  (`es.1`, `it.1`, `de.1`, `fr.1`), including the 18-team leagues.
- **Phase 3 — European competitions**, deliberately deferred until the domestic
  leagues produce good, validated results. It then needs the KnockoutSimulator
  (two legs, aggregate, extra time, penalties), the hybrid
  league-phase-then-bracket format, a European results source, and a way to put
  teams from different leagues on one strength scale.
- **Later** — API, website. Not in scope here.
- **Website: season rollover and identity maintenance** (recorded 9 Dec 2026,
  not started). Clubs change every summer through promotion and relegation, so
  the club identity library must outlive one season: keep every approved
  crest permanently, separate a club's identity from the season's league
  membership, keep club identifiers stable across seasons, reuse approved
  artwork when a club returns, and design and approve new artwork only for
  clubs never covered before. Also: keep crests on historical matches and
  predictions, keep a visitor's favourite when their club leaves the covered
  leagues (with a fitting message), check active-club coverage automatically,
  carry theme variants and fingerprints over, keep the public/private artwork
  safeguards, check the pipeline's existing promoted-team handling, and
  handle a club's identity changing in a controlled way. Today's 400 approved
  artwork fingerprints are the baseline for the current library, not a
  ceiling. Start by checking what the current architecture already supports.
- **Website: relegation status ("The Drop Zone")** (recorded 9 Dec 2026, an
  idea, not started; design and thresholds need separate approval). An
  accessible indicator beside clubs in a relegation fight (for example amber
  for a relegation battle, red for the automatic relegation places, a
  distinct mark for a play-off place, and a separate confirmed-relegation
  mark), opening a popover with the crest, position, relegation and survival
  chances, points from safety, remaining fixtures, play-off status and any
  confirmed status. It must keep four things apart: current position,
  model-estimated risk, play-off position, and mathematically or officially
  confirmed relegation (a 100% simulated chance is not confirmation). Not
  colour alone; all eight themes; static site only. Possible places: home
  league cards, the Your team panel, standings, forecast tables, team pages,
  historical records.
- **Website: private artwork storage** (recorded 11 Dec 2026, conditional, not
  started; possible branch `release-artwork-storage`). Needed only if the
  supplied artwork is to appear on the public site, and then before the final
  Phase 6 audit. The supplied files are not in this repository, so a public
  build can't have them even when authorised. Scope: storage separate from this
  repository (preferred: a separate private GitHub repository, subject to its
  own plan), read access for the build step alone, only artwork that is
  authorised and not switched off fetched, every file compared with its
  approved fingerprint, and the build stopped if one is missing or different.
  Visitors still load everything from the site's own address, with no
  third-party requests; credentials stay out of logs and pages; every existing
  publication safeguard stays. It needn't delay the remaining page redesigns.
  Storing artwork privately gives no permission to publish it.
- **Website: font preloads** (recorded 10 Dec 2026, a possible Phase 6
  performance task, not started). Every page preloads four font files (about
  95 KB: Barlow Condensed 600, 700 and 800, and Source Sans 3). On a slow
  connection they share the line with the first images, which is why the
  team page's 120 px crest (its largest content) paints later than first
  paint in the private build. Check which weights each page needs before
  its first paint, and whether some preloads can go, without the title
  appearing in the fallback face on a first visit.
- **Website: artwork background suitability** (recorded 11 Dec 2026, widened
  the same day after the track record page; a Phase 6 audit, not started).
  Check the approved crests and marks against every background they sit on:
  club-coloured hero bands, cards, standings and statistics tables and match
  cards, in every theme. On the track record page's cards, 43 crest and theme
  pairs measure under the 3:1 guide by the diagnostic below (lowest: Lazio on
  Programme, 1.77:1); no competition mark does. Use the approved variants
  first, then a restrained neutral surface; never recolour or redraw approved
  artwork. First known case, on club bands: the team page's band shows the
  league's 24 px mark in its dark-background variant. The approved red La
  Liga mark has no variant, and on four club bands its artwork suitability
  diagnostic (the 90th-percentile pixel contrast between the mark and the
  band behind it; a diagnostic, not a WCAG certification) falls just under
  the 3:1 guide for meaningful graphics: Athletic Bilbao 2.84:1, Real
  Sociedad 2.93:1, Espanyol 2.94:1, Rayo Vallecano 2.94:1. Investigate first
  whether a restrained neutral surface behind the mark helps without
  changing the approved artwork or departing materially from the design; a
  new artwork variant would need separate artistic approval.
