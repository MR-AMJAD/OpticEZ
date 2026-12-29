# OpticEZ scoring calibration (by simulation only)

**No person has played for these numbers.** Every player below is a program. They show whether the score puts
habits in a sensible order; they do not show how people do, and the simulated par is not a human performance.
Calibration with people is outstanding: docs/PLAYTEST_PROTOCOL.md. The scoring rules are the same as in
rc.1; the proposals and the alternative at the end are not in the game.

## 1. What scripted players get

13 levels, 6 starts each, 78 attempts per line (`tools/calibration/scoring_study.js`). *expert* is the reference
expert, which stops as soon as the worst error is under 0.75 of its tolerance. *wasteful* first makes 6 random
wrong turns, then plays as the expert. *precise* is the expert going on to 0.35 of tolerance;
*preciseWasteful* the same after 6 wrong turns. *zigzag* overshoots and comes back on every turn; *split* cuts
each turn into small ones; *observer* uses only the instruments (Levels 7 and 11 left out, see section 3).

| Player | Difficulty | Finished | Mean score | 3 stars | Mean worst error | Counted adjustments | Knob travel (turns) | Excess travel (turns) | Reversals | Efficiency points (of 150) |
|---|---|---|---|---|---|---|---|---|---|---|
| precise | guided | 78/78 | 939 | 76 | 0.16 | 9.7 | 3.3 | 0.22 | 0.4 | 147 |
| preciseWasteful | guided | 78/78 | 903 | 47 | 0.16 | 15.4 | 3.8 | 0.78 | 4.5 | 128 |
| expert | guided | 78/78 | 903 | 50 | 0.33 | 8.6 | 3.1 | 0.08 | 0.3 | 148 |
| wasteful | guided | 78/78 | 869 | 26 | 0.32 | 14.4 | 3.7 | 0.63 | 4.4 | 129 |
| zigzag | guided | 78/78 | 801 | 0 | 0.33 | 20.0 | 9.3 | 6.29 | 9.1 | 104 |
| split | guided | 78/78 | 896 | 50 | 0.33 | 20.7 | 3.1 | 0.08 | 0.3 | 141 |
| observer | guided | 66/66 | 765 | 4 | 0.55 | 33.1 | 6.4 | 3.44 | 9.4 | 114 |
| precise | bench | 78/78 | 983 | 78 | 0.21 | 13.4 | 5.7 | 0.52 | 0.7 | 145 |
| preciseWasteful | bench | 78/78 | 957 | 74 | 0.18 | 19.7 | 6.3 | 1.14 | 4.9 | 132 |
| expert | bench | 78/78 | 945 | 51 | 0.38 | 12.3 | 5.6 | 0.46 | 0.5 | 146 |
| wasteful | bench | 78/78 | 918 | 48 | 0.36 | 18.7 | 6.2 | 1.08 | 4.6 | 133 |
| zigzag | bench | 78/78 | 846 | 7 | 0.38 | 29.8 | 16.9 | 11.70 | 11.8 | 103 |
| split | bench | 78/78 | 938 | 50 | 0.38 | 27.3 | 5.6 | 0.46 | 0.5 | 139 |
| observer | bench | 63/66 | 813 | 13 | 0.57 | 47.6 | 9.4 | 4.78 | 12.7 | 115 |
| precise | hard | 78/78 | 963 | 72 | 0.22 | 16.0 | 7.8 | 0.96 | 0.8 | 144 |
| preciseWasteful | hard | 78/78 | 949 | 72 | 0.21 | 22.3 | 8.4 | 1.52 | 4.9 | 134 |
| expert | hard | 78/78 | 922 | 45 | 0.39 | 14.9 | 7.7 | 0.90 | 0.7 | 144 |
| wasteful | hard | 78/78 | 911 | 50 | 0.37 | 21.3 | 8.3 | 1.46 | 4.8 | 134 |
| zigzag | hard | 78/78 | 803 | 1 | 0.39 | 36.9 | 23.1 | 16.33 | 13.3 | 101 |
| split | hard | 78/78 | 865 | 34 | 0.39 | 31.0 | 7.7 | 0.90 | 0.7 | 137 |
| observer | hard | 63/66 | 742 | 8 | 0.66 | 79.1 | 10.2 | 3.99 | 28.2 | 113 |

## 2. Why the wasteful player can get more three-star results

On Hard the wasteful player gets three stars 50 times and the expert 45 times; on Bench 48 and 51.

* The waste is punished: the wasteful player loses about 13 efficiency points on Bench and 10 on Hard, and its mean
  score is lower on both (918 against 945, and 911 against 922).
* Three stars also need a worst error of at most 0.5 of the tolerance and a steady hold. The expert does not aim
  for that: it stops anywhere under 0.75. Six random turns change where it happens to stop. In every pair of
  attempts where the wasteful player earned more stars (9 on Bench, 14 on Hard), its final worst error was the
  smaller one.
