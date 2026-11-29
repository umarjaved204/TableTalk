# Live track record (2026-11-29T09:23:44Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 324 (1 voided, 0 invalid); missed: 0; scored: 323; awaiting a result: 0

## all (323 scored)
- vs base rates: model better: -0.103 +/- 0.041 (n = 323; first half -0.116, second half -0.090)
- vs market: no detectable difference: +0.014 +/- 0.015 (n = 298; first half +0.010, second half +0.019)

## bundesliga (60 scored)
- vs base rates: no detectable difference: -0.070 +/- 0.096 (n = 60; first half -0.007, second half -0.133)
  the interval is wide: roughly 87 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: -0.019 +/- 0.034 (n = 54; first half -0.034, second half -0.004)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## la_liga (65 scored)
- vs base rates: model better: -0.121 +/- 0.091 (n = 65; first half -0.148, second half -0.095)
  the interval is wide: roughly 84 matches are needed to detect a gap the size the backtest found
- vs market: model worse: +0.044 +/- 0.034 (n = 60; first half +0.042, second half +0.047)
  the interval is wide: roughly 174 matches are needed to detect a gap the size the backtest found

## ligue_1 (60 scored)
- vs base rates: model better: -0.123 +/- 0.093 (n = 60; first half -0.165, second half -0.082)
  the interval is wide: roughly 81 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.022 +/- 0.035 (n = 54; first half -0.012, second half +0.055)
  the interval is wide: roughly 162 matches are needed to detect a gap the size the backtest found

## premier_league (64 scored)
- vs base rates: no detectable difference: -0.029 +/- 0.081 (n = 64; first half -0.072, second half +0.015)
  the interval is wide: roughly 66 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.019 +/- 0.032 (n = 60; first half +0.044, second half -0.006)
  the interval is wide: roughly 155 matches are needed to detect a gap the size the backtest found

## serie_a (74 scored)
- vs base rates: model better: -0.161 +/- 0.091 (n = 74; first half -0.145, second half -0.176)
  the interval is wide: roughly 95 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.005 +/- 0.033 (n = 70; first half +0.009, second half +0.001)
  the interval is wide: roughly 185 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    26  0.16      0.12      0.04-0.29
home     20%-40%  121  0.30      0.36      0.28-0.44
home     40%-60%  115  0.50      0.54      0.45-0.63
home     60%-80%   56  0.67      0.75      0.62-0.84
home     80%-100%   5  0.85      0.80      0.38-0.96
draw     0%-20%    41  0.16      0.17      0.09-0.31
draw     20%-40%  282  0.25      0.22      0.18-0.27
away     0%-20%    78  0.14      0.12      0.06-0.20
away     20%-40%  149  0.30      0.23      0.17-0.30
away     40%-60%   83  0.49      0.57      0.46-0.67
away     60%-80%   13  0.69      0.77      0.50-0.92
