# Independent verification — Pipeline and Shadertoy reports (Step 7)

This is the independent verification required by Glaze audit issue #15. The verifier did not author
`pipeline.md` or `shadertoy.md`. Only this file was written; the two audited reports, all other
audit notes, source code, tests, and configuration were left unchanged.

## Scope and method

- Audited reports:
    - [`pipeline.md`](./pipeline.md)
    - [`shadertoy.md`](./shadertoy.md)
- Evidence standard: material claims, formulas, numeric examples, type mappings, and `path:line`
  citations were re-read against the current working tree. Adjacent citations supporting one claim
  were checked as groups. Source, tests, package exports, shaders, and consumer call sites were
  searched independently rather than accepted from the reports.
- Fresh searches covered the pipeline symbols (`PipelineRuntime`, `Uniforms`, `uploadResource`,
  `notify: false`, `core/pipeline` imports), Shadertoy symbols (`createShadertoyAdapter`,
  `wrapShadertoyFragment`, `mainImage`, `i*` uniforms), pass/resource descriptions, blend usage,
  `u_source`, RG32F resources, and external consumers.
- Static verification only: no build, test, browser, or GPU program was run. WebGL behavior is
  based on static call evidence, mock-call tests, and the WebGL/OpenGL ES specifications. It is not
  real-driver proof.
- Finding identifiers: `VP-n` for `pipeline.md`, `VST-n` for `shadertoy.md`.

Classification:

- **Confirmed** — the claim and its decisive evidence hold.
- **Imprecise** — the substance is useful and mostly correct, but wording, scope, or a citation can
  mislead.
- **Incorrect** — a material claim, formula, count, or citation does not hold.
- **Unsupported interpretation** — an inference or severity label lacks decisive support.
- **Missing evidence** — no decisive evidence was supplied for a material claim.
- **Missing material topic** — a material subject within the assigned scope is omitted.

## Verification summary