* When both go on to 0.35 the advantage is gone: 78 against 74 on Bench, 72 against 72 on Hard.

So it is luck in the stopping point of two scripted players near one threshold, not a reward for waste. It does
show that the efficiency category separates mild waste only weakly: par comes from the instrument-only
observer, which needs many more adjustments than the expert, so 6 extra turns seldom pass par.

The rc.1 text said "23 of 39" for the wasteful player on Bench, and the table beside it 47 of 78. Both are right for
their own run: 23 of 39 is the run with 3 starts per level (repeated here: 23 of 39 again), 47 of 78 the later one with 6.
The text should have named its run. (rc.2 gives 48 and 51 where the rc.1 table had 47 and 50; rc.1's released
code gives 48 and 51 too, so that table was probably made shortly before the last rc.1 change.)

## 3. Where par comes from, and where it is weak

Par is the median number of counted adjustments of the observer over 10 starts. Its plan with hidden values
known would need far fewer: 17 to 31 moves on Level 7, 5 on Level 11.

| Level, difficulty | Solved within 600 adjustments | 1,000 | 2,000 | 3,000 | Par in the game |
|---|---|---|---|---|---|
| 7 Guided | 10 of 10 | 10 | 10 | 10 | own median |
| 7 Bench | 8 of 10 | 10 | 10 | 10 | 339, the median of the 8 solved: it leaves out the two hardest starts (all ten: about 383) |
| 7 Hard | 0 of 10 | 7 | 8 | 9 | taken from Bench |
| 11 Guided | 8 of 10 | 10 | 10 | 10 | own median |
| 11 Bench | 2 of 10 | 3 | 5 | 10 | taken from Guided |
| 11 Hard | 0 of 10 | 0 | 1 | 7 | taken from Guided |
| 12 Bench | 7 of 10 | 7 | 7 | 8 | own median |
| 12 Hard | 6 of 10 | 6 | 6 | 8 | own median |

The observer searches step by step where a person reads a picture and plans, so on Levels 7 and 11 its count is
closer to an upper bound than to a typical value. A person who understands the level should land between the
plan (17 to 31, or 5) and the observer. Which value is fair cannot be found by simulation.

Repeating the calibration gives the same result with the rc.1 and the rc.2 engine, but not exactly the table in
the game: Level 5 43, 64 and 86 (table 47, 75, 92), Level 10 Bench 54.5 (55), Level 12 Bench 52 (48).

## 4. Other efficiency formulas tried

Three-star counts, expert against wasteful, 78 attempts each:

| Formula | Bench | Hard | |
|---|---|---|---|
| now: 0.6 par / adjustments + 0.4 useful travel | 51, 48 | 45, 50 | |
| par from the hidden-value plan | 47, 24 | 34, 18 | separates well, but asks people for what only a hidden-value plan can do |
| three times that plan | 51, 42 | 42, 41 | |
| more weight on travel | 51, 46 | 45, 48 | |
| travel only | 50, 39 | 43, 40 | |
| a cost per reversal | 51, 48 | 45, 48 | |

## 5. Proposals, not in the game

1. After the play test, set par from the median of group C for each level, first of all for Levels 7 and 11.
2. Until then, consider "three times the plan" or more weight on travel; both order the players better on Hard.
3. Refresh the three slightly outdated par entries of section 3 together with either change, not alone.

None is justified by simulation alone, so weights, thresholds and par are unchanged.

## 6. Comparison prepared for the play test

`tools/playtest/compare_scoring.py` will score every finished human attempt twice, offline, from the CSV export:

| Rule | Efficiency part (150 points); the other 850 points are the same |
|---|---|
| now | 0.6 × par / counted adjustments + 0.4 × useful travel / total travel |
| travel-heavy | 0.3 × par / counted adjustments + 0.7 × useful travel / total travel |

The alternative is the "more weight on travel" line of section 4. It was fixed here, before any person has played, so that it
cannot be fitted to the result. It depends less on par, which is weakest on Levels 7 and 11. In the simulation it changed little (three
stars for expert and wasteful: 51 and 46 on Bench, 45 and 48 on Hard), so there is no simulated reason to prefer it.

The tool first works out the game's own efficiency points and stars again and leaves out, by name, any row where they differ. It then
shows scores and stars under both rules, the attempts whose stars would change, and how often the attempt with the higher care
rating (given before the score is seen) has the higher score. It gives no verdict. A change of rule needs a clear advantage
there, no harm to people who explore on purpose, and confirmation with other participants.

Test group 34 checks the tool on 60 attempts of scripted players, exported by the app. No human attempt exists yet.

**Splitting a turn.** On Guided and Bench, 80 tiny turns in a row score exactly as one turn (520 starts each). On Hard the total moves
either way, because creep and drift depend on when the knob is turned: tiny turns scored higher in 199 starts, the same in 48
and lower in 273, by 8 points less on average. So splitting is no trick for more points, but single results on Hard do vary by chance.
