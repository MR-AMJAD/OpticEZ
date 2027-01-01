# OpticEZ scientific validation (0.9.1)

The core engine retains the 0.9.0 baseline documented below. The additional [Guided fiber comparison](docs/FACET_RETURN.md) was tested separately against 72 field integrals. This checks an ideal model. It does not establish laser stability or validate the translations.

> **Status of this release: OpticEZ 0.9.1, Public Preview**.
> OpticEZ is an educational optical alignment simulator. It uses documented physical models and
> approximations, and its numerical calculations have been checked against independent references. It has not yet
> been experimentally compared with a complete physical optical bench, and human learning effectiveness has not yet
> been established. Scoring and star thresholds are provisional. Automated expert solvability does not establish human
> usability. The reviews so far were AI-assisted, which is not academic peer review. OpticEZ does not replace
> institutional laser safety training or supervised laboratory instruction, and completing it does not establish
> that anyone is qualified to operate a real laser system independently.

OpticEZ is an educational optical alignment simulator based on mathematical models and numerical calculations. Its
optical models have been checked against independent numerical references within documented assumptions and
limitations. Agreement with physical laboratory measurements and human learning effectiveness have not yet been
established. Difficulty levels, par values and scoring thresholds are provisional and based on simulated
performance. Reports of scientific inaccuracies, experimental discrepancies and educational improvements are welcome
(FEEDBACK.md).

This file summarises what was checked for 0.9.0 and how to repeat it. Names such as rc.6.1 mean the internal
development builds 1.0.0-rc.1 to 1.0.0-rc.6.1 that came before 0.9.0; none was published. The full tables are in
[docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md); the models in [docs/PHYSICS_REFERENCE.md](docs/PHYSICS_REFERENCE.md);
the limits in [MODEL_LIMITATIONS.md](MODEL_LIMITATIONS.md).

## 1. The engine baseline

The engine is the folder `src/engine/` (15 files). 0.9.0 changes one line in it against rc.6.1: the version
text in `config.js`. (So did rc.4, rc.5, rc.6 and rc.6.1, each against the build before it.)
Compared with the **packaged rc.2** (`OpticEZ_1.0.0-rc.2_public_candidate.zip`), two files differ:

* `config.js`: only `AT.VERSION.app` ('1.0.0-rc.2', '1.0.0-rc.3', '1.0.0-rc.4', '1.0.0-rc.5', '1.0.0-rc.6', '1.0.0-rc.6.1', '0.9.0').
* `optics.js`: only the root finder (`solveRoot`, `rootOf`), changed in rc.3 after the third independent review: midpoints and
  half-steps that cannot overflow, bracket expansion capped at the largest finite number, function tolerance 1e-12
  (was 1e-6) with a new absolute limit, convergence judged on the last 8 halvings so a noise limit is recognised, a new
  status `residual`, refusal of a jump (`discontinuous`) that large values at the bracket ends had hidden, `rootOf`
  asking that optical targets be met to 1e-9, and a comment stating the continuity assumption. All of it came from
  the approved root-solver corrections; nothing else in `optics.js` changed.

The rc.3 notes said that its engine was identical to the rc.2 engine apart from the version text. Against the rc.2
package that was not literally accurate: they meant the corrected rc.2 engine, which already contained the solver
change. This file replaces that statement.

SHA-256 of every engine file:

