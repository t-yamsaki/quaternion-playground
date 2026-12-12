# Dual Chain Phase 6A — human-interpretable strategy exploration

## Reproduce

Python 3, NumPy, SciPy (the Phase 5 reference imports SciPy). No network required after installing dependencies.

```
python -m pip install numpy scipy
python verify6a.py
python explore.py
python validate_selected.py
python check_independent.py
```

`phase5_reference.py` is the unmodified Phase 5 source from the prior archive. `verify6a.py` reuses its game graph and evaluates the initial 16-policy library (12 core, Random, Score-switch, Read, Read-2). `explore.py` adds 17 exploratory policies, for 33 total. The 21/28/32-policy nested tiers exclude Random. `validate_selected.py` enumerates directed 4-cycles with one strategy from each of attack, defense, reserve, control; it also tests tie-break bias on four selected cycles. `check_independent.py` checks all 64 products with the vector formula and eight matchups with forward probability propagation rather than backward induction.

`results_*.json` / `matchups_*.csv` are initial results; `explore_*.json` / `explore_matchups_*.csv` are expanded results. `selected_validation.json` stores 4-cycles and tie-bias results. Logs show executed outputs. Probabilities and utilities are fractions, not percentages. CSV score_diff is expected cumulative score difference. `policy_TV` is average total variation distance between the two action distributions over states weighted by Random self-play, averaged equally across rounds. This is not a human behavioral measurement.

## Rules and evaluation

Five simultaneous rounds, each player starts with +i,+j,+k,-i,-j,-k, no reuse. q starts at +1; q' = inverse(b) q a. Positive imaginary q' scores A +1, negative imaginary q' scores B +1, real q' scores neither. Terminal utility is sign of score difference. `reset` is a control which resets q to +1 after scoring, preserving score and hand depletion; it is not a noncommutativity ablation. State graph sizes include terminal states. Backward DP computes probabilities with floating-point arithmetic, not Monte Carlo. Reversed matchups independently evaluated and checked. Uniform ties unless stated otherwise. Strong cycle = each directed edge utility >= 0.10 (tolerance 1e-10); positive edge > 1e-9. The expanded library was chosen after inspecting initial results, so findings are exploratory, not independent confirmation. Related policies may be nearly identical, and counts are not independent samples.

## Selected strategy definitions

Net: maximize count(win) - count(loss) over opponent remaining cards. Safe: minimize loss count then maximize win count. Strike: maximize win count then minimize loss count. Second-best: before last round, if a strictly lower nonnegative Net value exists, choose the largest such value; otherwise Net. Last round Net. Shift-axis: maximize count of outcomes whose unsigned axis differs from current q (including real axis), then Net; last round Net. Read-safe: restrict columns to opponent Net maximizers, minimize loss count then maximize win count. Read-strike: same restriction, maximize win count then minimize loss count. Read-2: best immediate response to opponent Read (which itself best responds to Net). Aim-axis: maximize expected difference of remaining own and opponent card counts along the resulting unsigned axis (after both cards removed), then Net. The real axis has zero cards. All policies are Markov, use public information only, and do not observe the current opponent action. Code contains complete definitions of other strategies.

Noise: independently each action, each player mixes original fixed policy with uniform legal actions at probability epsilon. Opponent models are not retrained. Tie bias: reweight tied optimal actions by factor 2 for selected sign or axis; deterministic first in card order is an additional stress test. Both players use the same tie convention. These are sensitivity tests, not models calibrated on people.

## Main findings (5 rounds)

Initial 12 core: 1 weak cycle, 0 strong. Expanded simple tier: 44 cycles, 2 strong, 0 strong spanning three families. Read tier: 268 cycles, 162 strong, 82 strong spanning three families. Assisted tier: 432 cycles, 298 strong. Attack/defense/reserve/control 4-cycles: 0 simple, 40 read (25 strong), 110 assisted (50 strong). Net -> Second-best -> Read-safe -> Net: utilities 0.448785, 0.416667, 0.597222. Read-strike -> Safe -> Shift-axis -> Second-best -> Read-strike: 0.557292, 0.541667, 0.416667, 0.375. The latter persists with 30% action noise, but not under deterministic first-card tie breaking. No human playtest or repository deployment was performed.
