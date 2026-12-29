/* Realistic par and reference active time per level and difficulty, from the observation-based
   expert (tools/calibration/par_calibration.js, 10 starts each, seeds 501-510; summary in
   docs/SCORING_CALIBRATION.md). par: median counted adjustments of the solved runs;
   time: their median active time (s). Where the observer solved fewer than 6 of 10 starts the
   value of the easier difficulty is used (marked). Provisional until human play tests. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  AT.parTable = {
    1: { guided: { par: 27, time: 21 }, bench: { par: 38, time: 36 }, hard: { par: 40, time: 120 } },
    2: { guided: { par: 42, time: 43 }, bench: { par: 42, time: 42 }, hard: { par: 44, time: 136 } },
    3: { guided: { par: 20, time: 4 }, bench: { par: 24, time: 5 }, hard: { par: 28, time: 10 } },
    4: { guided: { par: 34, time: 7 }, bench: { par: 57, time: 11 }, hard: { par: 66, time: 25 } },
    5: { guided: { par: 47, time: 9 }, bench: { par: 75, time: 15 }, hard: { par: 92, time: 32 } },
    6: { guided: { par: 20, time: 4 }, bench: { par: 20, time: 4 }, hard: { par: 22, time: 8 } },
    7: { guided: { par: 270, time: 111 }, bench: { par: 339, time: 150 }, hard: { par: 339, time: 150 } /* from the easier difficulty */ },
    8: { guided: { par: 16, time: 15 }, bench: { par: 16, time: 15 }, hard: { par: 72, time: 268 } },
    9: { guided: { par: 13, time: 2 }, bench: { par: 16, time: 3 }, hard: { par: 16, time: 12 } },
    10: { guided: { par: 38, time: 18 }, bench: { par: 55, time: 24 }, hard: { par: 78, time: 126 } },
    11: { guided: { par: 402, time: 314 }, bench: { par: 402, time: 314 } /* from the easier difficulty */, hard: { par: 402, time: 314 } /* from the easier difficulty */ },
    12: { guided: { par: 38, time: 18 }, bench: { par: 48, time: 23 }, hard: { par: 56, time: 86 } },
    13: { guided: { par: 36, time: 12 }, bench: { par: 68, time: 24 }, hard: { par: 124, time: 178 } },
  };
})(globalThis);
