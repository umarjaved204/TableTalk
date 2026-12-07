# Live track record (2026-12-07T10:30:35Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 404 (1 voided, 0 invalid); missed: 0; scored: 403; awaiting a result: 0

## all (403 scored)
- vs base rates: model better: -0.096 +/- 0.037 (n = 403; first half -0.107, second half -0.085)
- vs market: model worse: +0.017 +/- 0.014 (n = 358; first half +0.009, second half +0.025)

## bundesliga (72 scored)
- vs base rates: no detectable difference: -0.062 +/- 0.090 (n = 72; first half -0.031, second half -0.094)
  the interval is wide: roughly 91 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: -0.004 +/- 0.033 (n = 63; first half -0.036, second half +0.026)
  the interval is wide: roughly 171 matches are needed to detect a gap the size the backtest found

## la_liga (81 scored)
- vs base rates: model better: -0.136 +/- 0.079 (n = 81; first half -0.151, second half -0.122)
- vs market: model worse: +0.047 +/- 0.032 (n = 72; first half +0.033, second half +0.061)
  the interval is wide: roughly 180 matches are needed to detect a gap the size the backtest found

## ligue_1 (72 scored)
- vs base rates: model better: -0.120 +/- 0.088 (n = 72; first half -0.153, second half -0.086)
  the interval is wide: roughly 87 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.021 +/- 0.031 (n = 63; first half -0.006, second half +0.047)
  the interval is wide: roughly 153 matches are needed to detect a gap the size the backtest found

## premier_league (90 scored)
- vs base rates: no detectable difference: -0.040 +/- 0.062 (n = 90; first half -0.036, second half -0.045)
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 80; first half +0.043, second half -0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## serie_a (88 scored)
- vs base rates: model better: -0.123 +/- 0.092 (n = 88; first half -0.163, second half -0.083)
  the interval is wide: roughly 116 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.031 (n = 80; first half -0.000, second half +0.021)
  the interval is wide: roughly 199 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    36  0.16      0.11      0.04-0.25
home     20%-40%  141  0.31      0.33      0.26-0.41
home     40%-60%  148  0.49      0.50      0.42-0.58
home     60%-80%   72  0.67      0.75      0.64-0.84
home     80%-100%   6  0.86      0.83      0.44-0.97
draw     0%-20%    52  0.16      0.15      0.08-0.28
draw     20%-40%  351  0.25      0.24      0.20-0.29
away     0%-20%    98  0.14      0.14      0.09-0.23
away     20%-40%  189  0.29      0.25      0.20-0.32
away     40%-60%   99  0.50      0.54      0.44-0.63
away     60%-80%   17  0.69      0.71      0.47-0.87