| Report         | Overall result                                                                                                                                                                                         | Principal corrections                                                                                                                                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pipeline.md`  | Strong. The API, execution order, ping-pong rules, blending, uniforms, RG32F handling, disposal, and tests are accurately documented.                                                                  | P1 is not routed to React `onError`; zero-size upload is not proved to be a GL `INVALID_VALUE`; the invalid-description test count is 8, not 9; randomart shaders are missing from the “no shader outside …” claim; a few absolute cleanup and validation statements need narrowing. |
| `shadertoy.md` | Strong. The wrapper, adapter graph, uniform mapping, time/date/frame-rate behavior, reset boundaries, compatibility scope, randomart integration, and offscreen differences are accurately documented. | ST-D1’s code behavior is confirmed, but its Medium “definite defect” severity is an unresolved reset-policy interpretation. Unsupported uniforms are not guaranteed to fail fast if the pasted shader declares them itself. A few citation/classification refinements are needed.    |

No new High-severity defect was established. The most important cross-report correction is that a
pipeline first-render failure escapes `GlazeCanvas.onError` and can stop the scheduler; this must
not be duplicated as a separate High defect because it is one consumer-visible path into the
already-confirmed Engine/Time scheduler-stall finding.

---

## Part 1 — Verification of `pipeline.md`

### 1.1 Claim-group assessment

| Report section | Claim group                                                                                                         | Verdict                                                                         | Decisive evidence                                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope          | Files and test-suite line ranges                                                                                    | Confirmed                                                                       | `types.ts:1-63`, `Uniforms.ts:1-52`, `PipelineRuntime.ts:1-799`, and the three named test files have the stated ranges.                                               |
| §1             | Purpose; `Uniforms` knows no WebGL; `PipelineRuntime` validates/compiles/executes; Engine is production constructor | Confirmed                                                                       | `Uniforms.ts:11-14,15-52`; `PipelineRuntime.ts:561-595`; `Engine.ts:113-126`; `GlazeCanvas.tsx:35-45`.                                                                |
| §2.1           | Export surface and type table                                                                                       | Confirmed                                                                       | `package.json:6-15`; `publicExports.test.ts:4-5,39-40`; `types.ts:3,5,7-13,15-19,22,24-25,27-36,38-42,44-49,51,53-63`.                                                |
| §2.2           | `Uniforms` API and insertion order                                                                                  | Confirmed                                                                       | `Uniforms.ts:16-23,25-45`; `Uniforms.test.ts:5-35`. The map preserves insertion order for existing and new keys.                                                      |
| §2.2           | No delete/remove API                                                                                                | Confirmed                                                                       | The class exposes only constructor/get/set/entries/onChange/private notify.                                                                                           |
| §2.3           | Runtime public API                                                                                                  | Confirmed                                                                       | `PipelineRuntime.ts:565-657`. Behavior matches `reset`, `render`, `dispose`, `uploadResource`, `uniforms`, and `isDisposed`.                                          |
| §2.3           | Collision rejection before any draw                                                                                 | Confirmed                                                                       | `PipelineRuntime.ts:615-622`; test at `PipelineRuntime.behavior.test.ts:261-275`.                                                                                     |
| §3.1           | Validation phases; VAO; compilation cleanup; listener subscription after success                                    | Confirmed, with VP-3’s narrowing on “leaks nothing”                             | `PipelineRuntime.ts:139-169,576-595,659-694,786-799`.                                                                                                                 |
| §3.2           | RGBA8 ping-pong versus RG32F data resource                                                                          | Confirmed                                                                       | `PipelineRuntime.ts:175-223,246-298,300-352,659-668`.                                                                                                                 |
| §3.3           | Fullscreen triangle, shader/link errors, active uniforms, sampler units                                             | Confirmed, with VP-2’s expression clarification                                 | `PipelineRuntime.ts:15-24,354-425,493-546,670-694`.                                                                                                                   |
| §3.4           | Render order and init/tick/frame cadence                                                                            | Confirmed                                                                       | `PipelineRuntime.ts:610-636,696-717`; execution test `PipelineRuntime.behavior.test.ts:143-180`.                                                                      |
| §3.4           | Repeated tick passes receive identical environment values                                                           | Confirmed                                                                       | `Engine.ts:319-326` builds the environment once; `PipelineRuntime.ts:704-717` repeats each tick pass.                                                                 |
| §3.5           | Feedback detection, target binding, read bindings, blend, draw/swap                                                 | Confirmed                                                                       | `PipelineRuntime.ts:50-56,719-768`; alternation test `PipelineRuntime.behavior.test.ts:182-211`.                                                                      |
| §3.6           | Store → environment → sampler upload order; active-only uploads; numeric mapping                                    | Confirmed, with VP-4’s non-finite/unsupported-value qualification               | `PipelineRuntime.ts:517-546,427-491`; mapping test `PipelineRuntime.behavior.test.ts:213-259`.                                                                        |
| §3.7           | RG32F upload length and reallocation                                                                                | Confirmed                                                                       | `PipelineRuntime.ts:337-352,647-657`; upload tests `PipelineRuntime.behavior.test.ts:298-342`; fracture resize call sites.                                            |
| §3.8           | Reset only re-arms init passes and invalidates                                                                      | Confirmed                                                                       | `PipelineRuntime.ts:601-608`; `Engine.ts:159-164`.                                                                                                                    |
| §3.9           | Dispose idempotence and registered-resource cleanup                                                                 | Confirmed, with VP-3                                                            | `PipelineRuntime.ts:638-645,786-799`; disposal and cleanup tests.                                                                                                     |
| §4.1           | Texel dimensions; screen viewport uses drawing buffer; offscreen uses resource dimensions                           | Confirmed                                                                       | `PipelineRuntime.ts:743-753`; `Engine.ts:38-51`.                                                                                                                      |
| §4.2           | RGBA8 and RG32F formats; no extension check; shader-owned precision                                                 | Confirmed                                                                       | `PipelineRuntime.ts:181-198,313-330`; repository-wide no extension/getError check.                                                                                    |
| §4.3           | Wrap and NEAREST filtering                                                                                          | Confirmed                                                                       | `PipelineRuntime.ts:171-198,326-330`.                                                                                                                                 |
| §4.4           | Pass order, cadence meanings, no init blend                                                                         | Confirmed                                                                       | `PipelineRuntime.ts:151-167,696-717`; blend tests.                                                                                                                    |
| §4.5           | Texture-unit restart and persistent bindings                                                                        | Confirmed                                                                       | `PipelineRuntime.ts:538-543,691,755-761`.                                                                                                                             |
| §4.6           | Front/back semantics; unused back texture for non-feedback-only resources                                           | Confirmed                                                                       | `PipelineRuntime.ts:259-298,284-292,743-768`.                                                                                                                         |
| §4.7           | Straight-alpha equations                                                                                            | Confirmed                                                                       | `PipelineRuntime.ts:729-741`. The equations match `blendFuncSeparate`.                                                                                                |
| §4.8           | Lifecycle/error policy; no pipeline catch; disposed behavior                                                        | Confirmed                                                                       | `PipelineRuntime.ts:601-657`; `FrameScheduler.ts:97-135`; `Engine.ts:319-333`.                                                                                        |
| §5 P1          | Non-blend pass can target RG32F; first render throws                                                                | Confirmed, except its React routing sentence (VP-1)                             | `PipelineRuntime.ts:151-167,743-753,770-776`; `types.ts:58-61`.                                                                                                       |
| §5 P2          | Wrong uniform width/type and sampler-name collisions are unchecked GL errors                                        | Confirmed                                                                       | `PipelineRuntime.ts:401-491,517-546`; no `.getError(` call in the repository.                                                                                         |
| §5 P3          | Upload dimensions are unvalidated                                                                                   | Confirmed as a validation gap; the zero-size GL-error claim is incorrect (VP-5) | `PipelineRuntime.ts:337-347,647-657`; `assertValidResource` at `:58-71`.                                                                                              |
| §5 P4          | Duplicate `ResourceDescription` declaration                                                                         | Confirmed                                                                       | `types.ts:7-13` and `:53-63`; commit `314445b6` created both blocks.                                                                                                  |
| §5 P5          | Inconsistent post-disposal policy                                                                                   | Confirmed                                                                       | `PipelineRuntime.ts:601-657`; `Engine.test.ts:393-411`.                                                                                                               |
| §5 P6          | Arrays/unsupported shapes are skipped without diagnosis                                                             | Confirmed with VP-6 wording refinement                                          | `PipelineRuntime.ts:517-546,454-490`; `getActiveUniform` reports array base as `name[0]` per the ES spec.                                                             |
| §5 P7          | NEAREST-only filtering                                                                                              | Confirmed as a limitation, not real-GPU proof                                   | `PipelineRuntime.ts:193-194,326-327`; post-process and randomart sizing call sites.                                                                                   |
| §5 P8          | `Uniforms` listener has no error isolation                                                                          | Confirmed                                                                       | `Uniforms.ts:47-51`; `PipelineRuntime.ts:592-594`.                                                                                                                    |
| §6.1           | Existing direct coverage                                                                                            | Confirmed, except the invalid-description count (VP-7)                          | The three pipeline test files were read in full.                                                                                                                      |
| §6.2           | Missing coverage list                                                                                               | Confirmed                                                                       | No real WebGL, viewport, wrap/filter, P1, zero/non-integer upload, disposal edge, fractional tick, init-failure, or listener-throw coverage was found.                |
| §7.1/§7.2      | In-repo and external usages                                                                                         | Confirmed, with VP-8’s folded-space citation and VP-9’s randomart omission      | Fresh searches found the listed Engine, Shadertoy, scenario, automa, art-canvas, fracture, randomart, React, and test usages; no additional `core/pipeline` consumer. |
| §7.3           | Absence checks                                                                                                      | Confirmed for pipeline symbols; one sentence is incorrect (VP-9)                | `PipelineRuntime`, `new Uniforms(`, `uploadResource`, `notify: false`, `onChange`, `entries`, `isDisposed`, and `core/pipeline` searches match the report.            |
| §8-§10         | Glossary, questions, cross-domain checks                                                                            | Confirmed                                                                       | Existing glossaries match; cross-domain claims match the Engine, Time, React, Shadertoy, and scenario reports.                                                        |

### 1.2 Formula and behavior re-derivation

The fullscreen vertices were re-derived from the actual source expression:

```text
x = float((gl_VertexID & 1) << 2) - 1.0
y = float((gl_VertexID & 2) << 1) - 1.0

id 0 → (-1, -1)
id 1 → ( 3, -1)
id 2 → (-1,  3)
```

The source comment says the triangle covers `[-1, 1]^2`. The vertices actually over-cover that
square, so the report’s “understates coverage” note is correct.

The per-render order was re-derived:

```text
if needsInit:
    every cadence="init" pass, in declaration order
    needsInit = false
for pass in declaration order:
    if cadence == "frame": execute once
    if cadence == "tick":  execute ticksDue times
```

A failed init pass leaves `needsInit === true`; a failed frame/tick pass does not restore it. The
report’s distinction is correct.

The ping-pong invariant was re-derived from `targetFramebuffer`, `readingTexture`, and `swap`:

```text
non-feedback target: read front.texture, write front.framebuffer
feedback target:     read front.texture, write back.framebuffer, then swap()
after swap:          new front holds the newest result
```

The blend equation was re-derived:

```text
rgbOut = src.rgb * src.a + dst.rgb * (1 - src.a)
aOut   = src.a           + dst.a * (1 - src.a)
```

The RG32F length contract and upload replacement were re-derived:

```text
required = width * height * 2
```

The upload then reallocates with `texImage2D(..., RG32F, width, height, ..., RG, FLOAT, data)`. The
report’s resizing claim and fracture example are correct.

For direct `PipelineRuntime.render` calls, the report’s fractional/negative tick observations are
correct:

```text
ticksDue = 0.2 → one execution
ticksDue = 1.2 → two executions
ticksDue = -1  → zero executions
ticksDue = NaN → zero executions
```

It omitted `Number.POSITIVE_INFINITY`, which makes the loop non-terminating (VP-10).

### 1.3 Pipeline findings and required corrections

#### VP-1 — Incorrect: P1 first-render errors are not surfaced through React `onError`

- Location: `pipeline.md`, P1 (impact sentence), around lines 277-281.
- Current claim: “React surfaces it through `onError` (`packages/glaze/src/react/GlazeCanvas.tsx:46-53`).”
- Source evidence: the `try/catch` in `GlazeCanvas.tsx:35-54` surrounds only `new Engine(...)`.
  `engine.start()` and later RAF work are outside it (`GlazeCanvas.tsx:56-68`). A pipeline failure
  inside `Engine.renderFrame` propagates through `FrameScheduler.handleAnimationFrame`
  (`FrameScheduler.ts:97-135`) and skips rescheduling.
- Correction: replace the sentence with: “When driven by `GlazeCanvas`, this failure occurs in the
  scheduler’s RAF callback, is not routed to `onError`, propagates as an uncaught error, and joins
  Engine F1 / Time T1’s scheduler-stall path.”
- Severity note: keep P1 Medium, but the corrected impact is broader than “a late, slightly
  misleading failure.” Do not add a separate High defect: it is a validation-gap trigger of the
  already-confirmed scheduler stall.

#### VP-2 — Imprecise: fullscreen expression needs explicit parentheses

- Location: §3.3, around lines 116-124.
- Current wording: “`(id & 1) << 2 - 1` and `(id & 2) << 1 - 1`”.
- Source evidence: `PipelineRuntime.ts:17-23` uses
  `float((gl_VertexID & 1) << 2) - 1.0` and `float((gl_VertexID & 2) << 1) - 1.0`.
- Correction: keep the derived vertices, but cite the fully parenthesized expression. The compact
  wording is ambiguous under normal C/GLSL precedence.

#### VP-3 — Imprecise: “partially built runtime leaks nothing” is broader than the evidence

- Location: §3.1 and §3.9, especially lines 86-96 and 211-213.
- Current claim: any constructor throw releases all GPU objects and leaks nothing.
- Source evidence: every _registered_ resource/program and the tested incomplete-framebuffer,
  failed-front-resource, and failed-back-pair paths have cleanup (`PipelineRuntime.ts:203-257,584-590,786-799`).
  But cleanup is not connected to an object that was created inside a helper and not yet returned or
  registered. For example, an unexpected throw between `gl.createProgram` and successful return from
  `CompiledPassProgram` cannot be deleted by `releaseGpuResources`, because the program is not yet
  in `this.passes`.
- Correction: say that registered resources and the tested compilation/framebuffer failure paths are
  cleaned up; state that normal WebGL calls do not throw for GL errors, but that an unexpected
  exception between object creation and registration is not covered by a test.
- Classification: low-priority robustness/evidence gap, not a proved runtime leak.

#### VP-4 — Imprecise: the uniform mapping should mention non-finite and unsigned/unsupported GLSL types

- Location: §3.6 and P6, around lines 172-189 and 306-308.
- Confirmed core mapping: scalar → `uniform1f`/`uniform1i(trunc)`; 2/3/4 tuples → the matching
  `uniformNf`/`uniformNi`; integer-like selection includes `int`, `ivec2..4`, and scalar `bool`.
- Missing qualification: `Math.trunc(NaN)` and `Math.trunc(±Infinity)` remain non-finite and are
  passed to GL. WebGL’s IDL conversion may reject or convert such values, but the report does not
  establish the runtime result. Also, unsigned GLSL types (`uint`, `uvec2..4`) are not selected by
  `isIntegerGlType` (`PipelineRuntime.ts:427-435`), and matrices/array uniforms remain unsupported.
- Correction: add: “The static mapping covers the tested float/int/bool scalar and vector cases.
  Non-finite JS numbers and unsupported GLSL types such as `uint`/`uvec*` or matrices have no
  explicit runtime diagnosis; their GL outcome is not established by the mocks.”
- Severity: no change. No in-repo consumer uses these shapes.

#### VP-5 — Incorrect: zero-size `texImage2D` is not established as `INVALID_VALUE`

- Location: P3, around lines 294-296.
- Current claim: `texImage2D` with `width = 0, height = 0` “per the GL specification generates
  `INVALID_VALUE`.”
- Specification evidence: the OpenGL ES 3.0 `glTexImage2D` reference states `INVALID_VALUE` when
  width/height are **less than 0** or exceed the maximum; it does not list zero as an error in the
  cited error rules. The WebGL 2 text likewise defers to the ES man page and does not add a
  zero-is-invalid rule for the ArrayBufferView path.
- What remains true: `CompiledDataResource.upload` checks only length
  (`PipelineRuntime.ts:338-347`); `uploadResource` adds no dimension validation (`:647-657`).
  Negative dimensions can produce a matching JS length for even-negative products and are a real
  validation gap; fractional dimensions are also unchecked at the API boundary.
- Correction: retitle P3 to “upload dimensions are not validated against the description’s
  positive-integer contract.” Replace the zero-size GPU assertion with: “A zero-size call is outside
  the module’s declared positive-integer convention. The static evidence does not establish its GL
  error or sampling result. Negative dimensions are explicitly invalid per the ES `glTexImage2D`
  error rules; fractional inputs are unchecked at the JS API boundary.”
- Severity: keep Low.

#### VP-6 — Imprecise: array-uniform behavior is exact-name matching, not blanket impossibility

- Location: P6, around lines 306-308.
- Current claim: a consumer’s `uFoo` entry “never matches and is silently skipped.”
- Source/spec evidence: active array uniforms are reported as `name[0]`; `collectActiveUniforms`
  keys that exact name (`PipelineRuntime.ts:401-425`). A store/environment entry literally named
  `uFoo[0]` can therefore upload the first element, while `uFoo` does not match. Whole arrays,
  matrices, and unsupported shapes are not supported.
- Correction: distinguish “base-name entry is skipped” from “no array element can ever be written.”
  The latter is too strong.

#### VP-7 — Incorrect: there are eight invalid-description cases, not nine

- Location: §6.1 item 1, around line 332.
- Current claim: “nine invalid-description cases” at `PipelineRuntime.behavior.test.ts:14-117`.
- Source evidence: the `invalidCases` table contains eight entries: empty resource id,
  non-integer dimensions, duplicate resource id, empty pass id, duplicate pass id, unknown target,
  unknown read resource, and duplicate sampler uniform. The texture-unit overflow is a separate
  test at `:119-140`.
- Correction: “eight invalid-description cases in the parameterized table, plus a separate
  `MAX_TEXTURE_IMAGE_UNITS` overflow test.”

#### VP-8 — Imprecise: the Art Canvas row omits folded-space’s provider default

- Location: §7.2, Art Canvas row, around line 391.
- Current claim: “each with a provider-level `Uniforms`”, followed by four `Experiment.tsx`
  citations.
- Source evidence: cobweb, equalizer, guilloche, and shader-drawing create explicit `Uniforms`
  stores. Folded-space passes no `uniforms` override; `GlazeProvider.tsx:17-27` supplies a default
  empty store.
- Correction: either add `packages/art-canvas/src/experiments/folded-space/Experiment.tsx:15` with
  the wording “default provider `Uniforms`”, or say “four experiments create explicit stores;
  folded-space uses the provider default.”

#### VP-9 — Incorrect: randomart shaders do depend on pipeline semantics

- Location: §7.3 absence-check paragraph, around line 398.
- Current claim: “No shader outside glaze/fracture/automa/art-canvas depends on pipeline semantics.”
- Source evidence: `randomart-ui/src/postProcessing/grain.ts:5-23` and
  `smooth.ts:19-33` consume the pipeline-provided `uResolution` environment and `u_source` sampler.
  Their correctness depends on pass order, target/resource binding, and the Shadertoy adapter’s
  `main` resource. This also contradicts the report’s own randomart row in §7.2.
- Correction: include `randomart-ui` in the list, or replace the sentence with: “No shader outside
  glaze, fracture, automa, art-canvas, and randomart-ui depends on pipeline semantics.”

#### VP-10 — Missing material topic: non-finite `ticksDue` at the public runtime boundary

- Location: §3.4 and §4.8.
- Current claim: fractional values produce `ceil(ticksDue)` executions; negative values produce
  zero; production `Clock.advance` guarantees a nonnegative integer.
- Source evidence: `PipelineRuntime.ts:704-717` uses `for (let tick = 0; tick < ticksDue; tick += 1)`.
  `Number.POSITIVE_INFINITY` therefore never terminates. `NaN` yields zero.
- Correction: add that direct public callers can provoke a non-terminating render with
  `Number.POSITIVE_INFINITY`; production Engine/Clock callers do not. If direct public use is
  intended, finite validation is an author policy question.
- Severity: Low latent validation gap.

#### Lower-priority citation and wording notes

- P1’s “rendering never silently corrupts” is acceptable if read as “no write reaches the RG32F
  resource”; earlier frame/tick passes may have drawn before the failing pass. State that partial
  frame side effects are possible.
- §7.1 says Fracture “reads nothing back.” It is true for `Uniforms.get`, but the phrase could be
  read as “fracture does not use `Uniforms`”; it does use `set` and `uploadResource`.
- §3.9’s deletion-count tests are real, but they do not establish real-driver deletion behavior.
  The report’s static/mock distinction already says this; keep it intact during reconciliation.

---

## Part 2 — Verification of `shadertoy.md`

### 2.1 Claim-group assessment

| Report section | Claim group                                                                                                        | Verdict                                                                            | Decisive evidence                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Scope/purpose  | Wrapper supplies six Shadertoy values; adapter returns description and `frameUniforms`; minimal Image-shader scope | Confirmed                                                                          | `wrap.ts:9-30`; `adapter.ts:105-128`; `types.ts:14-35`; reference note `shadertoy-reference.md:53-58`.                         |
| §2.1           | Export entry points and type contracts                                                                             | Confirmed, with VST-3’s citation nit                                               | `package.json:6-15`; `publicExports.test.ts:7-8,33-44`; `wrap.ts`; `adapter.ts`; `types.ts`.                                   |
| §2.2           | Glaze scenario behavior and reset composition                                                                      | Confirmed                                                                          | `registry.ts:31-38`; `shadertoy/Scenario.tsx:12-32`; `shadertoy/Scene.tsx:18-46`; `shadertoy/Controls.tsx:15-25`.              |
| §2.3           | Randomart live adapter and offscreen wrapper usage                                                                 | Confirmed                                                                          | `randomart-ui/src/components/Scene.tsx:9-67`; `renderOffscreen.ts:7,87-121`.                                                   |
| §3.1           | Wrapper emission order, source assumptions, alpha handling, compile failure messages                               | Confirmed, with VST-2’s fail-fast nuance                                           | `wrap.ts:9-30`; `PipelineRuntime.ts:354-399`; `renderOffscreen.ts:28-40`.                                                      |
| §3.2           | Description graph with and without effects                                                                         | Confirmed                                                                          | `adapter.ts:33-83`; `adapter.test.ts:26-87`; `PipelineRuntime.ts` ping-pong behavior.                                          |
| §3.3           | Frame data flow and exact six-uniform mapping                                                                      | Confirmed                                                                          | `FrameScheduler.ts:97-148`; `Engine.ts:319-356`; `adapter.ts:105-116`; `adapter.test.ts:89-110`; `PipelineRuntime.ts:517-546`. |
| §3.4           | `iTime`, `iTimeDelta`, and `iFrame` origins                                                                        | Confirmed                                                                          | `Clock.ts:43-181`; `FrameScheduler.ts:5-6,24-27,97-148`.                                                                       |
| §3.5           | Frame-rate window algorithm                                                                                        | Confirmed                                                                          | `adapter.ts:11-12,85-103`; test `adapter.test.ts:112-126`.                                                                     |
| §3.6           | Local wall-clock `iDate` formula                                                                                   | Confirmed                                                                          | `adapter.ts:14-22,114`; date test `adapter.test.ts:89-109`.                                                                    |
| §3.7           | Reset, Engine reset, adapter recreation, timeline effects                                                          | Confirmed                                                                          | `adapter.ts:118-128`; `Engine.ts:159-164`; `GlazeCanvas.tsx:29-70`; randomart/Experiment sources.                              |
| §4.1           | Supported/unsupported Shadertoy feature table                                                                      | Confirmed, with VST-2’s nuance on compile behavior                                 | `wrap.ts:13-18`; `adapter.ts:108-115`; reference unsupported scope.                                                            |
| §4.2           | Pixel/resolution/source/effect conventions                                                                         | Confirmed                                                                          | `wrap.ts`, `adapter.ts`, `Engine.ts`, randomart effect shaders.                                                                |
| §4.3           | Randomart dimension/recreation lifecycle                                                                           | Confirmed                                                                          | `randomart-ui/src/components/Scene.tsx:16-67`; `Experiment.tsx:9-18`; `Engine.ts:38-50`.                                       |
| ST-D1          | Scenario Reset does not restore `iFrame` or render delta                                                           | Behavior Confirmed; “Medium definite defect” is Unsupported interpretation (VST-1) | `Controls.tsx:19-25`; `Clock.ts:157-164`; `adapter.ts:118-122`; `FrameScheduler.ts:24-27,127-148`.                             |
| ST-D2          | Randomart paused Reset can leave the image unchanged                                                               | Confirmed                                                                          | `Experiment.tsx:9-18`; `PlaybackControls.tsx:24-29`; `FrameScheduler.ts:39-44,84-114`; `Clock.ts:157-164`.                     |
| ST-D3          | Legal effect dimensions can desynchronize `fragCoord`/`iResolution`                                                | Confirmed                                                                          | `adapter.ts:39-78,105-116`; `PipelineRuntime.ts:743-753`; options do not require equality.                                     |
| ST-D4          | PNG export omits active effects despite README wording                                                             | Confirmed                                                                          | `Scene.tsx:39-58`; `exportPng.ts:24-34`; `renderOffscreen.ts:58-121`; `README.md:118-123`.                                     |
| ST-D5          | randomart-core validation uses a stale, different preamble                                                         | Confirmed                                                                          | `randomart-core/src/glslang.test.ts:47-120`; `wrap.ts:9-30`.                                                                   |
| §5.2           | Explicit compatibility limitations                                                                                 | Confirmed                                                                          | Reference scope; absent declarations/mappings in wrapper and adapter.                                                          |
| ST-R1          | Recreation restarts frame continuity while Clock can persist                                                       | Confirmed                                                                          | `randomart-ui Scene.tsx`; `GlazeCanvas.tsx:29-70`; `FrameScheduler.ts:24-27,138-148`.                                          |
| ST-R2          | Long pause/large delta can produce surprising `iTimeDelta`/`iFrameRate`                                            | Confirmed                                                                          | `FrameScheduler.ts:138-148`; `adapter.ts:89-103`.                                                                              |
| ST-R3          | Validation split between adapter and runtime                                                                       | Confirmed                                                                          | `adapter.ts:39-46`; `PipelineRuntime.ts:58-103`.                                                                               |
| ST-R4          | Offscreen renderer is a partial host                                                                               | Confirmed                                                                          | `renderOffscreen.ts:105-121` sets only `iResolution` and `iTime`.                                                              |
| ST-R5          | Two observers must agree for source/effect sizing                                                                  | Confirmed                                                                          | `Scene.tsx:16-37,46-59`; `GlazeCanvas.tsx:58-63`; no adapter resize method.                                                    |
| §5.4           | Existing and missing tests                                                                                         | Confirmed                                                                          | Wrapper/adapter/offscreen/export/glslang tests were read; the listed gaps exist.                                               |
| §6             | Runtime and documentary usages                                                                                     | Confirmed                                                                          | Fresh searches found no additional runtime adapter/wrapper consumer; the listed static references are accurate.                |
| §7/§8          | Glossary proposals and cross-domain handoffs                                                                       | Confirmed                                                                          | They match the code and the other audit reports.                                                                               |

### 2.2 Formula and behavior re-derivation

The six-uniform mapping is exact:

```text
iResolution = [context.width, context.height, 1]
iTime       = context.elapsedSeconds
iTimeDelta  = context.deltaSeconds
iFrameRate  = adapter-local windowed rate, initially 60
iFrame      = context.frameIndex
iDate       = [local year, zero-based local month, local day, local seconds of day]
```

The adapter’s frame-rate window is:

```text
if deltaSeconds <= 0: return current rate
windowSeconds += deltaSeconds
windowFrames  += 1
if windowSeconds >= 0.5:
    current rate = windowFrames / windowSeconds
    reset both window accumulators
return current rate
```

Thus two positive `0.25 s` deltas produce `60` then `2 / 0.5 = 4`; `reset()` restores `60`. The
report’s examples and “discard overshoot” wording are correct.

The presentation delta is:

```text
iTimeDelta = max(0, currentRenderedRafTimestamp - previousRenderedRafTimestamp) / 1000
```

It is zero only for the scheduler’s first rendered frame or for a backward RAF timestamp; it is not
Clock’s speed-scaled simulation delta. The report’s speed/pause distinction is correct.

The local date vector is:

```text
secondsOfDay = hours * 3600 + minutes * 60 + seconds + milliseconds / 1000
iDate = [year, month, day, secondsOfDay]
```

with JS local getters. The report’s `2024-01-02 03:04:05.678` example gives `11045.678`, matching the
test.

The effect-chain target sequence was re-derived:

```text
source:             write main (non-feedback → front)
intermediate effect: read front, write back, swap
final effect:       read new front, write screen
```

For a single effect, it reads the source pass’s `front` and writes screen without a swap. This
matches the runtime code.

### 2.3 Shadertoy findings and required corrections

#### VST-1 — Unsupported interpretation: ST-D1’s “Medium definite defect” severity

- Location: §5.1 ST-D1, around lines 294-308.
- Confirmed behavior: the scenario reset calls `clock.reset()`, `adapter.reset()`, and
  `engine.invalidate()`. Clock elapsed time and adapter frame-rate history are reset; scheduler
  `frameIndex` and `lastRenderTimestampMilliseconds` are not. The first rendered frame after reset
  has Clock delta zero, so `iTime` is zero; `iFrame` and the presentation delta retain prior
  history.
- Interpretation gap: the report labels this a Medium _definite defect_. The code establishes the
  behavior, but not that the intended reset contract includes `iFrame` and `iTimeDelta`. The
  repository reference calls `iFrame` “shader playback frame”, which supports the compatibility
  concern, but the public adapter exposes a separate `reset` that explicitly resets only frame-rate
  state.
- Correction: keep the facts. Relabel ST-D1 as “Low / compatibility-policy gap” or move it to an
  unresolved author decision. Wording: “The scenario Reset is a Clock/adapter-rate reset, not a full
  Shadertoy playback reset. Shaders that read `iFrame` or rely on a reset `iTimeDelta` will not
  return to their original timeline state.”
- Reconciliation: merge with Engine F6 (“reset is deliberately narrow”) and Time’s scheduler reset
  policy question. Do not carry two independent Medium reset defects for the same missing scheduler
  contract.

#### VST-2 — Imprecise: unsupported Shadertoy uniforms do not always fail compilation

- Location: §4.1 interpretation after the feature table, around line 259.
- Current claim: unsupported names “normally produce GLSL compilation errors when pasted source
  references them”, because no compatibility declarations are emitted.
- Source evidence: if a pasted shader only _references_ an undeclared identifier, compilation fails.
  But if it _declares_ the unsupported uniform itself, for example `uniform vec4 iMouse;` or
  `uniform sampler2D iChannel0;`, the shader can compile. `iMouse` remains zero; a channel sampler
  receives whatever the generic runtime bound or no valid channel content. The adapter supplies no
  meaningful mapping either way.
- Correction: replace “normally fail” with: “References to undeclared unsupported names fail
  compilation. Declarations of those names by the pasted source can compile, but receive no
  supported Shadertoy semantics.”

#### VST-3 — Imprecise citation: `ShadertoyAdapter` row

- Location: §2.1 public-item table.
- Current evidence includes `packages/glaze/src/core/pipeline/Uniforms.ts:1-6`.
- Source evidence: those lines define `UniformValue`, not the adapter. `types.ts:31-35` is the
  decisive adapter contract; `adapter.ts:124-128` is the decisive returned object.
- Correction: cite `shadertoy/types.ts:31-35` and `shadertoy/adapter.ts:124-128`; optionally retain
  `Uniforms.ts:2-6` only as the definition of `UniformValue`.

#### VST-4 — Lower-priority wording: `adapter.reset()` does not request a frame

- Location: §3.7 and ST-D1.
- Current wording can leave the impression that reset itself affects the next render.
- Source evidence: `adapter.reset()` mutates three frame-rate fields only (`adapter.ts:118-122`).
  The Glaze scenario separately invalidates (`Controls.tsx:19-25`). Randomart does not call adapter
  reset.
- Correction: when summarizing reset, say “adapter reset changes only local frame-rate history;
  rendering still requires Clock activity or an explicit invalidation.”

#### Lower-priority verification notes

- The claim that randomart generated sources use only `fragCoord`, `iResolution`, and optional
  `iTime` is supported by `randomart-core/src/emit.ts:146-184`, `glsl.ts:23-26`, and the emission
  tests/snapshots.
- The claim that all randomart effects default inactive is supported by
  `postProcessing/effects.ts:13-35` and `stores/postProcessingStore.ts:10-22`.
- The offscreen renderer’s “sets only `iResolution` and `iTime`” claim is exact
  (`renderOffscreen.ts:105-118`). It also does not create a pipeline/adapter or set the other four
  wrapper uniforms.
- The no-other-runtime-consumer claim was re-searched for `createShadertoyAdapter`,
  `wrapShadertoyFragment`, `mainImage`, and `i*` uniforms. Only the listed Glaze and randomart
  runtime sites consume them; `packages/ui` and the notebook occurrence are documentary.

---

## Part 3 — Cross-report consistency

| Subject                       | Reports                                                        | Resolution                                                                                                                                                                          |
| ----------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First-render error routing    | `pipeline.md` P1 vs `engine.md` F1 / `react-facade.md` R1      | Code supports Engine/React: `GlazeCanvas.onError` covers only constructor failure; RAF render errors escape and can stop rescheduling. Apply VP-1.                                  |
| Scheduler stall scope         | `pipeline.md` §4.8 vs Engine F1 / Time T1                      | Consistent. A pipeline throw joins the existing scheduler-stall defect; do not duplicate it as a new High.                                                                          |
| Reset semantics               | `shadertoy.md` ST-D1 / Engine F6 / Time reset questions        | Factually consistent: runtime reset only re-arms init passes; Clock reset and adapter reset are separate. ST-D1’s defect label is an author policy question (VST-1).                |
| Randomart paused reset        | `shadertoy.md` ST-D2 vs Time/React render gate                 | Consistent: a paused Clock reset notifies, but the scheduler has no dirty flag/pending steps and does not render.                                                                   |
| Offscreen resolution          | `pipeline.md` §4.1 / Engine F5 vs `shadertoy.md` ST-D3         | Consistent. ST-D3 is the Shadertoy-specific instance of the general `uResolution`/active-target distinction. Reconcile as one defect family with one consumer-specific consequence. |
| NEAREST filtering             | `pipeline.md` P7 vs post-process/Shadertoy notes               | Consistent and correctly classified as a limitation. No real-GPU visual evidence exists.                                                                                            |
| Recreation timeline           | `shadertoy.md` ST-R1 vs React/Time recreation and `frameIndex` | Consistent: pipeline identity recreation resets scheduler/adapter history while a provider Clock can persist.                                                                       |
| DPR-only changes              | `shadertoy.md` ST-R5 vs Engine F3                              | Consistent. Reconcile as the same DPR limitation, with ST-R5 adding the randomart two-observer risk.                                                                                |
| RG32F dimensions              | `pipeline.md` P3 vs `shadertoy.md` ST-R3                       | No contradiction. ST-R3 concerns description validation at runtime construction; P3 concerns later `uploadResource` dimensions.                                                     |
| Randomart pipeline dependency | `pipeline.md` §7.2/§7.3                                        | Internal contradiction only. §7.2 correctly lists randomart; §7.3’s “no shader outside …” sentence omits it. Apply VP-9.                                                            |
| P1 reset/init behavior        | Pipeline P1 vs Shadertoy scenario reset                        | No direct conflict. P1 concerns a description targeting a data resource; Shadertoy reset concerns Clock/adapter/scheduler state.                                                    |

---

## Part 4 — Confirmed defects, corrected severity view

Severity labels below are reconciliation proposals based on verified current impact, not new real-GPU
proof.

**High**

- No new independent High defect. A P1 violation feeds the already-confirmed High Engine F1 / Time
  T1 scheduler-stall path, but should not be counted twice.

**Medium**

- **P1 (corrected impact).** A non-blend pass can declare an RG32F data resource as its target,
  pass construction, and fail at first render. It is not routed to `onError` and joins the RAF
  scheduler-stall path.
- **P2.** Uniform width/type mismatches and store/environment names colliding with sampler names
  produce unchecked GL errors; nothing calls `getError`. The randomart `uResolution` regression note
  is static documentation of the intended failure mode, not driver proof.
- **ST-D2.** Randomart’s paused Reset can leave the last rendered frame on screen even though
  elapsed time has changed.
- **ST-D3.** The public adapter permits `main` dimensions different from the canvas while source
  shaders still receive canvas-sized `iResolution`, breaking the usual `fragCoord / iResolution.xy`
  invariant.
- **ST-D4.** PNG export omits active post-processing effects while the README says the export
  matches the live image.

**Low / policy or limitation**

- **P3 (corrected).** Upload dimensions do not enforce the positive-integer description contract.
  Negative dimensions are invalid per the ES reference; zero/fractional runtime consequences are not
  established by static evidence.
- **P4.** `ResourceDescription` is accidentally declared twice in `types.ts`.
- **P5.** Post-disposal method policy is asymmetric: `render` throws, `reset`/`uploadResource` are
  silent.
- **P6.** Unsupported numeric/array/matrix/sampler value shapes have no explicit runtime diagnosis;
  base-name array entries are skipped.
- **P7.** NEAREST-only filtering is a real visual-quality limitation for resized/fixed-size
  offscreen content.
- **P8.** `Uniforms` listener iteration has no error isolation.
- **VP-3.** Partial-construction cleanup is tested for registered objects and named failure paths,
  not for unexpected exceptions between creation and registration.
- **VP-10.** A direct public `render(Number.POSITIVE_INFINITY, ...)` would not terminate.
- **ST-D1 (reclassified by VST-1).** Scenario Reset restores Clock time and frame-rate state, but
  not scheduler `frameIndex` or render delta. Whether this is a defect depends on the intended
  playback-reset contract.
- **ST-D5.** randomart-core GLSL validation uses a stale, different preamble instead of the current
  Glaze wrapper.

**Risks / limitations, not established defects**

- ST-R1: pipeline/adapter recreation can restart render-frame continuity while preserving Clock
  time.
- ST-R2: long idle/pause gaps can produce large `iTimeDelta` and low `iFrameRate`.
- ST-R3: adapter/runtime validation split gives later, less local diagnostics for some malformed
  effect dimensions/IDs.
- ST-R4: the offscreen renderer is intentionally a partial host.
- ST-R5: randomart source sizing depends on two observers agreeing; DPR-only changes have no
  dedicated listener.
- Unsupported Shadertoy features remain unsupported by declared scope. A user-declared unsupported
  uniform may compile with zero/default semantics rather than fail fast.

---

## Part 5 — Claims requiring correction

Apply these exact corrections during final reconciliation:

1. **Pipeline P1:** remove “React surfaces it through `onError`.” State that RAF render errors are
   not routed to `onError` and join Engine F1 / Time T1.
2. **Pipeline P3:** remove the “zero size generates `INVALID_VALUE`” claim. Keep the missing
   positive-integer validation and the negative-dimension invalidity.
3. **Pipeline §3.3:** write the vertex expressions with explicit parentheses.
4. **Pipeline §6.1:** change “nine invalid-description cases” to “eight invalid-description cases,
   plus a separate texture-unit overflow test.”
5. **Pipeline §7.3:** include `randomart-ui` among shader consumers of pipeline semantics.
6. **Pipeline Art Canvas usage:** clarify folded-space’s default provider `Uniforms`.
7. **Pipeline cleanup wording:** narrow “leaks nothing” to registered objects and tested failure
   paths.
8. **Pipeline uniform mapping:** add non-finite/unsupported GLSL type qualification and distinguish
   base-name array entries from `name[0]`.
9. **Pipeline ticksDue contract:** mention direct `Infinity` behavior.
10. **Shadertoy ST-D1:** reclassify from Medium definite defect to Low/compatibility policy, or move
    it to the author-decision list.
11. **Shadertoy unsupported features:** distinguish undeclared-reference compile failure from
    user-declared unsupported uniforms that can compile with no meaningful value.
12. **Shadertoy citations:** replace the `Uniforms.ts` citation in the `ShadertoyAdapter` row with
    `shadertoy/types.ts:31-35` and `shadertoy/adapter.ts:124-128`.

---

## Part 6 — Unresolved author-only questions

These require product/policy decisions rather than more code reading:

1. Should the pipeline validator reject any pass targeting an RG32F data resource at construction,
   not only blend passes (P1)?
2. Should sampler names be reserved, or should draw-time diagnostics check uniform width/type and
   call `getError` (P2)?
3. Should `uploadResource` enforce positive integer dimensions, and should post-disposal
   `reset`/`uploadResource` remain silent while `render` throws (P3/P5)?
4. Should the duplicate `ResourceDescription` declaration be merged (P4)?
5. Is NEAREST-only filtering deliberate, and should RGBA8 resources support a filter option (P7)?
6. Is the public `render(ticksDue, ...)` contract limited to finite nonnegative integers from Clock,
   or should the runtime validate `Infinity`/`NaN` (VP-10)?
7. Should `PassBlend` remain only `'alpha'`?
8. Should `Uniforms` gain deletion and listener error isolation (P8)?
9. Is scenario/Shadertoy Reset intended to restore the full playback timeline (`iTime`, `iFrame`,
   first `iTimeDelta`, frame-rate history), or only the Clock/adapter fields it currently resets
   (ST-D1 / Engine F6)?
10. Must the Shadertoy `main` resource always equal canvas dimensions, or should target-specific
    resolution uniforms be introduced (ST-D3 / Engine F5)?
11. Should PNG export replay active effects, or should it be documented as source-only (ST-D4)?
12. Is full Engine/adapter recreation on source/effect/size change the intended timeline policy
    (ST-R1)?
13. Is the offscreen renderer intentionally randomart-only, or should it become a complete
    Shadertoy host with all six uniforms (ST-R4)?
14. Should unsupported but user-declared Shadertoy uniforms fail fast, be ignored, or be documented
    as zero/default compatibility behavior (VST-2)?
15. Is the broader partial-construction guarantee (“unexpected exceptions leak nothing”) intended,
    or is cleanup required only for registered objects and the tested compile/framebuffer failures
    (VP-3)?

---

## Part 7 — Final reconciliation checklist

- [ ] Apply VP-1 through VP-10 and VST-1 through VST-4 only where the final wording above is
      consistent with the source.
- [ ] Keep `Verified in code` separate from spec-based WebGL claims and from interpretations.
- [ ] Do not convert mock call sequences into real-GPU validation.
- [ ] Deduplicate the scheduler-stall path: P1 is a trigger of Engine F1 / Time T1, not a separate
      High defect.
- [ ] Deduplicate Engine F5 and Shadertoy ST-D3 as one target-resolution family.
- [ ] Deduplicate Engine F3 and Shadertoy ST-R5 as one DPR/observer limitation.
- [ ] Deduplicate reset policy: Engine F6, pipeline reset, and ST-D1 describe different layers of
      the same missing full-reset contract.
- [ ] Keep ST-R1–ST-R5 and the unsupported-feature list in the limitations/risks section unless the
      author turns them into intended contracts.
- [ ] Preserve `uPointerPosition.md` unchanged.
- [ ] Recheck all edited report links and line citations after reconciliation.
- [ ] Confirm that only audit documents changed and that no code, test, or package configuration was
      modified.

---

## Completion confirmation

Both reports received a classified, source-backed review. Every material claim group listed above
was checked against the current working tree; formulas were re-derived; external usage searches were
rerun; and unsupported runtime claims and severity overstatements were flagged. Static verification
only was performed: no build, test, browser, or GPU program was run, and no real-driver behavior is
asserted beyond the cited specification rules. Only this file was written.
