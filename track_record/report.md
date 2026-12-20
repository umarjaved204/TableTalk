# Live track record (2026-12-20T09:41:19Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 476 (1 voided, 0 invalid); missed: 0; scored: 475; awaiting a result: 0

## all (475 scored)
- vs base rates: model better: -0.090 +/- 0.034 (n = 475; first half -0.121, second half -0.060)
- vs market: model worse: +0.014 +/- 0.013 (n = 455; first half +0.012, second half +0.017)

## bundesliga (87 scored)
- vs base rates: no detectable difference: -0.052 +/- 0.084 (n = 87; first half -0.085, second half -0.020)
  the interval is wide: roughly 96 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.016 +/- 0.035 (n = 81; first half -0.032, second half +0.064)
  the interval is wide: roughly 245 matches are needed to detect a gap the size the backtest found

## la_liga (97 scored)
- vs base rates: model better: -0.150 +/- 0.072 (n = 97; first half -0.154, second half -0.146)
- vs market: model worse: +0.041 +/- 0.027 (n = 93; first half +0.050, second half +0.032)
  the interval is wide: roughly 165 matches are needed to detect a gap the size the backtest found

## ligue_1 (81 scored)
- vs base rates: model better: -0.095 +/- 0.083 (n = 81; first half -0.168, second half -0.023)
  the interval is wide: roughly 89 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.010 +/- 0.028 (n = 81; first half -0.003, second half +0.023)
  the interval is wide: roughly 157 matches are needed to detect a gap the size the backtest found

## premier_league (105 scored)
- vs base rates: no detectable difference: -0.052 +/- 0.057 (n = 105; first half -0.036, second half -0.067)
- vs market: no detectable difference: -0.009 +/- 0.028 (n = 100; first half +0.036, second half -0.053)
  the interval is wide: roughly 200 matches are needed to detect a gap the size the backtest found

## serie_a (105 scored)
- vs base rates: model better: -0.102 +/- 0.083 (n = 105; first half -0.124, second half -0.081)
  the interval is wide: roughly 115 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.014 +/- 0.028 (n = 100; first half +0.005, second half +0.023)
  the interval is wide: roughly 191 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    39  0.15      0.13      0.06-0.27
home     20%-40%  168  0.31      0.34      0.27-0.41
home     40%-60%  171  0.49      0.49      0.42-0.57
home     60%-80%   89  0.67      0.72      0.62-0.80
home     80%-100%   8  0.85      0.88      0.53-0.98
draw     0%-20%    66  0.16      0.17      0.10-0.27
draw     20%-40%  409  0.25      0.24      0.20-0.29
away     0%-20%   119  0.14      0.13      0.08-0.21
away     20%-40%  224  0.30      0.26      0.21-0.32
away     40%-60%  112  0.49      0.53      0.43-0.62
away     60%-80%   19  0.69      0.68      0.46-0.85
away     80%-100%   1  0.86      1.00      0.21-1.00
