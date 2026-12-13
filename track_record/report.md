# Live track record (2026-12-13T15:00:11Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 440 (1 voided, 0 invalid); missed: 0; scored: 433; awaiting a result: 6

## all (433 scored)
- vs base rates: model better: -0.093 +/- 0.035 (n = 433; first half -0.105, second half -0.080)
- vs market: model worse: +0.015 +/- 0.013 (n = 407; first half +0.009, second half +0.021)

## bundesliga (78 scored)
- vs base rates: no detectable difference: -0.055 +/- 0.086 (n = 78; first half -0.037, second half -0.072)
  the interval is wide: roughly 90 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.001 +/- 0.032 (n = 72; first half -0.036, second half +0.039)
  the interval is wide: roughly 179 matches are needed to detect a gap the size the backtest found

## la_liga (88 scored)
- vs base rates: model better: -0.143 +/- 0.077 (n = 88; first half -0.143, second half -0.143)
- vs market: model worse: +0.042 +/- 0.029 (n = 83; first half +0.038, second half +0.045)
  the interval is wide: roughly 180 matches are needed to detect a gap the size the backtest found

## ligue_1 (78 scored)
- vs base rates: model better: -0.103 +/- 0.086 (n = 78; first half -0.166, second half -0.040)
  the interval is wide: roughly 90 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.014 +/- 0.030 (n = 72; first half -0.008, second half +0.037)
  the interval is wide: roughly 159 matches are needed to detect a gap the size the backtest found

## premier_league (94 scored)
- vs base rates: no detectable difference: -0.045 +/- 0.061 (n = 94; first half -0.047, second half -0.044)
- vs market: no detectable difference: -0.001 +/- 0.029 (n = 90; first half +0.036, second half -0.039)
  the interval is wide: roughly 190 matches are needed to detect a gap the size the backtest found

## serie_a (95 scored)
- vs base rates: model better: -0.116 +/- 0.086 (n = 95; first half -0.163, second half -0.070)
  the interval is wide: roughly 110 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.019 +/- 0.029 (n = 90; first half +0.002, second half +0.035)
  the interval is wide: roughly 187 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    37  0.16      0.11      0.04-0.25
home     20%-40%  155  0.31      0.34      0.27-0.41
home     40%-60%  155  0.49      0.49      0.41-0.57
home     60%-80%   80  0.67      0.74      0.63-0.82
home     80%-100%   6  0.86      0.83      0.44-0.97
draw     0%-20%    56  0.16      0.16      0.09-0.28
draw     20%-40%  377  0.25      0.24      0.20-0.29
away     0%-20%   106  0.14      0.14      0.09-0.22
away     20%-40%  204  0.30      0.26      0.21-0.33
away     40%-60%  105  0.50      0.52      0.43-0.62
away     60%-80%   17  0.69      0.71      0.47-0.87
away     80%-100%   1  0.86      1.00      0.21-1.00
