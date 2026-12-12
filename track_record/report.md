# Live track record (2026-12-12T00:45:31Z)

Live since 2026-09-29T16:31:51Z. Lock log hash chain verified.
Locks: 412 (1 voided, 0 invalid); missed: 0; scored: 411; awaiting a result: 0

## all (411 scored)
- vs base rates: model better: -0.095 +/- 0.036 (n = 411; first half -0.101, second half -0.088)
- vs market: model worse: +0.015 +/- 0.013 (n = 407; first half +0.009, second half +0.021)

## bundesliga (73 scored)
- vs base rates: no detectable difference: -0.057 +/- 0.089 (n = 73; first half -0.031, second half -0.082)
  the interval is wide: roughly 91 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.001 +/- 0.032 (n = 72; first half -0.036, second half +0.039)
  the interval is wide: roughly 179 matches are needed to detect a gap the size the backtest found

## la_liga (84 scored)
- vs base rates: model better: -0.137 +/- 0.077 (n = 84; first half -0.145, second half -0.130)
- vs market: model worse: +0.042 +/- 0.029 (n = 83; first half +0.038, second half +0.045)
  the interval is wide: roughly 180 matches are needed to detect a gap the size the backtest found

## ligue_1 (73 scored)
- vs base rates: model better: -0.119 +/- 0.087 (n = 73; first half -0.153, second half -0.085)
  the interval is wide: roughly 86 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.014 +/- 0.030 (n = 72; first half -0.008, second half +0.037)
  the interval is wide: roughly 159 matches are needed to detect a gap the size the backtest found

## premier_league (90 scored)
- vs base rates: no detectable difference: -0.040 +/- 0.062 (n = 90; first half -0.036, second half -0.045)
- vs market: no detectable difference: -0.001 +/- 0.029 (n = 90; first half +0.036, second half -0.039)
  the interval is wide: roughly 190 matches are needed to detect a gap the size the backtest found

## serie_a (91 scored)
- vs base rates: model better: -0.120 +/- 0.089 (n = 91; first half -0.165, second half -0.075)
  the interval is wide: roughly 113 matches are needed to detect a gap the size the backtest found
- vs market: no detectable difference: +0.019 +/- 0.029 (n = 90; first half +0.002, second half +0.035)
  the interval is wide: roughly 187 matches are needed to detect a gap the size the backtest found

## Calibration (all leagues)

outcome  bin      n  forecast  observed  95% interval
home     0%-20%    36  0.16      0.11      0.04-0.25
home     20%-40%  146  0.31      0.33      0.26-0.41
home     40%-60%  150  0.49      0.50      0.42-0.58
home     60%-80%   73  0.67      0.75      0.64-0.84
home     80%-100%   6  0.86      0.83      0.44-0.97
draw     0%-20%    52  0.16      0.15      0.08-0.28
draw     20%-40%  359  0.25      0.24      0.20-0.29
away     0%-20%    99  0.14      0.14      0.09-0.22
away     20%-40%  195  0.30      0.26      0.20-0.33
away     40%-60%  100  0.50      0.53      0.43-0.62
away     60%-80%   17  0.69      0.71      0.47-0.87
