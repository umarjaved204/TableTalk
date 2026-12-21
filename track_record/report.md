# Live track record (2026-12-21T07:51:31Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 493 (1 voided, 0 invalid); missed: 0; scored: 492; awaiting a result: 0

## all (492 scored)
- vs base rates: model better: -0.093 +/- 0.033 (n = 492; first half -0.120, second half -0.066)
- vs market: model worse: +0.014 +/- 0.013 (n = 455; first half +0.012, second half +0.017)

## bundesliga (90 scored)
- vs base rates: no detectable difference: -0.050 +/- 0.082 (n = 90; first half -0.092, second half -0.009)
  the interval is wide: roughly 94 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.016 +/- 0.035 (n = 81; first half -0.032, second half +0.064)
  the interval is wide: roughly 245 matches are needed to detect a gap the size the backtest found

## la_liga (102 scored)
- vs base rates: model better: -0.157 +/- 0.071 (n = 102; first half -0.150, second half -0.163)
- vs market: model worse: +0.041 +/- 0.027 (n = 93; first half +0.050, second half +0.032)
  the interval is wide: roughly 165 matches are needed to detect a gap the size the backtest found

## ligue_1 (81 scored)
- vs base rates: model better: -0.095 +/- 0.083 (n = 81; first half -0.168, second half -0.023)
  the interval is wide: roughly 89 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 81; first half -0.003, second half +0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## premier_league (109 scored)
- vs base rates: model better: -0.059 +/- 0.056 (n = 109; first half -0.041, second half -0.077)
- vs market: no detectable difference: -0.009 +/- 0.028 (n = 100; first half +0.036, second half -0.053)
  the interval is wide: roughly 200 matches are needed to detect a gap the size the backtest found

## serie_a (110 scored)
- vs base rates: model better: -0.102 +/- 0.080 (n = 110; first half -0.135, second half -0.069)
- vs market: no detectable difference: +0.014 +/- 0.028 (n = 100; first half +0.005, second half +0.023)
  the interval is wide: roughly 191 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    40  0.15      0.12      0.05-0.26
home     20%-40%  175  0.31      0.34      0.27-0.41
home     40%-60%  177  0.49      0.50      0.42-0.57
home     60%-80%   92  0.67      0.73      0.63-0.81
home     80%-100%   8  0.85      0.88      0.53-0.98
draw     0%-20%    68  0.16      0.16      0.09-0.27
draw     20%-40%  424  0.25      0.24      0.20-0.28
away     0%-20%   122  0.14      0.13      0.08-0.20
away     20%-40%  235  0.30      0.26      0.21-0.32
away     40%-60%  114  0.49      0.54      0.44-0.62
away     60%-80%   20  0.69      0.70      0.48-0.85
away     80%-100%   1  0.86      1.00      0.21-1.00
