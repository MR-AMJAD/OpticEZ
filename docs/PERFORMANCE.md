# OpticEZ 0.9.0: performance report

Measured on 28 December 2026 on **one** Windows 11 PC with an NVIDIA GeForce RTX 4060 Ti, before the Level 8 and 12 label adjustments
(`OpticEZ_0.9.0.html`, SHA-256 `cbc69819fde3d06f215a2728610f975b4c239e6006628e69527b72336e3e3e11`). These numbers describe this machine only. Phones, tablets,
integrated graphics, other operating systems, Firefox and Safari were **not measured**.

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
* **The load on the machine was not controlled.** Other programs ran on the PC, among them calculations of another
  project. Start-up times depend on it strongly; compare only figures measured in the same session.
* The three kinds of result (graphics card, software WebGL, WebGL off) describe different ways of drawing and are kept
  apart. None of them stands for another.

## What the numbers say

* **Graphics card (Chrome and Edge):** frames at the display's 60 Hz while the camera turns (median interval 16.7 ms,
  about 99% of frames within 17 ms, none above 20 ms). A full instrument redraw takes 1 to 2 ms at the median. A requested
  experiment loads in 0.3 to 0.8 s (Level 1, already open: about 0.03 s).
* **Start-up on the graphics card:** the knobs are visible 0.7 to 0.9 s after navigation starts, and the first accepted
  key press is at 1.3 to 1.9 s (medians of the rows). The move then shows within about 0.1 s. In these runs the first
  acceptance came close to the moment the first 3D picture was handed to WebGL.
* **Software WebGL (the processor draws the 3D):** a frame every 0.4 to 0.7 s at High and Medium and about 0.12 s at Low,
  at 1920 × 1080. The instruments, which are drawn in 2D, redraw in 2 to 4 ms at the median. **Use Low quality or the
  top view on a computer without a graphics card.**
* **WebGL off:** controls visible at 0.3 to 0.4 s, first accepted key at 0.4 to 0.5 s, its effect visible about 0.2 to 0.3 s
  after that. The quality setting has no effect here.
* **Backlash:** in 18 of the 96 runs the first key turn only took up the mount's backlash and moved no beam, as a real
  mount does; *first beam change* is missing for those runs.
* **0.9.0 against rc.6.1:** the page differs in texts and in the address of the project on GitHub, not in anything that
  calculates or draws. The PC was less busy than for earlier reports, so shorter times here are no improvement of the page.

All 96 runs were completed at the first attempt; no browser had to be started again.

## Chrome, graphics card

