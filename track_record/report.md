# Live track record (2026-12-03T02:59:03Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 358 (1 voided, 0 invalid); missed: 0; scored: 357; awaiting a result: 0

## all (357 scored)
- vs base rates: model better: -0.109 +/- 0.038 (n = 357; first half -0.107, second half -0.110)
- vs market: model worse: +0.018 +/- 0.014 (n = 346; first half +0.007, second half +0.028)

## bundesliga (63 scored)
- vs base rates: no detectable difference: -0.060 +/- 0.093 (n = 63; first half -0.011, second half -0.107)
  the interval is wide: roughly 85 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: -0.004 +/- 0.033 (n = 63; first half -0.036, second half +0.026)
  the interval is wide: roughly 171 matches are needed to detect a gap the size the backtest found

## la_liga (72 scored)
- vs base rates: model better: -0.145 +/- 0.087 (n = 72; first half -0.146, second half -0.144)
  the interval is wide: roughly 85 matches are needed to detect a gap the size the backtest found
- vs market: model worse: +0.045 +/- 0.032 (n = 70; first half +0.041, second half +0.049)
  the interval is wide: roughly 184 matches are needed to detect a gap the size the backtest found

## ligue_1 (63 scored)
- vs base rates: model better: -0.124 +/- 0.090 (n = 63; first half -0.154, second half -0.096)
  the interval is wide: roughly 79 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.021 +/- 0.031 (n = 63; first half -0.006, second half +0.047)
  the interval is wide: roughly 153 matches are needed to detect a gap the size the backtest found

## premier_league (79 scored)
- vs base rates: no detectable difference: -0.045 +/- 0.067 (n = 79; first half -0.050, second half -0.039)
- vs market: no detectable difference: +0.015 +/- 0.031 (n = 70; first half +0.043, second half -0.013)
  the interval is wide: roughly 170 matches are needed to detect a gap the size the backtest found

## serie_a (80 scored)
- vs base rates: model better: -0.166 +/- 0.087 (n = 80; first half -0.154, second half -0.178)
  the interval is wide: roughly 95 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.031 (n = 80; first half -0.000, second half +0.021)
  the interval is wide: roughly 199 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    31  0.16      0.10      0.03-0.25
home     20%-40%  131  0.31      0.34      0.26-0.42
home     40%-60%  130  0.49      0.52      0.44-0.61
home     60%-80%   60  0.67      0.77      0.65-0.86
home     80%-100%   5  0.85      0.80      0.38-0.96
draw     0%-20%    44  0.16      0.16      0.08-0.29
draw     20%-40%  313  0.25      0.23      0.18-0.28
away     0%-20%    82  0.14      0.11      0.06-0.20
away     20%-40%  170  0.30      0.25      0.19-0.32
away     40%-60%   91  0.50      0.56      0.46-0.66
away     60%-80%   14  0.69      0.79      0.52-0.92
