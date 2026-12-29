# Changelog

What changed and why, newest first. How things work today is in the
[README](README.md) and [docs/](docs/); the detail of each change is in its
commit and pull request.

## 29 Dec 2026, evening

- **Known flaws fixed in four build and deploy tools** (branch `safe-updates`):
  `cross-spawn` 7.1.2 (the critical one), `minimatch` 11.0.13, `semver` 7.8.6
  and Wrangler 4.173.1, which brings the fixed `ws`. Each release is at least
  14 days old. The built site is the same, byte for byte.
- **Still open:** `domutils` and `css-what`, used by Astro's SVG tool and the
  style checker. No compatible fix is out yet. They only read this repository's
  own files, while building. Never run `npm audit fix --force` for them: it
  would take Astro back from version 7 to 5.

## 29 Dec 2026, later

- **The Champions League is released** (branch `ucl-release`). The nightly run
  updates it after the five leagues, as a separate step with its own 8-minute
  limit: if it fails or hangs, the leagues are still published and the run is
  then marked failed. Its page, menu entry and sections show from the first run
  that publishes its file. How to take it down again:
  [the runbook](docs/runbook.md#taking-it-off-the-site).
- **Half-written files are never published.** The nightly run deletes any `*.tmp`
  file before it commits.

## 29 Dec 2026

- **The Champions League's daily step, not switched on yet** (branch
  `ucl-pipeline`). `python -m tabletalk update-ucl` fits, simulates, checks and
  writes its own file, locks its predictions in the shared log and scores them
  apart from the leagues. The nightly workflow does not run it until the release.
- **No league's forecast changes.** Every number in the five leagues' files and in
  the track record was the same before and after, over two update days. The data
  contract is now 1.3.0 and `pipeline_hash` changes, because the code did.
