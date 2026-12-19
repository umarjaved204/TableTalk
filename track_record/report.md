# Live track record (2026-12-19T06:56:12Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 459 (1 voided, 0 invalid); missed: 0; scored: 458; awaiting a result: 0

## all (458 scored)
- vs base rates: model better: -0.089 +/- 0.035 (n = 458; first half -0.116, second half -0.063)
- vs market: model worse: +0.014 +/- 0.013 (n = 455; first half +0.012, second half +0.017)

## bundesliga (82 scored)
- vs base rates: no detectable difference: -0.052 +/- 0.089 (n = 82; first half -0.067, second half -0.036)
  the interval is wide: roughly 101 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.016 +/- 0.035 (n = 81; first half -0.032, second half +0.064)
  the interval is wide: roughly 245 matches are needed to detect a gap the size the backtest found

## la_liga (93 scored)
- vs base rates: model better: -0.142 +/- 0.074 (n = 93; first half -0.160, second half -0.124)
- vs market: model worse: +0.041 +/- 0.027 (n = 93; first half +0.050, second half +0.032)
  the interval is wide: roughly 165 matches are needed to detect a gap the size the backtest found

## ligue_1 (81 scored)
- vs base rates: model better: -0.095 +/- 0.083 (n = 81; first half -0.168, second half -0.023)
  the interval is wide: roughly 89 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 81; first half -0.003, second half +0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## premier_league (100 scored)
- vs base rates: no detectable difference: -0.051 +/- 0.059 (n = 100; first half -0.046, second half -0.055)
- vs market: no detectable difference: -0.009 +/- 0.028 (n = 100; first half +0.036, second half -0.053)
  the interval is wide: roughly 200 matches are needed to detect a gap the size the backtest found

## serie_a (102 scored)
- vs base rates: model better: -0.106 +/- 0.086 (n = 102; first half -0.131, second half -0.081)
  the interval is wide: roughly 118 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.014 +/- 0.028 (n = 100; first half +0.005, second half +0.023)
  the interval is wide: roughly 191 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    39  0.15      0.13      0.06-0.27
home     20%-40%  165  0.31      0.34      0.27-0.41
home     40%-60%  162  0.49      0.49      0.42-0.57
home     60%-80%   85  0.67      0.72      0.61-0.80
home     80%-100%   7  0.85      0.86      0.49-0.97
draw     0%-20%    62  0.16      0.16      0.09-0.27
draw     20%-40%  396  0.25      0.24      0.20-0.29
away     0%-20%   113  0.14      0.14      0.09-0.22
away     20%-40%  214  0.30      0.26      0.21-0.32
away     40%-60%  111  0.49      0.52      0.43-0.61
away     60%-80%   19  0.69      0.68      0.46-0.85
away     80%-100%   1  0.86      1.00      0.21-1.00
