# `randomart-core`: Headless Rendering Throughput & Constraint Profile

Research note for map [#88](https://github.com/joska-p/pg_lab/issues/88) (ticket [#93](https://github.com/joska-p/pg_lab/issues/93)).

## Summary for Sample-Budget Sizing

- **CPU `evaluate()` is the bottleneck, not `generate()` or `compile()`.** Generating and compiling an expression takes **~0.38 ms** combined, whereas single-threaded CPU evaluation of `evaluate()` on `drawGrammar` expressions (`maxNodes` in `[8, 67]`) averages **~81.2 ms per 64×64 image** (`0.05 Mpx/s`), or **~13.5 min per 10,000 images** on one core at 64×64.
- **Headless WebGL is not built into `packages/randomart-core`.** `compile()` emits a Shadertoy `mainImage` GLSL string; `@repo/glaze` wraps it for WebGL2 in browser contexts, and `@playwright/test` / `@playwright/cli` are present in the repo catalog. At small thumbnail sizes (e.g., 64×64), per-shader `gl.compileShader` + `gl.linkProgram` latency in a browser/headless GL context must be weighed against ~80 ms/image CPU evaluation (or parallelized across CPU worker threads).
- **Grammar weights are strict integers in `[0, 16]` (`MAX_WEIGHT = 16`).** Non-integer floats throw `RandomArtError`. Continuous optimizers (CEM, neural nets) must quantize/round weights to `[0, 16]` and guarantee at least one terminal (`arity === 0`) and one non-terminal (`arity > 0`) have weight `>= 1`.
- **`InfeasibleGrammarError` occurs when `minimumNodes(grammar) > maxNodes`.** Without any unary (`arity = 1`) operator enabled, `minimumNodes` grows exponentially (`2^minDepth - 1` for binary ops, `(3^minDepth - 1) / 2` for ternary ops).

---

## 1. CPU Evaluation (`evaluate.ts`) vs. GLSL Emission (`emit.ts` / `lower.ts`)

### CPU Reference Evaluator (`packages/randomart-core/src/evaluate.ts`)

- `evaluate(expression, point)` evaluates `expression.r`, `expression.g`, `expression.b` independently via `evaluateNode(node, point)` and returns raw `Rgb` values in `[-1, 1]`.
- **No DAG sharing / CSE:** `evaluateNode` walks the raw AST recursively per pixel. Shared trunk nodes above `shareDepth` and repeated subtrees are re-evaluated on every visit.
- **Per-node allocation overhead:** Every non-warp node allocates `node.inputs.map(...)` and `{ inputs, params, point }` (`evaluate.ts:26-30`); every `warp` node allocates a new `Point` via `op.evalPoint` (`evaluate.ts:19-22`, `ops.ts:364-368`).
- **Color space conversion (`packages/randomart-core/src/colors.ts`):** `toSrgb(space, [r, g, b])` is called separately per pixel. `oklch` and `oklab` perform a 12-step binary-search chroma gamut mapping (`GAMUT_MAPPING_STEPS = 12`, `colors.ts:18, 173-197`) when linear sRGB falls outside `[0, 1]³`.

### GLSL Compiler (`packages/randomart-core/src/lower.ts`, `emit.ts`, `glsl.ts`)

- `lower(expression)` flattens all three channels into a `LoweredDag` with structural CSE: identical `(context, op, params, inputs)` subtrees share one `LoweredVertex`, and identical `warp` frames share one `LoweredContext` (`lower.ts:50-131`).
- `emitDag(dag)` (`emit.ts:50-149`) hoists any `LoweredVertex` with `usages >= 2` to a `float v<n> = ...;` local variable and each `LoweredContext` to `vec2 c<id> = ...;`.
- `compile(expression, { space })` (`emit.ts:152-224`) emits a self-contained Shadertoy fragment shader (`mainImage(out vec4 fragColor, in vec2 fragCoord)`), rejecting shaders exceeding `MAX_SOURCE_LENGTH = 256_000` characters (`emit.ts:32, 209-213`).
- **Headless WebGL gap:** `packages/randomart-core` has no WebGL runtime. Consumers (`packages/randomart-ui`) wrap `compiled.source` via `@repo/glaze` (`wrapShadertoyFragment`) for WebGL2. No `headless-gl` / `gl` native Node package is installed; `@playwright/test` and `@playwright/cli` are in the workspace catalog.

### Measured Single-Thread Throughput (Node v26.15.1, 64×64 = 4,096 px/image)

Measured in-memory against `packages/randomart-core/src/*`:

| Stage / Workload | Measured Cost | Notes |
| --- | --- | --- |
| `drawGrammar(rng)` (1,000 calls) | **0.017 ms/grammar** (17.27 ms / 1,000) | Avg `maxNodes = 36.9` (range `[8, 67]`) |
| `generate(grammar, seed)` (1,000 exprs, 100 drawn grammars × 10 seeds) | **0.230 ms/expr** (229.69 ms / 1,000) | ~4,350 expr/s |
| `compile(expr, { space: 'oklch' })` (1,000 exprs) | **0.147 ms/expr** (146.58 ms / 1,000) | Avg 3,565 chars, max 7,140 chars (`<< 256,000`); avg 56.9 vertices, 1.4 contexts |
| `evaluate()` + `toSrgb()` on `GRAMMAR_PRESETS` (64×64) | **18.26–28.80 ms/img** (`0.14–0.22 Mpx/s`) | `warped` (hsl): 18.26 ms; `prism` (oklch): 20.96 ms; `monochrome` (srgb): 21.66 ms; `graphic` (srgb): 25.58 ms; `default` (oklch): 28.80 ms |
| `evaluate()` only on `drawGrammar` exprs (64×64, 20 exprs) | **81.20 ms/img** (`0.05 Mpx/s`) | ~3–4× slower than presets due to larger `maxNodes` (up to 67) and lower `shareDepth` |
| `toSrgb()` only (64×64, 20 exprs) | **0.49–1.72 ms/img** | `srgb`: 0.49 ms; `hsl`: 0.86 ms; `oklab`: 1.03 ms; `oklch`: 1.72 ms |

Extrapolation for CPU `evaluate()` on `drawGrammar` expressions (single core):
- **64×64** (4,096 px): ~82 ms/img (~12 img/s; 10,000 images ≈ 13.7 min)
- **128×128** (16,384 px): ~325 ms/img (~3 img/s; 10,000 images ≈ 54 min)
- **256×256** (65,536 px): ~1.30 s/img (~0.77 img/s)

---

## 2. Weight Constraints (`MAX_WEIGHT = 16`, `grammar.ts`)

- **`MAX_WEIGHT = 16`** (`packages/randomart-core/src/grammar.ts:7`).
- **`normalizeWeights(weights)`** (`grammar.ts:106-127`):
  - Unknown operator names (`!isOpName(name)`) throw `RandomArtError`.
  - `undefined` and `0` weights are omitted from `Grammar.weights`.
  - Any non-integer, negative, or `> 16` weight (`!Number.isInteger(weight) || weight < 0 || weight > MAX_WEIGHT`) throws `RandomArtError`. **Values are never rounded or clamped.**
- **Unnormalized sampling:** Weights are not normalized to sum to 1. During generation, `drawOperator` (`generate.ts:116`) calls `state.rng.weighted(pool, (name) => weightOf(state.grammar, name))` over the subset `pool` of enabled operators valid at `(depth, budget)`.
- **Vocabulary invariants (`assertVocabulary`, `grammar.ts:129-143`):** A grammar must enable at least one terminal (`arity === 0`) and at least one non-terminal (`arity > 0`), or `createGrammar` throws `RandomArtError`.
- **Structural bounds (`createGrammar`, `grammar.ts:166-223`):** `minDepth >= 1`, `maxDepth >= minDepth`, `maxNodes >= 1`, and `0 <= shareDepth <= maxDepth` must all be integers (otherwise `RandomArtError`).

---

## 3. `InfeasibleGrammarError` Edge Cases (`errors.ts`, `grammar.ts`)

- `InfeasibleGrammarError` (`errors.ts:13-18`) is a recoverable `RandomArtError` subclass thrown by `createGrammar` when `minimumNodes(tempGrammar) > maxNodes` (`grammar.ts:214-220`).
- `minimumNodes(grammar)` (`grammar.ts:89-91`) computes `createMinimumSizer(vocabulary(grammar), grammar.minDepth)(1)`:
  - `minimumSize(depth) = 1` for `depth >= minDepth`.
  - `minimumSize(depth) = 1 + min_{op in vocab, arity > 0}(arity * minimumSize(depth + 1))` for `depth < minDepth`.
  - `shareDepth` does not affect `minimumNodes` (`maxNodes` is a per-channel budget).
- **Exponential blowup without unary ops:**
  - Unary ops enabled (`abs`, `neg`, `sqr`, `sin`, `cos`): `minimumNodes = minDepth`.
  - Smallest enabled non-terminal has `arity = 2`: `minimumNodes = 2^minDepth - 1` (e.g., `minDepth = 6` requires `63` nodes; `minDepth = 7` requires `127`).
  - Only ternary ops enabled (`mix`, `select`, `warp`, `arity = 3`): `minimumNodes = (3^minDepth - 1) / 2` (e.g., `minDepth = 4` requires `40` nodes; `minDepth = 5` requires `121`, exceeding `drawGrammar`'s max `maxNodes` of `67`).
- **`drawGrammar(rng, pins)` (`grammar.ts:251-280`):** Draws random weights in `[0, 16]`, forces at least one terminal and one non-terminal via `ensureEnabled` (`grammar.ts:145-160`), and draws `minDepth` in `[1, 6]`, `maxDepth` in `[minDepth, minDepth + 4]`, `maxNodes` in `[8, 67]`, `shareDepth` in `[0, maxDepth]`. It catches `InfeasibleGrammarError` and retries up to `MAX_ATTEMPTS = 100`, throwing `GrammarDrawError` (`errors.ts:21-26`) if all 100 attempts fail.
- `maxFeasibleMinDepth(grammar, limit)` (`grammar.ts:97-104`) can be used to clamp `minDepth` to the largest value in `[1, limit]` that fits `grammar.maxNodes`.

---

## 4. Available Color Spaces & Operators

### Color Spaces (`packages/randomart-core/src/colors.ts`)

`COLOR_SPACES` / `COLOR_SPACE_IDS` (`colors.ts:96, 121`) defines 4 spaces, all mapping raw `[-1, 1]³` to sRGB `[0, 1]³`:

| `ColorSpaceId` | Mapping | Extra Cost |
| --- | --- | --- |
| `srgb` | `clamp(raw * 0.5 + 0.5, 0, 1)` | None |
| `hsl` | `h = raw.x*0.5+0.5`, `s = |raw.y|`, `l = clamp(raw.z*0.5+0.5, 0, 1)` | Branchless trig-free HSL->RGB |
| `oklab` | `L = clamp(raw.x*0.5+0.5, 0, 1)`, `a = raw.y*0.4`, `b = raw.z*0.4` | 12-step chroma gamut bisection when out of sRGB gamut |
| `oklch` | `L = clamp(raw.x*0.5+0.5, 0, 1)`, `C = |raw.y|*0.4`, `h = (raw.z*0.5+0.5)*2π` | `cos`/`sin` + 12-step chroma gamut bisection |

### Operators (`packages/randomart-core/src/ops.ts`)

`OPS` / `OP_NAMES` (`ops.ts:251-395`) defines **20 operators** (all preserving `[-1, 1]`):

- **Terminals (`arity = 0`, 3):**
  - `x`, `y`: coordinate terminals with optional time modulation (`amp` in `[0, 1]` step `0.1`, `phase` in `[0, 1]` step `0.1`, `cycles` in `[1, 4]` step `1`; static when `amp === 0`).
  - `const`: continuous scalar `value` in `[-1, 1]` (rounded to 3 decimals by `PARAM_DECIMALS = 3` in `generate.ts:16`).
- **Arithmetic (12):**
  - Unary (`arity = 1`): `neg`, `abs`, `sqr`.
  - Binary (`arity = 2`): `add` (`(a+b)*0.5`), `sub` (`(a-b)*0.5`), `mul` (`a*b`), `div` (`a/(1+|b|)`), `min`, `max`, `smin` (`k` in `[0.05, 0.5]` step `0.05`), `smax` (`k` in `[0.05, 0.5]` step `0.05`).
  - Ternary (`arity = 3`): `mix` (`mix(a, b, (c+1)*0.5)`).
- **Trigonometry (`arity = 1`, 2):** `sin` (`sin(π*a)`), `cos` (`cos(π*a)`).
- **Logic (2, suppressed at `depth < LOGIC_MIN_DEPTH` (`2`) in `generate.ts:25, 111-114` unless no other candidates exist):**
  - Binary (`arity = 2`): `gt` (`a > b ? 1 : -1`).
  - Ternary (`arity = 3`): `select` (`a > 0 ? b : c`).
- **Transform (1):**
  - `warp` (`kind: 'warp'`, `arity = 3`): `dx`, `dy`, `body`, folding coordinates via `ra_fold2(p + 0.5 * vec2(dx, dy))` into `[-1, 1]²`.