| File | rc.2 package | rc.3 | rc.4 | rc.5 | rc.6 | rc.6.1 | 0.9.0 | Difference |
|---|---|---|---|---|---|---|---|---|
| `bench.js` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | `2f8faff04ea298eded9f2ba82633406711e6bf894bbc0a0f80136be2d92f55c9` | same |
| `coach.js` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | `64a97f84ab6aaf8ec9d2a1daa25fd16fbc7d8eb8fefe41b60d56ce7aff675159` | same |
| `config.js` | `ade5911ca65774c80b301609a8cecce156c948d594ffd13d4f57ad3e356e76a3` | `b8605a0f4f4753010331a87e5a95c430ec68a1c473b3a692ad9cb8488637c6fb` | `ddb8588591b6020152777c94b08c0ed80d8ba402c302ad0766ec7b97766deb49` | `67017a57ef23dfbc0be42aaef292cf686583ab21214321b5ece20db69688f3f4` | `e3b1ad19062b5860dcc7fe6e07da089d8c7f1dd3ac1402a5611b0c62f1975dac` | `843ec14665eedcafb9933a2f3b1b36a963d31899b05d4fb487b4eff16c38611c` | `3b9006fa9028b91f4b61f4c41da7b00d025ecc4d08e0b85ec422a2dda33816f8` | version text only |
| `expert.js` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | `fcb5ae154b15c70e8505cfbff374bb54f150c42487e504a0ef28d3225d1e2dd8` | same |
| `explain.js` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | `0cb207a8c0e6b7ead844ef52dd43aeefac1e57d8f66e13a0e276a8367f9049a7` | same |
| `extra.js` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | `3476163df21fef0a84025d1f6c54950d3a57e3e82a5df5b8d3d0cd22fcc80aec` | same |
| `hard.js` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | `e15206319e30368cb06d5ebee760203ede7758dd1fc20267c976700e96a77366` | same |
| `lens.js` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | `335acfb476f069717d4f738efeb666c3c745d080cd7841d4ed8aef4a8112504e` | same |
| `more.js` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | `ed772eaa7555590b51c1ea2055cd8500b19ab9c9c7253d0422939adc46399f8e` | same |
| `observer.js` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | `c93d17d806269efec845d50f78661afe92a76bbd6c718b24aa481ef39a3ddefe` | same |
| `optics.js` | `24b66c4ae4689acdd16f9909350e04c1f07030f044ec545303fcb127ffac395f` | `e714cdbdca3274dfc1a1b659796a2d8b0a0261251a5f4dc3b9828e43316aeb66` | `e714cdbdca3274dfc1a1b659796a2d8b0a0261251a5f4dc3b9828e43316aeb66` | `e714cdbdca3274dfc1a1b659796a2d8b0a0261251a5f4dc3b9828e43316aeb66` | `e714cdbdca3274dfc1a1b659796a2d8b0a0261251a5f4dc3b9828e43316aeb66` | `e714cdbdca3274dfc1a1b659796a2d8b0a0261251a5f4dc3b9828e43316aeb66` | `e714cdbdca3274dfc1a1b659796a2d8b0a0261251a5f4dc3b9828e43316aeb66` | root solver (rc.3 fix) |
| `par_table.js` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | `abd8519435c563c22913fc4a4214c7f7207afe25b2ae6416befb325f838b2c3d` | same |
| `relay.js` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | `57c450449e67b55a6cc4aad7edc35f6f55b67e3d4ab4f80d4d67cf8b811883f1` | same |
| `rng.js` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | `c1f209d7f1d52a9dbf3452b94aa0f9deccfdfdb207ca60a878d8ec886a5097d9` | same |
| `score.js` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | `6d4d7ea4efa7b7ec0e6bd00203290b19d2ceb31cf168f483afce44dfab546027` | same |

### Do the differences change any number?

The seven built pages (rc.2 package, rc.3, rc.4, rc.5, rc.6, rc.6.1, 0.9.0) were run in Chrome 159 with the same measuring script,
`tools/engine_compare.py` (results in ENGINE_COMPARISON_REPORT.md and with the review package):

* **Solver results.** Every bench whose tolerance is found by the root finder: Levels 7, 10, 11, 12 and 13, every
  beam, wavelength and level option, on Guided, Bench and Hard: 1,404 benches, 136,674 roots,
  6,234,356 function evaluations. All roots, all tolerances and all start values are **identical** in the
  seven engines (SHA-256 of the full list `8a66764e889866554d977fc1034c56143d883d0abd00d604ecadd5eef8414d3a`).
* **Played benches.** All 13 levels × Guided, Bench and Hard × seeds 1 to 12 with the default optics (468 benches):
  par, offsets, tolerances, start values and every instrument's input at the start, and after the reference expert
  has played and 200 more ticks: offsets, instruments, the whole bench state and the score. **Identical** in the
  seven engines (SHA-256 `bf06286773e6073b8e6f00fa994cf8c9f4dae8fd5b4d99f4d3c23ffbbb6a7f1f`).
* **Where they differ:** only on the two counterexamples of the third review, which no bench reaches. A function that
  jumps across zero at 0.5 (`1e9 (x − 0.5) ± 1`): rc.2 reported a root with residual 1.0; rc.3 to 0.9.0 refuse it as
  `discontinuous`. The bracket ±1e308: rc.2 returned no answer (`nonfinite`); rc.3 to 0.9.0 find x = 0 exactly.

