# Live track record (2026-11-30T10:33:53Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 344 (1 voided, 0 invalid); missed: 0; scored: 343; awaiting a result: 0

## all (343 scored)
- vs base rates: model better: -0.101 +/- 0.039 (n = 343; first half -0.109, second half -0.094)
- vs market: model worse: +0.018 +/- 0.014 (n = 343; first half +0.007, second half +0.029)

## bundesliga (63 scored)
- vs base rates: no detectable difference: -0.060 +/- 0.093 (n = 63; first half -0.011, second half -0.107)
  the interval is wide: roughly 85 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: -0.004 +/- 0.033 (n = 63; first half -0.036, second half +0.026)
  the interval is wide: roughly 171 matches are needed to detect a gap the size the backtest found

## la_liga (69 scored)
- vs base rates: model better: -0.132 +/- 0.089 (n = 69; first half -0.145, second half -0.120)
  the interval is wide: roughly 86 matches are needed to detect a gap the size the backtest found
- vs market: model worse: +0.047 +/- 0.033 (n = 69; first half +0.041, second half +0.053)
  the interval is wide: roughly 184 matches are needed to detect a gap the size the backtest found

## ligue_1 (63 scored)
- vs base rates: model better: -0.124 +/- 0.090 (n = 63; first half -0.154, second half -0.096)
  the interval is wide: roughly 79 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.021 +/- 0.031 (n = 63; first half -0.006, second half +0.047)
  the interval is wide: roughly 153 matches are needed to detect a gap the size the backtest found

## premier_league (70 scored)
- vs base rates: no detectable difference: -0.030 +/- 0.075 (n = 70; first half -0.039, second half -0.020)
- vs market: no detectable difference: +0.015 +/- 0.031 (n = 70; first half +0.043, second half -0.013)
  the interval is wide: roughly 170 matches are needed to detect a gap the size the backtest found

## serie_a (78 scored)
- vs base rates: model better: -0.154 +/- 0.088 (n = 78; first half -0.159, second half -0.149)
  the interval is wide: roughly 94 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.012 +/- 0.032 (n = 78; first half -0.001, second half +0.025)
  the interval is wide: roughly 202 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    28  0.16      0.11      0.04-0.27
home     20%-40%  128  0.31      0.34      0.27-0.43
home     40%-60%  125  0.49      0.51      0.43-0.60
home     60%-80%   57  0.67      0.75      0.63-0.85
home     80%-100%   5  0.85      0.80      0.38-0.96
draw     0%-20%    43  0.16      0.16      0.08-0.30
draw     20%-40%  300  0.25      0.22      0.18-0.27
away     0%-20%    79  0.14      0.11      0.06-0.20
away     20%-40%  163  0.30      0.26      0.20-0.34
away     40%-60%   87  0.49      0.55      0.45-0.65
away     60%-80%   14  0.69      0.79      0.52-0.92
