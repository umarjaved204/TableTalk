# Live track record (2026-12-05T09:45:30Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 363 (1 voided, 0 invalid); missed: 0; scored: 362; awaiting a result: 0

## all (362 scored)
- vs base rates: model better: -0.110 +/- 0.038 (n = 362; first half -0.106, second half -0.114)
- vs market: model worse: +0.017 +/- 0.014 (n = 358; first half +0.009, second half +0.025)

## bundesliga (64 scored)
- vs base rates: no detectable difference: -0.069 +/- 0.093 (n = 64; first half -0.028, second half -0.110)
  the interval is wide: roughly 87 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: -0.004 +/- 0.033 (n = 63; first half -0.036, second half +0.026)
  the interval is wide: roughly 171 matches are needed to detect a gap the size the backtest found

## la_liga (73 scored)
- vs base rates: model better: -0.145 +/- 0.086 (n = 73; first half -0.146, second half -0.144)
  the interval is wide: roughly 84 matches are needed to detect a gap the size the backtest found
- vs market: model worse: +0.047 +/- 0.032 (n = 72; first half +0.033, second half +0.061)
  the interval is wide: roughly 180 matches are needed to detect a gap the size the backtest found

## ligue_1 (64 scored)
- vs base rates: model better: -0.133 +/- 0.090 (n = 64; first half -0.155, second half -0.111)
  the interval is wide: roughly 81 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.021 +/- 0.031 (n = 63; first half -0.006, second half +0.047)
  the interval is wide: roughly 153 matches are needed to detect a gap the size the backtest found

## premier_league (80 scored)
- vs base rates: no detectable difference: -0.046 +/- 0.066 (n = 80; first half -0.044, second half -0.048)
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 80; first half +0.043, second half -0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## serie_a (81 scored)
- vs base rates: model better: -0.156 +/- 0.088 (n = 81; first half -0.154, second half -0.159)
  the interval is wide: roughly 98 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.031 (n = 80; first half -0.000, second half +0.021)
  the interval is wide: roughly 199 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    32  0.16      0.09      0.03-0.24
home     20%-40%  132  0.31      0.34      0.27-0.43
home     40%-60%  132  0.49      0.52      0.43-0.60
home     60%-80%   60  0.67      0.77      0.65-0.86
home     80%-100%   6  0.86      0.83      0.44-0.97
draw     0%-20%    45  0.16      0.16      0.08-0.29
draw     20%-40%  317  0.25      0.23      0.19-0.28
away     0%-20%    83  0.14      0.11      0.06-0.19
away     20%-40%  172  0.30      0.25      0.19-0.32
away     40%-60%   93  0.50      0.56      0.46-0.66
away     60%-80%   14  0.69      0.79      0.52-0.92
