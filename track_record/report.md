# Live track record (2026-12-06T12:28:00Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 389 (1 voided, 0 invalid); missed: 0; scored: 387; awaiting a result: 1

## all (387 scored)
- vs base rates: model better: -0.096 +/- 0.038 (n = 387; first half -0.115, second half -0.077)
- vs market: model worse: +0.017 +/- 0.014 (n = 358; first half +0.009, second half +0.025)

## bundesliga (70 scored)
- vs base rates: no detectable difference: -0.062 +/- 0.088 (n = 70; first half -0.025, second half -0.099)
  the interval is wide: roughly 86 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: -0.004 +/- 0.033 (n = 63; first half -0.036, second half +0.026)
  the interval is wide: roughly 171 matches are needed to detect a gap the size the backtest found

## la_liga (77 scored)
- vs base rates: model better: -0.149 +/- 0.082 (n = 77; first half -0.161, second half -0.137)
  the interval is wide: roughly 81 matches are needed to detect a gap the size the backtest found
- vs market: model worse: +0.047 +/- 0.032 (n = 72; first half +0.033, second half +0.061)
  the interval is wide: roughly 180 matches are needed to detect a gap the size the backtest found

## ligue_1 (69 scored)
- vs base rates: model better: -0.111 +/- 0.090 (n = 69; first half -0.154, second half -0.069)
  the interval is wide: roughly 88 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.021 +/- 0.031 (n = 63; first half -0.006, second half +0.047)
  the interval is wide: roughly 153 matches are needed to detect a gap the size the backtest found

## premier_league (87 scored)
- vs base rates: no detectable difference: -0.043 +/- 0.063 (n = 87; first half -0.055, second half -0.032)
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 80; first half +0.043, second half -0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## serie_a (84 scored)
- vs base rates: model better: -0.118 +/- 0.096 (n = 84; first half -0.170, second half -0.066)
  the interval is wide: roughly 120 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.031 (n = 80; first half -0.000, second half +0.021)
  the interval is wide: roughly 199 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    34  0.16      0.12      0.05-0.27
home     20%-40%  135  0.31      0.34      0.27-0.42
home     40%-60%  142  0.49      0.50      0.42-0.58
home     60%-80%   70  0.67      0.74      0.63-0.83
home     80%-100%   6  0.86      0.83      0.44-0.97
draw     0%-20%    52  0.16      0.15      0.08-0.28
draw     20%-40%  335  0.25      0.24      0.19-0.28
away     0%-20%    94  0.14      0.13      0.07-0.21
away     20%-40%  182  0.29      0.26      0.20-0.33
away     40%-60%   95  0.50      0.55      0.45-0.64
away     60%-80%   16  0.69      0.69      0.44-0.86
