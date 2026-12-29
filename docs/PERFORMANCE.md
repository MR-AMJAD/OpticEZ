# OpticEZ 0.9.0 performance report

These measurements cover the updated Level 8 and 12 labels on one Windows 11 PC with an NVIDIA GeForce RTX 4060 Ti. Results apply only to this machine. The HTML SHA-256 is `da922d096d44c332f41c83f41c67aff95d8a2911de0a7fcbf2c6ddd836f12c80`.

## Method

`python tools/measure_performance.py --mode gpu|software|nowebgl` (in the package; every path comes from its
arguments). Raw numbers: `docs/performance/090_performance_*.json`. Each record names the page's SHA-256, the
browser, the renderer, the window and the date. The tool's first lines define every figure.

* Every row is 3 runs, each in a **fresh browser with a new profile**, in a 1920 × 1080 window. Values are median /
  95th percentile in milliseconds over the runs (or over all frames of the runs).
* **Default start-up.** OpticEZ always opens on Level 1; it has no way to open straight into another experiment, and
  none was added for measuring. So every start-up column is the **default start-up (Level 1)** at the row's 3D quality,
  whatever level the row is for. The row's level is then loaded and timed on its own (*requested experiment load*,
  from the call). The quality is set before the page's scripts run, so the first scene is already built at it.
* **Controls present** (the knob buttons exist), **controls visible** (one is laid out, shown and enabled), **first
  input** (a real ArrowRight key press sent through the browser's input pipeline, as soon as a control is visible,
  was accepted by OpticEZ: the move count and the knob's turns changed; the time given is the key event's own time
  stamp, and the tool may confirm the change a little later), **first response** (the
  first animation frame in which the page shows that move: the move counter on screen changed). Separately, *first
  beam change* (the instrument picture and the beam errors both changed) is in the records; it is missing for runs
  whose first turn only took up the mount's backlash, which moves no beam, as a real mount does.
* Names in the records: `navigation_to_dom_ms`, `app_initialized_ms`, `default_models_ms`, `controls_present_ms`,
  `controls_visible_ms`, `first_input_ms`, `first_response_ms`, `first_beam_change_ms`,
  `default_render_submitted_ms`, `default_render_completed_ms`, `default_animation_frame_ms`,
  `requested_experiment_load_ms`, `quality_rebuild_ms`, `warm_reload_models_ms`, `instrument_redraw_ms`,
  `js_submit_ms`, `gpu_ms`, `frame_interval_ms`, `js_heap_mb`.
* **Render submitted** (the first 3D render call has returned: the commands are handed to WebGL) and **render
  completed** (a WebGL2 fence placed after that call has signalled: the graphics work queued so far is complete). Neither is the
  moment a picture reaches the screen: **no figure here measures physical display presentation**; browsers offer no
  interface for it.
* *Requested experiment load* and *quality rebuild* end when a render has completed (fence). *Warm reload*: a reload
  in the same profile until the default models exist again. *Instrument redraw*: one knob step and a full redraw of
  the instruments and both bench views, 120 times. *Script per 3D frame* and *GPU per frame*
  (`EXT_disjoint_timer_query_webgl2`) while the camera turns for 8 s, so every frame is drawn (a still bench draws
  nothing). *Frame interval*: time between animation frames over the same 8 s. *JS heap*: the JavaScript heap only,
  not the browser's whole memory.
* **What first input does not say.** It is the time of the first key press that was accepted. It does not show that
  every earlier press would have been refused; that was not measured.
* **The load on the machine was not controlled.** Other applications could use the same resources. Start-up times depend on it strongly; compare only figures measured in the same session.
* The three kinds of result (graphics card, software WebGL, WebGL off) describe different ways of drawing and are kept
  apart. None of them stands for another.



## What the numbers say

* **Chrome with the graphics card** reached a median first response of 2.90 s at default start-up in the Level 7 High runs. The Level 7 median frame interval was 16.7 ms. The measurement tool recorded one browser stall and restarted that sample.

* **Edge with the graphics card** reached a median first response of 3.10 s at default start-up in the Level 7 High runs. The Level 7 median frame interval was 16.7 ms. The measurement tool recorded no browser stalls.