The page of this release was run again beside rc.6.1 after its last change (the repository's address, no engine file):
both lists are identical, with the SHA-256 values above.

Worst residuals of the roots behind the bench tolerances (0.9.0; the same in every earlier build):

| Tolerance | Roots | Worst residual | Most evaluations |
|---|---|---|---|
| fiber offset tolerance | 6,696 | 2.64e-14 | 54 |
| fiber angle tolerance | 6,696 | 2.66e-14 | 53 |
| fiber focus tolerance | 13,392 | 3.96e-14 | 54 |
| fiber tolerance share | 162 | 2.15e-12 | 38 |
| pinhole offset tolerance | 1,080 | 9.91e-13 | 47 |
| pinhole focus tolerance | 1,080 | 1.32e-13 | 51 |
| cavity offset tolerance | 26,568 | 2.82e-14 | 54 |
| cavity angle tolerance | 26,568 | 2.92e-14 | 54 |
| cavity lens tolerance | 53,136 | 3.00e-14 | 53 |
| cavity tolerance share | 648 | 1.81e-12 | 38 |
| quarter-wave plate start | 216 | 1.19e-13 | 45 |
| AOM angle tolerance | 432 | 3.22e-15 | 47 |

## 2. Results of the 0.9.0 runs

Complete suite, `python tests/run_tests.py`, on one Windows 11 PC (NVIDIA GeForce RTX 4060 Ti, Python 3.12.9), on
the build before the Level 8 and 12 label adjustments (SHA-256 `cbc69819fde3d06f215a2728610f975b4c239e6006628e69527b72336e3e3e11`). Every complete run made on it is listed:

| Browser and mode | Passed | Failed | Not applicable | Groups | Time | Log |
|---|---|---|---|---|---|---|
| Chrome, graphics card (Chrome/159.0.8154.108) | 907 of 908 | 1 | 0 | 60 | 13 min | `final_chrome_gpu_full.txt` |
| Edge, graphics card (Edg/159.0.4402.72) | 907 of 908 | 1 | 0 | 60 | 12 min | `final_edge_gpu_full.txt` |
| Chrome, WebGL turned off (Chrome/159.0.8154.108) | 867 of 868 | 1 | 42 | 60 | 16 min | `final_chrome_nowebgl_full.txt` |
| Chrome, software WebGL (Chrome/159.0.8154.108) | 907 of 908 | 1 | 0 | 60 | 34 min | `final_chrome_software_full.txt` |

No group crashed, no check was skipped, the runner retries nothing, and no limit was loosened. The one failed
check, the same in all four runs, reads the text of a maintainer's tool, `tools/verify_release.py`: an address written in it looked
like a Windows path. The line was corrected. That file is not part of the page or the Python package, so the complete runs were not
repeated for it; its test group and those on versions, launcher and documents were run again in all four modes, and all checks passed
(`final_recheck_*.txt`).

* **908 checks = the 829 of rc.6.1 + 22 in group 59 + 57 in group 60.** Group 59: the version everywhere, the engine against rc.6.1,
  results saved by rc.6.1, the Python launcher, the publishing workflows. Group 60: what the launcher does with files it
  finds, and the repository's address. With WebGL off, 42 checks of the 3D view are listed as not applicable (the same as in
  rc.6.1), so 868 ran; they are not counted as passed.
* **Without WebGL every level can be finished:** every level on every difficulty (52 cases) begun in the page, played by the scripted
  expert through the page's functions and held to the finish: 52 of 52, no console error.
* **The Python package** is checked by `tests/install_check.py` (installation from the wheel and the source distribution in clean
  environments): 823 of 823 on Python 3.9, 3.10, 3.11, 3.12 and 3.13, on Windows 11, from local files.

Inside every complete run:

| Check | Result |
|---|---|
| Independent reference calculations (`tools/validation/independent_refs.py`) | 35 of 35 within tolerance |
| Root finder on its own (`solver.js`) | 49 of 49 |
| Regression cases of earlier reviews (`regressions_rc2.js`) | 13 of 13 |
| Physical and scoring properties (`properties.js`) | 16 of 16 |
| Obstruction matrix (`light_path.js`) | 128 setups, 5,504 card positions, 14,496 readings, 478 completion runs, 0 failures |
| Full coverage (`tests/full_coverage.py`) | 2,032 configurations, 6,096 benches built, 6,096 finished by the expert, 0 failures |
| Reproducible build (`tools/verify_build.py`, groups 0 and 32) | identical |