- **Knockout draws can be entered by hand** in
  `configs/european/knockout_draw.yaml`, through a reviewed pull request only
  ([how](docs/runbook.md#entering-a-knockout-draw-by-hand)).
- **Pull requests now run the Python tests too**, on the nightly run's exact
  library versions, without secrets and offline.
- **The website's Champions League page is built, and hidden** (same branch):
  the table with top 8 and top 24 chances, every round, the knockout ties once
  drawn, a section on the clubs' team pages, a menu and a footer entry, its own
  part of the track record and of the methodology page. One constant,
  `RELEASED` in `web/src/data/champions-league.ts`, turns it on. Until then no
  existing page shows anything different.

## 11 Nov 2026

- **The out-of-date warning is real text, and said once** (branch
  `calmer-warnings`, PR 3 of the UI audit, finding 9). The words "(2 days
  ago): these numbers may be out of date" were CSS generated content, which
  screen readers don't reliably read and which can't be copied. They are now
  text, added by the same one-line fill script that places the Your team
  card, still before the first paint, so nothing moves. On the home page the
  warning was repeated on every league card (six times when the numbers were
  old); it is now shown once at the top, and on a card only when that
  league's numbers are from a different update.
- **Plainer failure messages.** When a league has no forecast, the home card
  and the league page say so in the visitor's words, add that updates run
  every night, and no longer show the data format version or the update's
  raw error (it stays in the published run report). A league card without
  numbers links only to the league's page. The kept-previous warning no
  longer says "we".

## 10 Nov 2026, later

- **Explanations come first and are readable** (branch `explain-first`, PR 2
  of the UI audit, findings 5 and 6). On a league page, what a chance means
  is now said above the table instead of under all 20 rows. Explanations
  that were small print (the table's key, the team page's note, the
  finishing-position chart's text, the matches page's introductions) are
  body size; table cells stay small, and the time zone lines under match
  lists stay small, because the browser rewrites them to a longer name and
  at body size that could wrap after the page appears.
- **A key to the match cards.** Each match list now starts with one line:
  Home, Draw and Away are the chance of each result, and Most likely is the
  single likeliest score, which can be a draw even when one team is
  favoured. Where the list has played matches it adds that the tick marks
  what happened.

## 10 Nov 2026

- **The home page says what its percentages mean** (branch `home-intro`, PR 1
  of the UI audit in `docs/design/ui-audit.md`). The heading now says what
  the site is, the lede says what a season chance is (left out if the leagues
  use different numbers of simulated seasons), and a link leads to How to read
  the numbers. Each home-page percentage was traced in the code: the league
  cards and the Your team card's chances come from the simulated seasons
  (`zones` in the snapshot), and the next match's home, draw and away come
  from the match model (`probabilities`), so the sentence covers season
  chances only.
- **The track record line is in plain words and gives both comparisons.** It
  was only against base rates, in log loss. It now says how the model did
  against league-average forecasts and against bookmakers' odds, on the home
  page and in the track record page's So far box. Below `matches_needed` it
  says too few to judge, and the bookmakers' half is left out until that
  comparison has a result. The differences and intervals stay in the track
  record page's tables.

## 26 Oct 2026, evening

- **Page crossfade test checks what the site guarantees** (branch
  `crossfade-test`). The Chromium test that every link and Back crossfades
  the page failed now and then: Chromium sometimes skips a cross-document
  transition ("ViewTransition opt-in disabled"), which the spec allows. On
  30 runs per width it failed 5 of 60 times on the commit before the Your
  team change and 10 of 60 after it, a difference within chance (p = 0.27),
  so the flake was already there. The test now checks the rule itself in the
  stylesheet (on only without reduced motion, 180 ms), checks any transition
  that runs in full (whole page, opacity only, soon over), and notes a
  skipped one instead of failing; Chromium's error for a skip is allowed
  word for word, once per skip. Reduced motion is still checked to give no
  transition.

## 26 Oct 2026, later

- **Save closes the Your team dialog** (branch `dialog-close-on-save`). When
  Save saves a team, the dialog closes, as Close does; so does Remove my
  team. The confirmation moved to the page's status region, so a screen
  reader hears "Saved. Arsenal is your team on this device." once (or the
  wording for a browser that won't store it). Focus goes back to the button
  that opened the dialog, or to the new card's heading when Save replaced
  the home prompt, or to the header's Your team button when Remove took the
  card away. Save with nothing checked still keeps the dialog open with
  "Choose a team first." and focus on the teams.
- **Dialogs in browsers without `showModal()`**: shown in place rather than
  in the top layer, the Your team and Appearance dialogs were painted under
  parts of the page (the home cards' animated chance bars and links), so a
  mouse click on Save or on a theme hit the page instead. Shown that way,
  both dialogs are now marked (`data-in-place`) and drawn above the page
  (`z-index`); modern browsers, which use the top layer, are unchanged. The
  home page's decorative pitch never takes clicks.

## 26 Oct 2026

- **Picking your team, rebuilt** (branch `team-picker`). The Your team
  dialog's dropdown of 96 teams is replaced by a "Find a team" field, a
  button per league, and that league's teams as large native radio buttons
  in a fieldset: two columns on a phone, four on desktop, one at 200% text.
  It opens on the page's league, else the favourite's. Arrow keys never save;
  Save does. The filter searches every league, ignoring case and accents, and
  says "3 teams match" once typing pauses. The picker is built only when the
  dialog first opens, with `createElement` only (CSP and Trusted Types
  unchanged). The home page's prompt has a button per league instead of its
  own dropdown.
- **"Make this my team" on team pages**: one press saves the team, and a
  line under the button says what happened, including which team it
  replaced; on the favourite's own page it reads "Your team · Change". The
  label is right from the first paint (`--fav-unmark` in the favourite's
  rule).
- **Large text and zoom**: when the dialog's pinned footer would leave no
  team visible (200% text on a phone, 400% zoom), the whole dialog scrolls
  instead, measured rather than set by an em container query, which can't
  see browser zoom shrinking the window's height. A name too long for its
  tile (Borussia Mönchengladbach) spans two columns, so it breaks only
  between words.
- **Star pop on a slow device**: the attribute that plays a saved team's star
  pop is now removed when the pop ends (`animationend`), with a 2 s fallback
  when it never starts, instead of after a fixed 700 ms. A busy device could
  start the pop after the window had closed and skip it; this showed as a
  WebKit test that failed only when both browsers ran at once. The test now
  listens for the pop before pressing Save, so the Save button's own press
  transition can't end its wait early.
- **Checked**: Chromium leaves hidden radios out of the "2 of 18" count, so
  all 96 share one name (read through Windows UI Automation, 25 Oct). axe
  runs on the open dialog in all 8 themes, with filter results and with none.
  Still to do by hand: the NVDA pass, and a real phone at large text.
- **Decided against**: replacing the home page's Your team card with a link
  (kept for now); a `lang` per league for hyphenation (English exonyms such
  as Bayern Munich, and NVDA switching voice per name).

## 24 Oct 2026

- **Website animations**: pages crossfade between pages of the site (Chrome,
  Edge and Safari; Firefox changes page at once, as before), a theme chosen
  in Appearance fades in, a saved team's stars pop once, hovering a league's
  name on a home card lifts the card, a pressed button shrinks slightly, and
  a faint pitch draws beside the home heading in 0.6 s. Only transform and
  opacity are animated, each effect plays once, the page without animation
  is the finished page, and everything is off with reduced motion.
  `tests/e2e/animations.spec.ts` checks these rules on every page, in
  Chromium and WebKit. Decided against: the team name moving from the table
  into the team page heading (the browser animates its size as well, and it
  needs a stylesheet with one name per team) and scroll-driven chart reveals
  (the bars keep growing in once on load).
- **Track record notes in plain English**: the note about matches needed no
  longer uses the field name `matches_needed`, and the contract says the
  notes are shown to visitors as written. It also says a match that has
  kicked off can still be listed as upcoming, with a prediction that is never
  the one locked. Wording only; `pipeline_hash` changes once (the note's
  text is pipeline code), no published number changes.
- **Decision: no earlier nightly try.** The tries stay at 01:37-07:37 UTC.
  The first-seen log can't measure how fast the results source is (its
  delays were bounded by our own run times), and a 16 Oct result wasn't
  available until about 08:00 UTC, so an earlier try would mostly find
  results missing. Revisit only if a lock is ever made without the previous
  day's results.
- **Not planned: confirmed kick-off times** (contract request R9).
  football-data.org can't tell a confirmed kick-off time from a default slot
  that TV picks may still move: both are `TIMED`, with the same fields.

## 23 Oct 2026

- **Simpler, before the announcement** (a review of what each part costs and
  what it protects):
  - Personal links (`?team=`) and their QR codes removed, so no shared link
    depends on them. An old `?team=` link is ignored.
  - The nightly run loads only what it uses: no openfootball cross-check (a
    failed download would fail a league; football-data.org and
    football-data.co.uk must still agree) and no second-tier results (only
    the unused `second_tier` strategy reads them). Each snapshot's `sources`
    now lists only what the run loaded.
  - The rating-drift option removed (off since 27 Sep; it added nothing).
  - The first-seen results log frozen: its delays were bounded by our own run
    times (9 to 18 hours), so it couldn't measure how fast the source is.
  - `requirements.txt` removed (a duplicate of `pyproject.toml`).
  - `pipeline_hash` and every league's `config_hash` changed once, with no
    published number changing: the update run offline on the old and new code
    (same data, same time, all five leagues) gave identical tables, chances
    and all 1,405 pending predictions.
  - The browser tests' DOM budgets removed (measured on test data, exceeded on
    the live site); the monthly live Lighthouse check records page sizes
    instead. The axe matrix runs every page in Matchday, Floodlights and High
    Contrast at three widths (195 runs, was 265 with High Contrast on three
    pages only).
  - Docs merged into a [runbook](docs/runbook.md) and this changelog; the
    website's contract requests moved to GitHub issues labelled `contract`.
    The site reads the current schemas from `contracts/` itself.
- Pages compressed: `no-transform` in `Cache-Control` had stopped Cloudflare
  compressing them (the Premier League page was 232 KB and its largest paint
  2.7 s on a slow phone; now about 26 KB and 1.5 s).
- The go-live check after a deploy is tried up to 4 times, 30 s apart: a
  headers-only deploy was checked 2 seconds after deploying, before every
  Cloudflare location had it.
- Code words in the pipeline's notes wrap: `matches_needed` at 200% text made
  the track record wider than an iPhone SE.
- Share images: fixed, with no numbers, one for the site and one per league.
- A ruleset protects `main` against deletion and force pushes; secret
  scanning, push protection and Dependabot alerts switched on.
- Wrangler 4.149.0, which brings `sharp` 0.35.5 (security alert; never
  reachable, since deploying doesn't decode images).

## 22 Oct 2026

- **Live at https://tabletalk.fyi**, on Cloudflare Workers static assets,
  in three stages: workers.dev, then the domain, then workers.dev switched
  off. Cloudflare's Network Error Logging headers (a request to another
  server after a failed load) are switched off in the zone, since `_headers`
  can't remove them.
- The deploy job runs the go-live check against the live site and fails if it
  doesn't pass. A reusable workflow only sees the secrets its caller passes:
  the first deploy skipped with an empty token and a green run, now tested.
- `pipeline_hash` proven: the first nightly run after the website merge had a
  new `code_commit` and the same `pipeline_hash`.

## 21 Oct 2026

- The website merged into `main`; the README split into `docs/`.

## 20 Oct 2026

- **Known results.** football-data.org listed finished matches as TIMED again
  (16, 17 and 20 Oct): the public scored count went backwards (47 to 44 for
  about 26 hours; 95 to 82 on 20 Oct) and the table lost results. Every final
  score is now remembered and put back while no source gives it.
- **Hardening:** exact library versions with hashes; the job with the API key
  can no longer push, and the publish job checks the commit's shape first;
  actions pinned to commit SHAs; the raw-download cache checked against a
  record; Dependabot.
- **Contract 1.2.0:** `pipeline_hash`, `results_complete` and
  `missing_results`, `contract_version` on new lock-log lines, and readers
  must ignore unknown fields.

## 13 Oct 2026

- The nightly trial passed (9 to 13 Oct: 50 runs, 48 locks, 1 void, nothing
  invalid or missed). Changes from it: a day is **done** only when every
  league updated and no finished match is missing its result (on 12 Oct
  Sunday's results weren't in at 07:57, so the day's predictions lacked
  them and the later tries skipped); called-off matches listed; a warning
  when the first update is close to the first kick-off.

## 2 Oct 2026

- Four tries a night (01:37, 03:37, 05:37, 07:37 UTC). The first runs had
  started 6 to 7 hours late, after the earliest kick-offs.

## 29 Sep to 6 Oct 2026: the website

- Astro, static, built only from the published files; eight themes, WCAG 2.2
  AA tests, no trackers or cookies (29 Sep to 2 Oct).
- Favourite team, shown from the first paint without layout shift (4 Oct).
- Team pages, title races at a glance on the home page, a lighter league
  page (6 Oct).

## 28 to 29 Sep 2026: the nightly pipeline

- football-data.org as the fixture source (and a second results source);
  openfootball became a cross-check.
- `python -m tabletalk update`, dated snapshots and the data contract (1.0.0),
  then locking before kick-off and the live track record (1.1.0).
- The nightly GitHub Actions run, publishing to the protected `data` branch.
  The branch is protected against deletion and force pushes. **Live since
  29 Sep 2026, 16:31 UTC.**

## 26 to 28 Sep 2026: the model and the five leagues

- **Premier League** (26 Sep): data, the Dixon-Coles match model, the season
  simulator, match and season backtests. The COVID seasons are left out of
  the headline results.
- **27 Sep:** rating uncertainty fixed early-season over-confidence (drift was
  tried too and added nothing); a clean tuning/reporting split (half-life 180
  to 365 days); the betting-market benchmark; points deductions as dated data
  (reproducing 2023-24 exactly flipped one headline result from −43.5% to
  +22.5%); the wording rule for differences. The **Bundesliga** added with a
  config, aliases and tests, and no model or simulator change.
- **28 Sep: La Liga, Serie A and Ligue 1.** Rules that change by season, new
  tiebreaker and play-off rule types, awarded results and play-offs as data,
  and the last tiebreaker played as a match instead of a coin flip. Every
  official final table 2010-11 to 2025-26 reproduced (80 of 80).