* **Chrome with software WebGL** reached a median first response of 2.05 s at default start-up in the Level 7 High runs. The Level 7 median frame interval was 583.4 ms. The measurement tool recorded no browser stalls.

* **Chrome without WebGL** reached a median first response of 0.55 s at default start-up in the Level 7 High runs. The measurement tool recorded no browser stalls.

Each table reports completed samples. The corresponding JSON includes the stall records. These results do not predict performance on other computers or phones.

## Chrome, graphics card

Chrome/159.0.8154.108, renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti (0x00002803) Direct3D11 vs_5_0 ps_5_0, D3D11)`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `da922d096d44c332…`, measured 2026-12-29 17:42:16 UTC. Browser stalls: 1.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 2872 / 2914 | 1249 / 1253 | 1249 / 1253 | 1249 / 1253 | 1253 / 1257 | 2872 / 2914 | 2902 / 2940 | 2866 / 2909 | 3066 / 3117 |
| L7 medium | 2895 / 2904 | 1220 / 1224 | 1220 / 1224 | 1220 / 1224 | 1224 / 1229 | 2895 / 2904 | 2920 / 2930 | 2889 / 2897 | 3012 / 3099 |
| L7 low | 2122 / 2136 | 1131 / 1158 | 1131 / 1158 | 1131 / 1158 | 1134 / 1164 | 2123 / 2136 | 2150 / 2163 | 2114 / 2130 | 2253 / 2327 |
| L1 high | 2950 / 3031 | 1240 / 1266 | 1240 / 1266 | 1240 / 1267 | 1244 / 1271 | 2905 / 2950 | 2930 / 2976 | 2900 / 2944 | 3033 / 3116 |
| L8 high | 2946 / 3000 | 1230 / 1282 | 1230 / 1283 | 1230 / 1283 | 1235 / 1286 | 2946 / 2999 | 2974 / 3028 | 2941 / 2993 | 3154 / 3201 |
| L11 high | 2933 / 3086 | 1307 / 1411 | 1307 / 1411 | 1307 / 1411 | 1311 / 1417 | 2933 / 3086 | 2961 / 3117 | 2927 / 3080 | 3135 / 3281 |
| L12 high | 2900 / 2941 | 1253 / 1270 | 1253 / 1270 | 1253 / 1270 | 1257 / 1275 | 2900 / 2941 | 2927 / 2968 | 2893 / 2936 | 3092 / 3126 |
| L13 high | 2962 / 3040 | 1328 / 1330 | 1328 / 1330 | 1328 / 1330 | 1330 / 1334 | 2962 / 3040 | 3068 / 3114 | 2957 / 3035 | 3159 / 3161 |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 758 / 788 | 324 / 325 | 376 / 388 | 1.9 / 3.1 | 2.1 / 4.5 | 2.6 / 6.2 | 16.7 / 16.8 / 33.5 | 99.0% / 1.0% / 0.1% / 0.0% | 54.2 |
| L7 medium | 711 / 727 | 235 / 242 | 313 / 392 | 2.0 / 3.9 | 2.3 / 4.5 | 2.6 / 6.6 | 16.7 / 16.8 / 17.8 | 98.9% / 1.1% / 0.0% / 0.0% | 45.2 |
| L7 low | 588 / 590 | 189 / 196 | 254 / 285 | 2.1 / 4.5 | 1.9 / 3.4 | 1.8 / 5.8 | 16.7 / 16.8 / 17.8 | 99.0% / 1.0% / 0.0% / 0.0% | 33.5 |
| L1 high | 55.6 / 147 | 318 / 348 | 367 / 412 | 2.0 / 3.6 | 2.1 / 3.8 | 3.8 / 11.5 | 16.7 / 16.9 / 17.7 | 99.3% / 0.7% / 0.0% / 0.0% | 51.0 |
| L8 high | 1300 / 1314 | 416 / 429 | 380 / 382 | 3.5 / 5.3 | 2.5 / 4.6 | 3.6 / 6.8 | 16.7 / 16.8 / 18.1 | 99.0% / 1.0% / 0.0% / 0.0% | 64.8 |
| L11 high | 1413 / 1467 | 374 / 411 | 380 / 410 | 2.6 / 4.9 | 2.6 / 5.2 | 3.6 / 17.9 | 16.7 / 16.9 / 83.4 | 98.3% / 1.1% / 0.3% / 0.3% | 54.2 |
| L12 high | 1010 / 1054 | 405 / 422 | 381 / 395 | 1.4 / 2.8 | 2.7 / 5.1 | 2.7 / 17.8 | 16.7 / 16.9 / 33.4 | 98.7% / 1.1% / 0.2% / 0.0% | 57.5 |
| L13 high | 1456 / 1462 | 485 / 502 | 420 / 438 | 2.3 / 3.9 | 3.0 / 6.1 | 3.1 / 17.0 | 16.7 / 16.9 / 33.3 | 99.0% / 1.0% / 0.1% / 0.0% | 73.1 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 6 of 24.

## Edge, graphics card

Edg/159.0.4402.72, renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti (0x00002803) Direct3D11 vs_5_0 ps_5_0, D3D11)`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `da922d096d44c332…`, measured 2026-12-29 17:51:05 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 1436 / 1480 | 1440 / 1484 | 1440 / 1484 | 1440 / 1484 | 1440 / 1484 | 3059 / 3090 | 3096 / 3146 | 3047 / 3078 | 3059 / 3090 |
| L7 medium | 1377 / 2957 | 1338 / 1381 | 1338 / 1381 | 1338 / 1381 | 1342 / 1382 | 2964 / 2979 | 3002 / 3032 | 2951 / 2965 | 2964 / 2979 |
| L7 low | 1326 / 1383 | 1331 / 1387 | 1331 / 1387 | 1331 / 1387 | 1331 / 1387 | 2296 / 2335 | 2348 / 2361 | 2285 / 2323 | 2296 / 2334 |
| L1 high | 1465 / 3192 | 1469 / 1509 | 1469 / 1509 | 1469 / 1509 | 1470 / 1512 | 3037 / 3197 | 3099 / 3232 | 3029 / 3186 | 3037 / 3194 |
| L8 high | 1459 / 3218 | 1463 / 1556 | 1463 / 1556 | 1463 / 1556 | 1463 / 1559 | 3033 / 3224 | 3073 / 3267 | 3020 / 3212 | 3033 / 3224 |
| L11 high | 3012 / 3061 | 1410 / 1462 | 1410 / 1462 | 1410 / 1462 | 1414 / 1462 | 3065 / 3079 | 3117 / 3123 | 3054 / 3067 | 3063 / 3078 |
| L12 high | 1337 / 1364 | 1341 / 1369 | 1342 / 1369 | 1342 / 1369 | 1342 / 1369 | 2980 / 2989 | 3029 / 3031 | 2967 / 2978 | 2979 / 2990 |
| L13 high | 886 / 1366 | 888 / 1370 | 888 / 1370 | 888 / 1370 | 888 / 1370 | 1816 / 2994 | 1855 / 3029 | 1811 / 2981 | 1816 / 2994 |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 759 / 762 | 298 / 298 | 381 / 412 | 1.9 / 3.5 | 2.2 / 3.8 | 3.0 / 16.7 | 16.7 / 16.8 / 33.5 | 99.0% / 0.8% / 0.1% / 0.0% | 51.0 |
| L7 medium | 684 / 700 | 210 / 223 | 304 / 321 | 1.8 / 3.3 | 2.1 / 3.9 | 1.9 / 15.0 | 16.7 / 16.8 / 17.4 | 98.9% / 1.1% / 0.0% / 0.0% | 48.1 |
| L7 low | 594 / 610 | 164 / 173 | 265 / 274 | 1.9 / 3.3 | 1.7 / 3.4 | 0.9 / 16.3 | 16.7 / 16.8 / 50.0 | 98.3% / 1.2% / 0.4% / 0.1% | 35.6 |
| L1 high | 47.2 / 73.7 | 315 / 360 | 396 / 398 | 2.0 / 2.7 | 2.1 / 3.0 | 4.1 / 16.8 | 16.7 / 16.8 / 17.7 | 99.0% / 1.0% / 0.0% / 0.0% | 54.2 |
| L8 high | 1275 / 1285 | 414 / 416 | 383 / 403 | 3.5 / 6.0 | 2.6 / 5.5 | 3.6 / 6.8 | 16.7 / 16.8 / 17.7 | 99.2% / 0.8% / 0.0% / 0.0% | 68.9 |
| L11 high | 1376 / 1403 | 358 / 359 | 377 / 378 | 2.5 / 3.8 | 2.6 / 5.3 | 2.5 / 17.5 | 16.7 / 16.8 / 18.0 | 98.5% / 1.5% / 0.0% / 0.0% | 61.0 |
| L12 high | 991 / 1017 | 337 / 347 | 389 / 390 | 1.3 / 2.1 | 2.3 / 3.9 | 2.7 / 17.3 | 16.7 / 16.8 / 33.4 | 98.9% / 1.0% / 0.1% / 0.0% | 64.8 |
| L13 high | 800 / 1369 | 240 / 404 | 399 / 418 | 2.1 / 3.5 | 2.6 / 4.3 | 3.7 / 6.5 | 16.7 / 16.8 / 17.4 | 98.5% / 1.5% / 0.0% / 0.0% | 141 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 0 of 24.