The rc.5 instrument checks against independent calculations (Python with NumPy, not the page's code):

| What | Reference | Largest difference |
|---|---|---|
| Level 12 polarimeter: ψ and χ after λ/4 and after λ/2, 216 plate settings | Jones matrices in NumPy | 4.4e-16 rad (limit 1e-9) |
| Level 12 port powers | (1−ε)T+εR and εT+(1−ε)R with ε = 1/(ER+1) | 5.6e-16 (limit 1e-12) |
| Level 12: λ/2 reverses the sense of rotation (χ after λ/2 = −χ after λ/4) | Jones matrices in NumPy | 2.2e-16 (limit 1e-12) |
| Level 12 leak mark on the rejected-port meter, extinction ratio 10, 100 and 1000 | ε = 1/(ER+1) on the meter's log scale | drawn where ε falls (group 38) |
| Level 11 cavity scan: peak positions, widths, heights | FSR = c/2L = 1.50 GHz, Gouy spacing arccos(0.6)/π, Lorentzian half width 1/(2F) | 1.6e-5 of the peak at finesse 100, 1.7e-6 at 300, 1.7e-8 at 3000 |
| Level 11: Lorentzian against the exact Airy function | Airy, NumPy | 1.47e-4 of the peak at finesse 100 (5.3e-5 within two half widths); stated in the details text and MODEL_LIMITATIONS.md |
| SI power text, 676 values (169 powers from 0 to 999.5 W, 1 to 4 figures) | Python `Decimal`, rounded once half up | all equal |
| Dark instruments: every picture, label, reading and detail for 4 starts, 13 levels, 4 modes, normal and enlarged | the same picture for every start | equal (Level 11 field 0.369 mm for every start) |
| Saturation: every camera of the 13 levels, aligned, Low and Full | red pixels, word and accessible name exactly when the signal is above full scale | all agree |

## 3. Earlier record: the internal build 1.0.0-rc.6.1

Complete suite, `python tests/run_tests.py`, on one Windows 11 PC (NVIDIA GeForce RTX 4060 Ti, Python 3.12.9), on
that build (page SHA-256 `7ab8f09fab8d9bde062c26a718dee9f8d53a060790be9747bcd9f6301bd6185e`). Every run made is listed, the failed ones too:

| Browser and mode | Passed | Failed | Not applicable | Groups | Time | Log |
|---|---|---|---|---|---|---|
| Chrome, graphics card (`OPTICEZ_GPU=1`) (Chrome/159.0.8154.108) | 829 of 829 | 0 | 0 | 58 | 15 min | `rc61_chrome_gpu_full.txt` |
| Edge, graphics card (Edg/159.0.4402.72) | 829 of 829 | 0 | 0 | 58 | 17 min | `rc61_edge_gpu_full.txt` |
| Chrome, WebGL turned off (`OPTICEZ_WEBGL=0`), first run | 773 of 789 | 16 | 42 | 58 | 31 min | `rc61_chrome_nowebgl_full.txt` |
| Chrome, WebGL turned off, second run | 789 of 789 | 0 | 42 | 58 | 16 min | `rc61_chrome_nowebgl_full_2.txt` |
| Chrome, software WebGL, first run | 821 of 829 | 8 | 0 | 58 | 49 min | `rc61_chrome_software_full.txt` |
| Chrome, software WebGL, second run | 829 of 829 | 0 | 0 | 58 | 33 min | `rc61_chrome_software_full_2.txt` |

No group crashed, no check was skipped, the runner retries nothing, and no limit was loosened.

* **The first runs with WebGL off and with software WebGL** failed only the check "a redraw takes under 16 ms" (16
  and 8 times, on the levels' instrument redraw). Other programs kept the processor about three quarters busy
  (76% when read during the software run), and the runs took about one and a half times as long as the repeats. The
  repeats, with the processor quieter (12% when read before them) and the same limits, passed. The load is the likely
  cause; it is not proven, because no profile was recorded during the slow redraws. These checks time a redraw against
  one 60 Hz frame and depend on the load of the machine; nothing optical or functional failed.
* **Not applicable** with WebGL off: 42 checks that need the 3D view (drawing, dragging knobs in 3D, the 3D close-ups,
  the 3D beam geometry and pixels). They are listed by name in the log and are not counted as passed. In every other
  mode a missing 3D view fails. Every other check ran, the optics, instruments and feedback system included.
* **Without WebGL every level can be finished:** every level on every difficulty (52 cases) was begun in the page,
  played by the scripted expert through the page's own functions and held to the finish: 52 of 52, no console error.

The 791 checks of rc.6 are all still there; rc.6.1 adds 36 in group 58 and 2 in group 57:
791 + 36 + 2 = 829. (Earlier texts counted one in group 57; the second is the package list naming the new test file.) One check of
group 52 follows a change made on purpose: a file that cannot be read now leaves the report without a picture.

## 4. What these checks establish, and what they do not

* They establish that the engine computes its models correctly (35 references, most by a different formulation),
  that every offered configuration can be aligned, that the instruments go dark or stay lit as the light path says,
  that the instrument pictures and readings are calculated from the engine's numbers, and that the 3D view draws the
  engine's beam.
* They do not establish that a real bench would read the same: **no comparison with laboratory measurements** has
  been made. They do not show that people learn alignment with OpticEZ: **no study with learners** has been made.
  Par values, time references and star thresholds come from simulated players and are provisional.
* No part of this has been peer reviewed. Independent reviews of the release candidates were made with an AI model
  (ChatGPT) reading the code, documents and test logs; they are not an academic review.

## 5. Repeat it

```
pip install numpy scipy pyyaml
python tools/build.py && python tools/verify_build.py
python tests/run_tests.py                      # Chrome; BROWSER_PATH=... for Edge; OPTICEZ_GPU=1 for the graphics card
python tools/validation/independent_refs.py    # the 35 references alone
python tests/full_coverage.py                  # the 6,096 benches alone
```
