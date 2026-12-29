# Live track record (2026-12-29T08:49:19Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 505 (1 voided, 0 invalid); missed: 0; scored: 504; awaiting a result: 0

## all (504 scored)
- vs base rates: model better: -0.093 +/- 0.033 (n = 504; first half -0.114, second half -0.071)
- vs market: model worse: +0.015 +/- 0.012 (n = 504; first half +0.015, second half +0.014)

## bundesliga (90 scored)
- vs base rates: no detectable difference: -0.050 +/- 0.082 (n = 90; first half -0.092, second half -0.009)
  the interval is wide: roughly 94 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.025 +/- 0.033 (n = 90; first half -0.026, second half +0.076)
  the interval is wide: roughly 245 matches are needed to detect a gap the size the backtest found

## la_liga (103 scored)
- vs base rates: model better: -0.154 +/- 0.070 (n = 103; first half -0.150, second half -0.158)
- vs market: model worse: +0.043 +/- 0.024 (n = 103; first half +0.043, second half +0.043)
  the interval is wide: roughly 154 matches are needed to detect a gap the size the backtest found

## ligue_1 (81 scored)
- vs base rates: model better: -0.095 +/- 0.083 (n = 81; first half -0.168, second half -0.023)
  the interval is wide: roughly 89 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 81; first half -0.003, second half +0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## premier_league (120 scored)
- vs base rates: model better: -0.062 +/- 0.052 (n = 120; first half -0.028, second half -0.096)
- vs market: no detectable difference: -0.007 +/- 0.025 (n = 120; first half +0.019, second half -0.034)
  the interval is wide: roughly 190 matches are needed to detect a gap the size the backtest found

## serie_a (110 scored)
- vs base rates: model better: -0.102 +/- 0.080 (n = 110; first half -0.135, second half -0.069)
- vs market: no detectable difference: +0.007 +/- 0.027 (n = 110; first half +0.009, second half +0.005)
  the interval is wide: roughly 197 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    42  0.15      0.12      0.05-0.25
home     20%-40%  180  0.31      0.33      0.27-0.41
home     40%-60%  182  0.49      0.50      0.43-0.57
home     60%-80%   92  0.67      0.73      0.63-0.81
home     80%-100%   8  0.85      0.88      0.53-0.98
draw     0%-20%    68  0.16      0.16      0.09-0.27
draw     20%-40%  436  0.25      0.24      0.20-0.28
away     0%-20%   122  0.14      0.13      0.08-0.20
away     20%-40%  241  0.30      0.27      0.21-0.32
away     40%-60%  118  0.49      0.54      0.45-0.63
away     60%-80%   22  0.69      0.64      0.43-0.80
away     80%-100%   1  0.86      1.00      0.21-1.00