## Chrome, software WebGL (SwiftShader)

Chrome/159.0.8154.108, renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `da922d096d44c332…`, measured 2026-12-29 18:06:35 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 1984 / 2002 | 1061 / 1066 | 1061 / 1066 | 1061 / 1066 | 1065 / 1070 | 1985 / 2003 | 2048 / 2079 | 1979 / 1998 | 3852 / 3885 |
| L7 medium | 1045 / 1900 | 976 / 1050 | 976 / 1050 | 976 / 1050 | 976 / 1050 | 1901 / 2052 | 1946 / 2382 | 1895 / 2000 | 4452 / 4595 |
| L7 low | 1032 / 1610 | 982 / 1036 | 982 / 1036 | 982 / 1036 | 983 / 1037 | 1614 / 1804 | 1698 / 2707 | 1607 / 1734 | 2710 / 2759 |
| L1 high | 1996 / 2055 | 1055 / 1080 | 1055 / 1080 | 1055 / 1080 | 1063 / 1080 | 1997 / 2055 | 2119 / 2290 | 1991 / 2050 | 4563 / 4565 |
| L8 high | 1126 / 2061 | 1071 / 1130 | 1071 / 1130 | 1071 / 1130 | 1075 / 1130 | 2061 / 2078 | 2112 / 2402 | 2027 / 2052 | 4564 / 4836 |
| L11 high | 696 / 1442 | 693 / 699 | 693 / 699 | 693 / 699 | 695 / 699 | 1423 / 1442 | 1459 / 1477 | 1420 / 1439 | 4339 / 4342 |
| L12 high | 1424 / 2061 | 699 / 1094 | 699 / 1094 | 699 / 1094 | 701 / 1101 | 1424 / 2062 | 1504 / 2127 | 1420 / 2052 | 4430 / 4464 |
| L13 high | 1974 / 2168 | 1101 / 1133 | 1101 / 1133 | 1101 / 1133 | 1105 / 1137 | 1974 / 2168 | 2234 / 2235 | 1968 / 2161 | 4490 / 4620 |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 3426 / 3938 | 1584 / 1894 | 3477 / 3477 | 2.4 / 16.9 | 5.7 / 24.3 | 563 / 604 | 583.4 / 1200.0 / 1283.2 | 4.4% / 0.0% / 15.6% / 80.0% | 45.2 |
| L7 medium | 2418 / 2596 | 1514 / 1848 | 2677 / 3539 | 6.9 / 298 | 3.0 / 275 | 376 / 427 | 433.3 / 816.6 / 900.0 | 5.0% / 0.0% / 8.3% / 86.7% | 35.6 |
| L7 low | 944 / 966 | 482 / 588 | 1138 / 2292 | 93.9 / 117 | 1.7 / 92.3 | 104 / 124 | 150.0 / 166.7 / 200.0 | 0.0% / 0.0% / 0.0% / 100.0% | 31.6 |
| L1 high | 1974 / 2046 | 1505 / 1514 | 3189 / 3641 | 2.3 / 23.1 | 7.1 / 28.1 | 611 / 701 | 650.0 / 1350.0 / 1400.0 | 2.4% / 0.0% / 21.4% / 76.2% | 45.2 |
| L8 high | 2370 / 2721 | 2743 / 2748 | 2574 / 2859 | 3.7 / 49.8 | 2.7 / 37.8 | 655 / 696 | 699.9 / 750.0 / 883.3 | 2.4% / 0.0% / 7.1% / 90.5% | 57.5 |
| L11 high | 2622 / 2647 | 2037 / 2090 | 1881 / 1932 | 2.9 / 5.8 | 2.3 / 3.3 | 623 / 647 | 649.9 / 1333.3 / 1333.3 | 2.4% / 0.0% / 11.9% / 85.7% | 51.0 |
| L12 high | 2667 / 3211 | 1793 / 2394 | 2935 / 3100 | 1.6 / 9.1 | 3.2 / 23.3 | 620 / 761 | 649.9 / 1333.3 / 1333.4 | 9.5% / 0.0% / 14.3% / 76.2% | 54.2 |
| L13 high | 3708 / 4604 | 3048 / 3191 | 3840 / 4219 | 2.7 / 20.4 | 7.8 / 44.3 | 799 / 856 | 833.3 / 1699.9 / 1733.3 | 17.1% / 0.0% / 5.7% / 77.1% | 64.8 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 9 of 24.

