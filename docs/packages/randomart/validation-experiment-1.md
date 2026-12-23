# RandomArt Validation Experiment #1 (Separability + MAP-Elites Baseline)

- **Issue**: `#94` (spec: `#88`, `#89`, `#90`, `#92`, `#93`)
- **Runner**: `pnpm --filter @repo/randomart-experiment run experiment` (`vpx tools/randomart-experiment/src/cli.ts`)
- **Duration**: 64.7s (8 worker threads)
- **Fixed structure**: `minDepth=2`, `maxDepth=5`, `maxNodes=25`, `shareDepth=2`, `space=oklch`
- **Global seeds**: `init=experiment-94-init-v1`, `mutation=experiment-94-map-elites-v1`, `M=16` (`seed-00`..`seed-15`)

## Phase 1 — Separability Check (100 random grammars + 5 presets)

| Metric                 |           Value | Threshold            | Status |
| ---------------------- | --------------: | -------------------- | ------ |
| Top-10% mean Score     |          0.3658 | —                    | —      |
| Global median Score    |          0.2406 | —                    | —      |
| Top-10% − Median       |          0.1251 | ≥ +0.15 (or ≥ 2.0x)  | FAIL   |
| Top-10% / Median ratio |           1.52x | ≥ 2.00x (or ≥ +0.15) | FAIL   |
| IQR (P75 − P25)        |          0.1102 | > 0.05               | PASS   |
| Min / Max Score        | 0.0769 / 0.3944 | —                    | —      |

**Phase 1 Overall**: **FAIL**

### Built-in Presets (M = 16)

| Preset       | Space   | Score(θ) |   Q(θ) | Non-Degenerate | D_seed | S_color |  g_bar |
| ------------ | ------- | -------: | -----: | -------------: | -----: | ------: | -----: |
| `default`    | `oklch` |   0.2510 | 0.2510 |          68.8% | 0.3740 |  0.4403 | 0.0085 |
| `monochrome` | `srgb`  |   0.0770 | 0.0770 |          31.3% | 0.3136 |  0.1451 | 0.0081 |
| `prism`      | `oklch` |   0.4187 | 0.4187 |          87.5% | 0.4509 |  0.5670 | 0.0444 |
| `warped`     | `hsl`   |   0.2968 | 0.2968 |          93.8% | 0.4471 |  0.4526 | 0.0230 |
| `graphic`    | `srgb`  |   0.1848 | 0.1848 |          56.3% | 0.2840 |  0.2558 | 0.0086 |

## Phase 2 — Non-Neural Baseline (5×5 MAP-Elites, 100 init + 300 mutations)

| Metric                                                      |       Value | Threshold       | Status |
| ----------------------------------------------------------- | ----------: | --------------- | ------ |
| Covered cells                                               | 2 / 25 (8%) | ≥ 10 / 25 (40%) | FAIL   |
| Default preset Score                                        |      0.2510 | —               | —      |
| Best initial random Score                                   |      0.3944 | —               | —      |
| Qualified elites beating both (`ND ≥ 80%`, `D_seed ≥ 0.12`) |           2 | ≥ 5             | FAIL   |

**Phase 2 Overall**: **FAIL**

### Final MAP-Elites Archive Elites

| Cell (color, grad) | Score(θ) |   Q(θ) | Non-Degenerate | D_seed | S_color |  g_bar |
| ------------------ | -------: | -----: | -------------: | -----: | ------: | -----: |
| `(2, 0)`           |   0.4834 | 0.4834 |          93.8% | 0.4404 |  0.4607 | 0.0152 |
| `(1, 0)`           |   0.4295 | 0.4295 |          93.8% | 0.4113 |  0.3955 | 0.0094 |

## Empirical Diagnosis & Follow-up Decision Note (#92 Go / No-Go Criteria)

1. **Signal prerequisite (#90 separability)**: **NOT MET** (`top10 - median = +0.1251 < +0.15`, `ratio = 1.52x < 2.00x`, `IQR = 0.1102 > 0.05`).
    - Visual inspection of the contact sheets confirms the scoring ordering is directionally sensible (`prism` = 0.4187, `warped` = 0.2968, `default` = 0.2510, `monochrome` = 0.0770; Phase 2 elite `(2, 0)` reaches `0.4834` with `93.8%` non-degenerate rate).
    - However, the `#90` spatial gradient target (`center = 0.10, sigma = 0.08`) is miscalibrated for `minDepth=2, maxDepth=5, maxNodes=25` expressions at 64×64: observed `g_bar` values across presets and random grammars sit in `[0.008, 0.045]`, compressing `S_grad` and `Score(θ)` into a narrow band.
2. **MAP-Elites coverage (#89 Phase 2)**: **FAIL** (`2 / 25` cells).
    - Because `MAX_GRADIENT_DESCRIPTOR = 0.25` placed `[0, 0.05)` in `gradientBin = 0`, every single initial grammar and mutation landed in row 0, and `S_color` clustered in bins `1` and `2` (`[0.2, 0.6)`).
3. **Recommendation (#92 Go / No-Go)**:
    - **No-Go for neural network training** at this stage: the `#92` signal prerequisite is not yet met, so training a neural generator now would optimize against an uncalibrated proxy.
    - **Next step before re-running**: calibrate the `#90` gradient bell-curve (`center ≈ 0.02–0.04`, `sigma ≈ 0.02–0.03`) and the MAP-Elites descriptor bounds (`g_bar ∈ [0, 0.06]`, `S_color ∈ [0.15, 0.75]`) to match the empirical distribution of 64×64 `randomart-core` expressions, then re-run `pnpm --filter @repo/randomart-experiment run experiment` to test whether the non-neural QD baseline clears `#89`.