Chrome/159.0.8154.108, renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti (0x00002803) Direct3D11 vs_5_0 ps_5_0, D3D11)`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `cbc69819fde3d06f…`, measured 2026-12-29 03:52:34 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 770 / 1718 | 772 / 810 | 772 / 810 | 772 / 810 | 772 / 812 | 1718 / 1722 | 1735 / 1811 | 1715 / 1719 | 1722 / 1831 |
| L7 medium | 1633 / 1752 | 744 / 810 | 744 / 810 | 744 / 810 | 746 / 812 | 1637 / 1752 | 1729 / 1768 | 1634 / 1749 | 1747 / 1864 |
| L7 low | 1272 / 1335 | 770 / 792 | 770 / 792 | 770 / 792 | 770 / 794 | 1305 / 1335 | 1318 / 1349 | 1301 / 1332 | 1363 / 1422 |
| L1 high | 991 / 1735 | 810 / 995 | 810 / 995 | 810 / 995 | 812 / 995 | 1736 / 2026 | 1807 / 2121 | 1732 / 2022 | 1850 / 2026 |
| L8 high | 1686 / 1705 | 779 / 826 | 779 / 826 | 779 / 826 | 781 / 826 | 1705 / 1724 | 1721 / 1741 | 1702 / 1720 | 1801 / 1817 |
| L11 high | 821 / 1705 | 794 / 824 | 794 / 824 | 794 / 824 | 796 / 825 | 1705 / 1725 | 1759 / 1815 | 1702 / 1722 | 1725 / 1827 |
| L12 high | 1679 / 1702 | 775 / 806 | 775 / 806 | 775 / 806 | 777 / 808 | 1679 / 1702 | 1716 / 1760 | 1676 / 1699 | 1771 / 1811 |
| L13 high | 818 / 1650 | 747 / 821 | 747 / 821 | 747 / 821 | 749 / 821 | 1650 / 1733 | 1666 / 1823 | 1647 / 1729 | 1733 / 1772 |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 435 / 457 | 158 / 162 | 224 / 249 | 1.1 / 1.7 | 1.4 / 2.3 | 3.3 / 6.2 | 16.7 / 16.8 / 17.4 | 99.5% / 0.5% / 0.0% / 0.0% | 57.5 |
| L7 medium | 375 / 428 | 122 / 132 | 182 / 185 | 1.1 / 1.7 | 1.2 / 2.1 | 2.6 / 6.1 | 16.7 / 16.8 / 17.5 | 99.1% / 0.9% / 0.0% / 0.0% | 45.2 |
| L7 low | 331 / 347 | 89.9 / 93.4 | 176 / 192 | 1.1 / 1.9 | 1.0 / 1.9 | 3.0 / 6.4 | 16.7 / 16.8 / 17.4 | 99.2% / 0.8% / 0.0% / 0.0% | 33.5 |
| L1 high | 19.2 / 35.1 | 209 / 244 | 252 / 276 | 1.0 / 1.9 | 1.4 / 2.4 | 4.1 / 6.7 | 16.7 / 16.9 / 17.9 | 99.4% / 0.6% / 0.0% / 0.0% | 87.5 |
| L8 high | 697 / 724 | 204 / 214 | 232 / 252 | 1.9 / 3.2 | 1.6 / 2.7 | 4.2 / 6.3 | 16.7 / 16.8 / 17.3 | 99.6% / 0.4% / 0.0% / 0.0% | 68.9 |
| L11 high | 764 / 774 | 174 / 195 | 237 / 238 | 1.5 / 2.6 | 1.5 / 2.5 | 4.7 / 8.7 | 16.7 / 16.8 / 17.8 | 99.4% / 0.6% / 0.0% / 0.0% | 54.2 |
| L12 high | 558 / 577 | 196 / 196 | 220 / 258 | 0.9 / 1.4 | 1.6 / 2.6 | 3.8 / 14.9 | 16.7 / 16.8 / 17.4 | 99.4% / 0.6% / 0.0% / 0.0% | 125 |
| L13 high | 797 / 807 | 220 / 225 | 226 / 240 | 1.3 / 2.2 | 1.8 / 3.0 | 4.2 / 6.1 | 16.7 / 16.8 / 17.4 | 99.0% / 1.0% / 0.0% / 0.0% | 141 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 7 of 24.

## Edge, graphics card

Edg/159.0.4402.72, renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti (0x00002803) Direct3D11 vs_5_0 ps_5_0, D3D11)`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `cbc69819fde3d06f…`, measured 2026-12-29 03:58:25 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 925 / 1808 | 905 / 927 | 905 / 927 | 905 / 927 | 905 / 927 | 1821 / 1846 | 1847 / 1882 | 1816 / 1842 | 1821 / 1846 |
| L7 medium | 826 / 914 | 828 / 916 | 828 / 916 | 828 / 916 | 828 / 916 | 1722 / 1851 | 1756 / 1870 | 1718 / 1845 | 1722 / 1850 |
| L7 low | 821 / 836 | 823 / 838 | 823 / 838 | 823 / 838 | 823 / 838 | 1364 / 1368 | 1380 / 1387 | 1359 / 1364 | 1363 / 1367 |
| L1 high | 941 / 1152 | 944 / 1155 | 944 / 1155 | 944 / 1155 | 944 / 1155 | 1850 / 2060 | 1871 / 2092 | 1846 / 2053 | 1850 / 2060 |
| L8 high | 944 / 953 | 946 / 955 | 946 / 955 | 946 / 955 | 946 / 955 | 1842 / 1857 | 1892 / 1915 | 1837 / 1853 | 1841 / 1942 |
| L11 high | 941 / 1817 | 937 / 943 | 937 / 943 | 937 / 943 | 937 / 943 | 1832 / 1847 | 1865 / 1869 | 1828 / 1841 | 1832 / 1847 |
| L12 high | 946 / 1771 | 888 / 948 | 888 / 948 | 888 / 948 | 888 / 948 | 1795 / 1825 | 1815 / 1848 | 1790 / 1820 | 1794 / 1824 |
| L13 high | 898 / 1733 | 895 / 901 | 895 / 901 | 895 / 901 | 896 / 901 | 1810 / 1813 | 1835 / 1843 | 1806 / 1808 | 1810 / 1812 |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 452 / 454 | 171 / 179 | 215 / 226 | 1.1 / 1.8 | 1.3 / 2.2 | 3.2 / 16.2 | 16.7 / 16.8 / 17.7 | 99.4% / 0.6% / 0.0% / 0.0% | 51.0 |
| L7 medium | 400 / 426 | 107 / 134 | 200 / 201 | 1.1 / 1.7 | 1.2 / 2.2 | 3.0 / 6.3 | 16.7 / 16.8 / 17.5 | 99.8% / 0.2% / 0.0% / 0.0% | 42.6 |
| L7 low | 338 / 358 | 87.5 / 90.0 | 151 / 155 | 1.2 / 1.9 | 1.0 / 1.7 | 2.0 / 6.2 | 16.7 / 16.8 / 17.7 | 99.2% / 0.8% / 0.0% / 0.0% | 31.6 |
| L1 high | 31.9 / 35.7 | 229 / 234 | 231 / 260 | 1.1 / 1.8 | 1.3 / 2.2 | 3.1 / 16.4 | 16.7 / 16.8 / 17.6 | 99.5% / 0.5% / 0.0% / 0.0% | 48.1 |
| L8 high | 718 / 722 | 209 / 222 | 238 / 251 | 2.0 / 3.1 | 1.5 / 2.6 | 3.7 / 17.1 | 16.7 / 16.8 / 17.5 | 98.9% / 1.1% / 0.0% / 0.0% | 73.1 |
| L11 high | 766 / 775 | 206 / 210 | 214 / 217 | 1.4 / 2.3 | 1.4 / 2.5 | 2.8 / 16.0 | 16.7 / 16.8 / 17.7 | 99.2% / 0.8% / 0.0% / 0.0% | 54.2 |
| L12 high | 577 / 585 | 190 / 194 | 217 / 227 | 0.8 / 1.3 | 1.5 / 2.8 | 3.7 / 7.3 | 16.7 / 16.8 / 17.7 | 99.1% / 0.9% / 0.0% / 0.0% | 125 |
| L13 high | 800 / 812 | 235 / 285 | 218 / 226 | 1.3 / 2.0 | 1.7 / 2.9 | 3.1 / 5.9 | 16.7 / 16.8 / 17.5 | 98.9% / 1.1% / 0.0% / 0.0% | 77.6 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 5 of 24.

