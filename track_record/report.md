# Live track record (2026-12-15T03:59:05Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 454 (1 voided, 0 invalid); missed: 0; scored: 453; awaiting a result: 0

## all (453 scored)
- vs base rates: model better: -0.086 +/- 0.035 (n = 453; first half -0.113, second half -0.059)
- vs market: model worse: +0.016 +/- 0.013 (n = 453; first half +0.012, second half +0.019)

## bundesliga (81 scored)
- vs base rates: no detectable difference: -0.045 +/- 0.089 (n = 81; first half -0.059, second half -0.030)
  the interval is wide: roughly 100 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.016 +/- 0.035 (n = 81; first half -0.032, second half +0.064)
  the interval is wide: roughly 245 matches are needed to detect a gap the size the backtest found

## la_liga (92 scored)
- vs base rates: model better: -0.141 +/- 0.075 (n = 92; first half -0.160, second half -0.123)
- vs market: model worse: +0.041 +/- 0.027 (n = 92; first half +0.050, second half +0.033)
  the interval is wide: roughly 167 matches are needed to detect a gap the size the backtest found

## ligue_1 (81 scored)
- vs base rates: model better: -0.095 +/- 0.083 (n = 81; first half -0.168, second half -0.023)
  the interval is wide: roughly 89 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 81; first half -0.003, second half +0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## premier_league (99 scored)
- vs base rates: no detectable difference: -0.054 +/- 0.059 (n = 99; first half -0.046, second half -0.061)
- vs market: no detectable difference: -0.003 +/- 0.027 (n = 99; first half +0.039, second half -0.045)
  the interval is wide: roughly 177 matches are needed to detect a gap the size the backtest found

## serie_a (100 scored)
- vs base rates: model better: -0.094 +/- 0.086 (n = 100; first half -0.140, second half -0.049)
  the interval is wide: roughly 115 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.014 +/- 0.028 (n = 100; first half +0.005, second half +0.023)
  the interval is wide: roughly 191 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    38  0.16      0.13      0.06-0.27
home     20%-40%  162  0.31      0.34      0.27-0.42
home     40%-60%  162  0.49      0.49      0.42-0.57
home     60%-80%   85  0.67      0.72      0.61-0.80
home     80%-100%   6  0.86      0.83      0.44-0.97
draw     0%-20%    60  0.16      0.17      0.09-0.28
draw     20%-40%  393  0.25      0.24      0.20-0.29
away     0%-20%   112  0.14      0.14      0.09-0.22
away     20%-40%  212  0.30      0.26      0.21-0.33
away     40%-60%  110  0.49      0.52      0.43-0.61
away     60%-80%   18  0.69      0.67      0.44-0.84
away     80%-100%   1  0.86      1.00      0.21-1.00