## Chrome, WebGL turned off

Chrome/159.0.8154.108, renderer `none`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `da922d096d44c332…`, measured 2026-12-29 17:57:49 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 148 / 296 | 290 / 312 | – | 290 / 312 | 290 / 312 | 311 / 339 | 545 / 617 | – | – |
| L7 medium | 382 / 396 | 398 / 537 | – | 398 / 537 | 399 / 538 | 428 / 568 | 706 / 742 | – | – |
| L7 low | 341 / 393 | 361 / 372 | – | 361 / 372 | 365 / 372 | 394 / 412 | 636 / 655 | – | – |
| L1 high | 345 / 388 | 364 / 427 | – | 364 / 427 | 364 / 428 | 394 / 460 | 649 / 726 | – | – |
| L8 high | 258 / 263 | 216 / 232 | – | 216 / 232 | 221 / 235 | 258 / 264 | 558 / 584 | – | – |
| L11 high | 388 / 441 | 433 / 472 | – | 433 / 472 | 433 / 472 | 471 / 502 | 736 / 756 | – | – |
| L12 high | 361 / 383 | 370 / 382 | – | 370 / 382 | 371 / 382 | 398 / 409 | 653 / 681 | – | – |
| L13 high | 228 / 232 | 198 / 203 | – | 198 / 203 | 202 / 206 | 228 / 233 | 507 / 517 | – | – |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 35.5 / 42.1 | – | 127 / 274 | 2.0 / 29.0 | – | – | – | – | 9.5 |
| L7 medium | 55.4 / 56.5 | – | 277 / 370 | 3.0 / 37.9 | – | – | – | – | 9.5 |
| L7 low | 88.8 / 89.1 | – | 344 / 380 | 15.3 / 45.2 | – | – | – | – | 9.5 |
| L1 high | 13.7 / 20.7 | – | 366 / 656 | 27.2 / 43.7 | – | – | – | – | 9.5 |
| L8 high | 40.4 / 60.9 | – | 228 / 565 | 30.4 / 50.7 | – | – | – | – | 9.5 |
| L11 high | 178 / 227 | – | 337 / 467 | 27.4 / 45.8 | – | – | – | – | 9.5 |
| L12 high | 26.6 / 33.9 | – | 542 / 571 | 1.4 / 13.7 | – | – | – | – | 9.5 |
| L13 high | 23.0 / 23.6 | – | 458 / 591 | 27.9 / 46.0 | – | – | – | – | 9.5 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 9 of 24.



## Earlier reports

The rc.6 report concluded from *first input* that the page "does not take" a key press before the first 3D picture is
ready. That is more than was measured, and it is withdrawn. The rc.6 and rc.5 figures were measured on the same PC
under other loads; they are not comparable with the figures here. rc.5's report had used labels that did not say what
was timed ("controls usable", "first 3D frame"); rc.6 replaced them with the names used above.