## Chrome, software WebGL (SwiftShader)

Chrome/159.0.8154.108, renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `cbc69819fde3d06f…`, measured 2026-12-29 04:12:57 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 1071 / 1130 | 1076 / 1134 | 1076 / 1134 | 1076 / 1134 | 1076 / 1134 | 2012 / 2072 | 2363 / 2435 | 1983 / 2022 | 4861 / 4870 |
| L7 medium | 1051 / 1055 | 1056 / 1060 | 1056 / 1060 | 1056 / 1060 | 1056 / 1060 | 2045 / 2080 | 2386 / 2425 | 2005 / 2042 | 4443 / 4490 |
| L7 low | 578 / 1031 | 581 / 1036 | 581 / 1036 | 581 / 1036 | 581 / 1036 | 1102 / 1759 | 1157 / 2078 | 1097 / 1672 | 1988 / 2630 |
| L1 high | 762 / 764 | 764 / 769 | 764 / 769 | 764 / 769 | 764 / 769 | 1513 / 1516 | 1550 / 1556 | 1510 / 1512 | 4437 / 4457 |
| L8 high | 1593 / 1594 | 780 / 806 | 780 / 806 | 781 / 806 | 782 / 808 | 1593 / 1594 | 1626 / 1632 | 1590 / 1591 | 4068 / 4584 |
| L11 high | 803 / 813 | 807 / 815 | 807 / 816 | 807 / 816 | 807 / 816 | 1535 / 1541 | 1569 / 1582 | 1532 / 1537 | 4544 / 4584 |
| L12 high | 756 / 1566 | 758 / 799 | 758 / 799 | 758 / 799 | 758 / 801 | 1501 / 1566 | 1538 / 1603 | 1496 / 1560 | 4387 / 4438 |
| L13 high | 804 / 1535 | 802 / 808 | 802 / 808 | 802 / 808 | 802 / 808 | 1535 / 1549 | 1573 / 1581 | 1530 / 1544 | 4538 / 4569 |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 2768 / 2883 | 1887 / 2244 | 3101 / 3156 | 2.3 / 16.9 | 6.4 / 28.7 | 565 / 667 | 583.2 / 1216.6 / 1266.6 | 2.2% / 0.0% / 17.8% / 80.0% | 45.2 |
| L7 medium | 2504 / 3043 | 2246 / 2263 | 1796 / 2328 | 4.2 / 224 | 4.6 / 207 | 378 / 470 | 433.3 / 833.4 / 1033.2 | 11.5% / 0.0% / 3.3% / 85.2% | 37.8 |
| L7 low | 554 / 1589 | 491 / 491 | 1623 / 2537 | 2.3 / 108 | 1.8 / 68.8 | 85.3 / 112 | 116.7 / 150.1 / 183.4 | 0.0% / 0.0% / 2.1% / 97.9% | 29.8 |
| L1 high | 1321 / 1387 | 1317 / 1326 | 2084 / 2267 | 2.0 / 2.7 | 2.2 / 2.9 | 576 / 654 | 600.0 / 1299.9 / 1533.4 | 2.3% / 0.0% / 29.5% / 68.2% | 45.2 |
| L8 high | 1804 / 1904 | 2461 / 2562 | 2438 / 2998 | 3.6 / 4.3 | 2.6 / 3.1 | 593 / 650 | 633.3 / 700.0 / 716.7 | 0.0% / 0.0% / 11.1% / 88.9% | 57.5 |
| L11 high | 2581 / 2674 | 2034 / 2056 | 2149 / 2162 | 2.8 / 5.4 | 2.1 / 3.2 | 627 / 658 | 666.6 / 1316.6 / 1333.4 | 2.5% / 0.0% / 20.0% / 77.5% | 51.0 |
| L12 high | 2197 / 2248 | 1757 / 1779 | 2141 / 2361 | 1.5 / 2.0 | 2.8 / 3.3 | 533 / 560 | 566.6 / 1133.2 / 1166.5 | 4.4% / 0.0% / 24.4% / 71.1% | 54.2 |
| L13 high | 3544 / 3580 | 2950 / 2960 | 2663 / 3400 | 2.3 / 3.3 | 3.0 / 3.7 | 696 / 721 | 733.2 / 1450.0 / 1466.6 | 5.1% / 0.0% / 33.3% / 61.5% | 64.8 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 2 of 24.

## Chrome, WebGL turned off

Chrome/159.0.8154.108, renderer `none`, window 1920 × 1080, 3 fresh browsers per row, page SHA-256 `cbc69819fde3d06f…`, measured 2026-12-29 04:04:30 UTC. Browser stalls: none.

Start-up (default experiment, Level 1, at the row's quality), median / 95th percentile in ms from navigation start:

| Row | DOMContentLoaded end | App initialised | Models ready | Controls present | Controls visible | First input | First response | Render submitted | Render completed (fence) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 325 / 330 | 346 / 350 | – | 346 / 350 | 346 / 351 | 374 / 379 | 625 / 632 | – | – |
| L7 medium | 346 / 357 | 366 / 399 | – | 366 / 399 | 366 / 400 | 394 / 433 | 645 / 680 | – | – |
| L7 low | 334 / 335 | 354 / 364 | – | 354 / 364 | 355 / 364 | 382 / 394 | 647 / 678 | – | – |
| L1 high | 373 / 390 | 388 / 430 | – | 388 / 430 | 388 / 430 | 415 / 462 | 675 / 707 | – | – |
| L8 high | 220 / 325 | 345 / 428 | – | 345 / 428 | 345 / 429 | 374 / 456 | 624 / 633 | – | – |
| L11 high | 417 / 422 | 376 / 423 | – | 376 / 423 | 381 / 423 | 423 / 459 | 694 / 708 | – | – |
| L12 high | 203 / 417 | 386 / 504 | – | 386 / 504 | 391 / 504 | 417 / 536 | 666 / 676 | – | – |
| L13 high | 190 / 387 | 439 / 558 | – | 439 / 558 | 439 / 558 | 468 / 590 | 649 / 751 | – | – |

After start-up, median / 95th percentile:

| Row | Requested experiment load (ms) | Quality rebuild (ms) | Warm reload (ms) | Instrument redraw (ms) | Script per 3D frame (ms) | GPU per frame (ms) | Frame interval median / p95 / max (ms) | Frames ≤17 / 17–20 / 20–34 / >34 ms | JS heap (MB) |
|---|---|---|---|---|---|---|---|---|---|
| L7 high | 106 / 121 | – | 418 / 559 | 2.0 / 29.2 | – | – | – | – | 9.5 |
| L7 medium | 102 / 108 | – | 343 / 355 | 2.1 / 32.7 | – | – | – | – | 9.5 |
| L7 low | 106 / 116 | – | 410 / 468 | 2.1 / 34.2 | – | – | – | – | 9.5 |
| L1 high | 12.3 / 23.2 | – | 424 / 759 | 16.7 / 44.9 | – | – | – | – | 9.5 |
| L8 high | 36.6 / 44.8 | – | 293 / 459 | 28.8 / 44.8 | – | – | – | – | 9.5 |
| L11 high | 64.7 / 352 | – | 446 / 709 | 25.6 / 40.5 | – | – | – | – | 9.5 |
| L12 high | 34.5 / 41.8 | – | 463 / 540 | 1.4 / 4.6 | – | – | – | – | 9.5 |
| L13 high | 88.9 / 92.2 | – | 516 / 612 | 26.7 / 44.8 | – | – | – | – | 9.5 |

Errors recorded: none. Runs whose first key turn only took up backlash (no beam change, so no first_beam_change_ms): 4 of 24.

## Earlier reports

The rc.6 report concluded from *first input* that the page "does not take" a key press before the first 3D picture is
ready. That is more than was measured, and it is withdrawn. The rc.6 and rc.5 figures were measured on the same PC
under other loads; they are not comparable with the figures here. rc.5's report had used labels that did not say what
was timed ("controls usable", "first 3D frame"); rc.6 replaced them with the names used above.
