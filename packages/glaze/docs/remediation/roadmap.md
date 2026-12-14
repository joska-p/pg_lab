# Glaze remediation roadmap

The architecture-first remediation roadmap for the reconciled Glaze audit
([audit index](../audit/index.md)). It gives every deduplicated audit entry
an owning remediation wave or an explicit out-of-scope ruling, and binds
each wave to the evidence strategy of the
[validation decision](https://github.com/joska-p/pg_lab/issues/24#issuecomment-7660908661).

Decided in [#20](https://github.com/joska-p/pg_lab/issues/20) from the settled
contracts #23, #19, #25, #21, #27, #22, #26, and #24. Planning only: this file
orders the work; it contains no implementation.

## 1. Principles

- **Architecture before local fixes.** Waves follow architectural dependency,
  not the audit's report order. Targeted changes over rewrite; the API may
  evolve where a contract requires it.
- **Workspace green at every wave boundary.** The wave that changes an API
  migrates every in-repo consumer of that API in the same wave. There are no
  temporary compatibility layers, deprecation modes, or aliases anywhere in
  this plan; every removal is direct (section 5).
- **One wave owns each finding.** Every deduplicated register entry has
  exactly one owning wave in section 4, or an explicit out-of-scope ruling
  (section 6); where a decision splits a family into facets, each facet
  names its wave. No deferred technical debt exists.
- **Evidence per the validation decision.** The honesty rule holds: only E3
  (real GLSL compilation) and E4 (browser) may prove pixels, drivers, real
  events, or real timing. #24 fixes the policy and the evidence matrix; this
  roadmap assigns every matrix check to its wave (per-wave Evidence lines and
  section 4).
- **Every wave closes at its wave gate** (#24): E1 contract suites for the
  wave's contracts, green E2 (typecheck, boundaries, exports, absence), green
  workspace `vp test`, its `validation.md` section filled, E3 for every
  touched shader, and same-wave E4 for browser-only behavior. No wave closes
  with an untested contract.

## 2. Wave overview

| Wave | Theme                                                   | Decisions                    |
| ---- | ------------------------------------------------------- | ---------------------------- |
| W0   | Evidence infrastructure                                 | #24                          |
| W1   | Engine lifecycle and error contracts                    | #23                          |
| W2   | React ownership, identity, and publication              | #21                          |
| W3   | Input, geometry, and DPR                                | #27                          |
| W4   | Time and presentation                                   | #19                          |
| W5   | Pipeline validation, uniforms, canvas-matched resources | #25, #22 (capability)        |
| W6   | Shadertoy wrapper surface and randomart                 | #22, #26 (consumer outcomes) |
| W7   | Scenario workbench and remaining consumers              | #26                          |
| W8   | Final integration validation and closure                | #24                          |

Dependency order (execution is linear; the graph records what truly blocks):

```text
W0 -> W1 -> W2 -> W3 -> W5 -> W6 -> W7 -> W8
      |
      +-> W4 ----------------------------------^ (joins before W6; independent of W2/W3)
```

Dependencies, in one list: W1 is the root — every later wave builds on the
fault, disposal, and listener contracts. W2–W4 are mutually independent once
W1 lands; the sequence above optimizes review locality (facade, then input,
then time). W5 needs W3, because canvas-matched resources must follow the
drawing buffer across Engine-owned DPR and geometry changes to be complete.
W6 needs W5 (`uTargetResolution`, filter, construction validation) and W2
(recreation continuity, publication). W7 needs W6 (wrapper, chain pattern,
reset composition) and W5. W8 re-runs everything on real hardware GPU and
closes the plan.

## 3. Waves

### W0 — Evidence infrastructure

**Goal.** All evidence tooling from #24 exists before the first contract wave
closes.

**Deliverables.**

- Consolidated fault-injecting WebGL2 mock at the mock seam, evolved from
  `src/tests/webgl2Mock.ts`: fault injection at GL calls and callbacks, RAF and
  ResizeObserver control, pointer event simulation.
- Absence-test mechanism (`src/tests/absence.test.ts`) scanning workspace
  sources for removed identifiers; the identifier list grows as each wave's
  removals land.
- CI workflow running `vp check` and `vp test` with glslang installed, so E3
  suites never silently skip (E4 stays out of CI, executed manually).
- Automated E4 harness (recommend Playwright, software WebGL2): pointer
  sequences with capture, DPR emulation, resize/scroll, `WEBGL_lose_context`,
  pixel readback, screenshots.
- `packages/glaze/docs/validation.md` skeleton: one section per wave, dated E4
  checklists with GPU and captures, the bounded-claims register, E2 migration
  proofs.

**Audit items.** None remediated; the audit's section 8 tooling gap is
closed for all later waves.

**Evidence.** The infrastructure itself; gate = it exists and CI is green.
Recorded in the W0 section of `validation.md`.

### W1 — Engine lifecycle and error contracts (#23)

**Owns.** The register entries assigned to W1 in section 4: the High
frame-exception family, setup rollback, post-disposal policy, and listener
isolation.

**Deliverables.** Contained, phase-annotated faults (`construction`, `setup`,
`resize`, `frame`, `context-loss`) reported through the latest
`GlazeCanvas.onError`; throwing `onError` propagates without recursion; fault
episodes with listener aggregation; failed frames do not advance `frameIndex`;
pointer history advances only after successful pipeline rendering; frames are
not transactions; atomic construction and setup with exhaustive rollback and
aggregated cleanup diagnostics; idempotent disposal with uniform post-disposal
no-ops across Engine and PipelineRuntime; listener isolation (stable rounds,
deferred additions, removal before turn, `AggregateError` outside
canvas-owned operations); read-only frame snapshots; context-loss interception
and reporting (detection completed in W3); facade wiring in `GlazeCanvas`.

**Key files.** `core/time/FrameScheduler.ts`, `core/engine/Engine.ts`,
`core/engine/EngineStore.ts`, `core/time/Clock.ts`, `core/pipeline/Uniforms.ts`,
`core/time/types.ts`, `react/GlazeCanvas.tsx`.

**Breaking changes.** Error semantics gain phases and episodes;
post-disposal behavior becomes uniformly no-op (previously asymmetric);
listener subscription aliasing disappears.

**Consumers migrated.** None require source changes; the workspace stays
green by typecheck.

**Evidence.** E1: full #23 matrix block (fault episodes, `frameIndex`,
pointer history, all-listeners-with-aggregation, recovery paths, throwing
`onError`, setup rollback with fault injection, disposal idempotence,
snapshots). E4 automated: real RAF cadence and coalescence observed at least
once. E2: typecheck, boundaries, exports. Recorded in the W1 section of
`validation.md`.

### W2 — React ownership, identity, and publication (#21)

**Owns.** The register entries assigned to W2 in section 4: React ownership,
identity, publication, and the scoped reset contracts.

**Deliverables.** At most one canvas per provider (second canvas is a React
configuration error that never overwrites); per-slot lazy default controllers
parked frozen and resumed with state; recreation only on canvas remount,
pipeline identity change, or identity change of a controller in use — never
on `frameUniforms`, `onError`, `className`, or `style`; ownership-based
continuity (fresh GPU resources, `frameIndex`, deltas, and Fps; external
controller state survives); context-loss containment with consumer-remount
(`key`) recovery; publication only after complete setup, in the order
unpublish, dispose, set up, publish, with a transient `null`;
`publish(engine)` raises on a different published Engine;
`EngineStore.clear()` renamed `unpublish(expectedEngine)`; committed
`frameUniforms` identity changes (including to `undefined`) invalidate paused
and null-clock Engines; `CameraControls` loses its `view` prop and uses the
provider View exclusively; `Engine.bindViewControls(options?)` binds only the
Engine's own View; `Engine.reset()` renamed `resetPipeline()`; `View.reset()`
and `Clock.reset()` keep their names; documented style-replacement semantics;
documented intentional absence of shared-type subpath exports.

**Key files.** `react/GlazeProvider.tsx`, `react/GlazeCanvas.tsx`,
`core/engine/EngineStore.ts`, `react/CameraControls.tsx`,
`core/engine/Engine.ts`, `react/hooks.ts`, `react/types.ts`.

**Breaking changes.** `CameraControls.view` removed;
`EngineStore.clear()` removed; `Engine.reset()` renamed;
`bindViewControls` signature changed.

**Consumers migrated.** art-canvas provider-override call sites (M11);
automa, fracture, randomart-ui by typecheck.

**Evidence.** E1: full #21 matrix block (transitions, publication, parked
defaults, StrictMode replay, drag disposal). E2: exports plus absence
(`Engine.reset(`, `EngineStore.clear(`). Recorded in the W2 section of
`validation.md`.

### W3 — Input, geometry, and DPR (#27)

**Owns.** The register entries assigned to W3 in section 4: pointer identity
and lifecycle, geometry reprojection, DPR, and `View` validation.

**Deliverables.** One-active-pointer contract (first primary contact opens
the stroke; only that ID's events move or release it) shared by pan and
drawing; terminal events (`pointerup`, `pointercancel`, `pointerleave`,
`lostpointercapture`) end strokes without button gating; drawing acquires
pointer capture and observes capture loss; unbind and `dispose()` release
capture, end the stroke, and clear only canvas-created state; the default
canvas style gains `touch-action: none`, replaceable through the documented
style contract; the full pointer history lives in client coordinates and is
reprojected together on any geometry change (resize, scroll, layout), which
invalidates; the reserved built-in `uPointerPresent` (`0`/`1`) exposes
presence; the Engine owns DPR monitoring (drawing-buffer re-evaluation when
rounded physical dimensions change), geometry observation (scroll and layout
movement), and context-loss detection, completing W1's path; React keeps only
the CSS ResizeObserver bridge to `engine.resize()`; `View` validates all
numerics with argument errors; `zoomFactor` (finite, > 1) and `panButton`
(nonnegative integer; never `0` with a bound Pointer) are validated at
binding; the wheel keeps one sign-based step per nonzero event, documented as
the intended feel, non-passive with `preventDefault()`; scene coordinates
remain the only core convention, with the canonical scene-to-UV formula
documented (no helper module, no `uPointerUv`).

**Key files.** `core/engine/Engine.ts`, `core/input/InputManager.ts`,
`core/pointer/Pointer.ts`, `core/view/View.ts`, `react/GlazeCanvas.tsx`,
`core/view/coordinates.ts`.

**Breaking changes.** Invalid `View`, `zoomFactor`, and `panButton`
configurations now throw; the default style changes (touch-action).

**Consumers migrated.** automa, art-canvas, fracture, randomart-ui by
typecheck and pointer-behavior review.

**Evidence.** E1: full #27 matrix block (terminal events without gating,
active-ID scoping, capture loss, reprojection, presence transitions, numeric
validation, binding validation). E4 automated: the events block — pointer
sequences with `pointercancel` (`button = -1`), capture loss, simulated touch
strokes with touch-action, sign-based wheel with `preventDefault`,
resize/scroll alignment, DPR emulation (buffer, `uResolution`, canvas-matched
resources follow), hover under the cursor — and the context-loss episode via
`WEBGL_lose_context` (contained, reported, old Engine never reused, remount
recovery). The whole context-loss path first exists here, so its E4 check
belongs to this wave. Recorded in the W3 section of `validation.md`.

### W4 — Time and presentation (#19)

**Owns.** The register entries assigned to W4 in section 4: tick delivery
and accounting, time-source ownership, and presentation FPS.

**Deliverables.** Manual steps have priority within the eight-tick cap; a
manual remainder persists until delivered; scheduled backlog never consumes
manual work; scheduled overflow preserves the fractional sub-tick remainder;
`tickCount` counts delivered ticks (including manual, excluding discarded
scheduled); consumed time and ticks are not rolled back on frame failure;
`FrameScheduler` is the only supported Clock-advancement caller; non-finite
timestamps fault before mutation; backwards timestamps are ignored without
mutation; `deltaSeconds`, `uFrameDelta`, and `iTimeDelta` stay real,
unscaled, and unclamped, with the first rendered frame at zero, documented as
an intentional contract; Fps measures `frames * 1000 / elapsed` over
non-overlapping 500 ms windows, showing dash, then `0 fps`, then idle
`0 fps` with per-frame re-arm; `updateIntervalMs` must be finite and strictly
positive or React throws a configuration error; the `smoothing` prop and the
EMA are removed directly.

**Key files.** `core/time/Clock.ts`, `core/time/FrameScheduler.ts`,
`react/Fps.tsx`.

**Breaking changes.** `smoothing` prop removed; Fps metric semantics change.

**Consumers migrated.** SpeedLab and randomart-ui by typecheck; their visible
remediation lands in W6/W7.

**Evidence.** E1: full #19 matrix block (manual priority, combined backlog,
overflow remainder, running-clock Step, delivery accounting, timestamp
validation, idle deltas, Fps windows). E4 automated: real throttling timing
observed at least once (bounded claim 4 covers real hidden-tab timing). E2:
absence (`smoothing`). Recorded in the W4 section of `validation.md`.

### W5 — Pipeline validation, uniforms, and canvas-matched resources (#25, #22 capability)

**Owns.** The register entries assigned to W5 in section 4: eager pipeline
validation, reserved namespaces, and resource contracts — plus the
canvas-matched resource capability that #22 delegates to this roadmap
(decided: it lands here).

**Deliverables.** The per-pass built-in `uTargetResolution` beside
canvas-only `uResolution`; both resolutions, every built-in, and every pass
sampler name are reserved against store and `frameUniforms` overrides;
construction validation of description and resource dimensions, unique IDs
and references, resource formats and filtering, pass targets, shader
compile/link, active uniform types, exact sampler/read correspondence, and
initial store names and values; whole-frame preflight before the first draw
(dynamic collisions, missing values, arity, finiteness) so no avoidable
failure leaves partial draws; supported value shapes (float, integer, boolean
scalars, vectors of width 2–4) with finiteness and arity enforced; active
arrays, matrices, unsigned types, and unsupported samplers fail construction
with pass/name/type diagnostics; every active non-sampler uniform receives
exactly one value; every active `sampler2D` occurs exactly once in `reads`;
every pass targeting an RG32F resource is rejected at construction with or
without blending; one consolidated `ResourceDescription` declaration;
`uploadResource` requires positive integer dimensions and a payload of
exactly `width * height * 2` floats; RGBA8 resources gain
`filter: 'nearest' | 'linear'` with `nearest` as the permanent default, RG32F
stays nearest-only, mipmapping stays out of scope; direct
`PipelineRuntime.render` requires a finite nonnegative integer `ticksDue`;
VAO, default framebuffer, and blend state are restored on success and
failure; post-disposal operations follow W1's no-op policy; the legacy
built-in override mode is removed without alias; and the canvas-matched
resource — a `Resource` whose size follows the canvas drawing buffer across
resizes, with description vocabulary and automatic update on
`engine.resize()` — is implemented for W6/W7 to consume. Shaders that use the
active viewport migrate to `uTargetResolution`; in-repo migrations happen in
the waves that own those files (W6 randomart, W7 scenarios).

**Key files.** `core/pipeline/PipelineRuntime.ts`,
`core/pipeline/types.ts`, `core/pipeline/Uniforms.ts`,
`core/engine/Engine.ts` (frame environment).

**Breaking changes.** Override mode removed; invalid descriptions, uploads,
and direct tick counts now fail eagerly; `uTargetResolution` added.

**Consumers migrated.** fracture (RG32F upload validation); randomart-ui and
scenario shader migrations land in W6/W7.

**Evidence.** E1: full #25 matrix block (all construction rejections,
preflight, reservations, cleanup guarantees, canvas-matched follow on
`engine.resize()`). E4 automated: the pixels/GPU block — evolving ping-pong
pixels by readback, straight-alpha blend output, framebuffer completeness,
per-pass viewport with `uTargetResolution`, honored wrap/filter (nearest vs
linear visible in readback), RG32F reads, disposal without residual GL
errors, real compile/link logs in construction errors. E2: absence (override
mode, duplicate `ResourceDescription`). Recorded in the W5 section of
`validation.md`.

### W6 — Shadertoy wrapper surface and randomart (#22, #26 consumer outcomes)

**Owns.** The register entries assigned to W6 in section 4: the Shadertoy
surface, offscreen export, and the randomart consumer outcomes.

**Deliverables.** The Shadertoy adapter family is deleted without alias
(`createShadertoyAdapter`, `ShadertoyAdapter`,
`ShadertoyAdapterOptions`, `ShadertoyEffect`, and the adapter-scoped
`resetFrameRate` with its owner); Glaze's Shadertoy surface is the pure
`wrapShadertoyFragment`, which declares the reserved built-ins
`uResolution`, `uTime`, `uFrameDelta`, `uFrame` and aliases them as GLSL
globals — `iResolution = vec3(uResolution, 1.0)`, `iTime`, `iTimeDelta`,
`iFrame` — assigned at the top of the generated `main()`;
`iFrameRate` and `iDate` are dropped; the wrapper documents the alias subset,
unsupported-name behavior, and source assumptions; sources always render at
canvas resolution into canvas-matched resources (ST-D3 and ST-R5
unrepresentable; no `width`/`height` anywhere); the effect chain is a
consumer-owned pattern — randomart-ui owns one chain builder shared by its
live canvas and its PNG export, which reproduces the live image with active
effects at the requested export size in a first-frame environment
(`iTimeDelta` 0, `iFrame` 0); the hand-rolled two-uniform offscreen host,
container/DPR measurement, and recreation-on-size are removed; Playback
controls compose `clock.reset()` + `invalidate()` (M16); randomart-core
validates generated source against the exact production wrapper imported from
`@repo/glaze` (ST-D5); documentation presents `iTimeDelta` as the
Presentation delta, not simulation time and not an instantaneous performance
measure.

**Key files.** `core/shadertoy/wrap.ts` (with `adapter.ts` and
`core/shadertoy/types.ts` deleted),
`packages/randomart-ui/src/renderer/renderOffscreen.ts`,
`packages/randomart-ui/src/renderer/renderGate.ts`,
`packages/randomart-ui/src/commands/exportPng.ts`,
`packages/randomart-ui/src/components/controls/PlaybackControls.tsx`,
`packages/randomart-core/src/glslang.test.ts`.

**Breaking changes.** The adapter public API disappears; randomart's
renderer and export paths are reworked.

**Consumers migrated.** randomart-ui and randomart-core fully, in this wave.

**Evidence.** E3: the exact production wrapper output compiles (four
built-ins, alias globals in `main()`, undeclared unsupported name fails,
user-declared unsupported name compiles as GLSL), randomart golden sources,
every touched randomart effect shader. E4 automated: programmatic
PNG-export pixel-equals the live render at equal size with active effects
(M17). E4 visual: paused Reset redraws the zeroed state (M16). E1:
construction rejection of unsupported sampler reads and frame-preflight
rejection of missing non-sampler values for user-declared unsupported uniforms
(via the #25 block; phase amendment recorded in #34). E2: absence
(`createShadertoyAdapter`, `ShadertoyAdapter`,
`ShadertoyEffect`, `resetFrameRate`). Recorded in the W6 section of
`validation.md`.

### W7 — Scenario workbench and remaining consumers (#26)

**Owns.** The register entries assigned to W7 in section 4: every scenario
workbench outcome, the Equalizer fix, and Automa's erase parity.

**Deliverables.** SpeedLab's slider displays and applies hertz — "Tick rate
(Hz)", domain 1–30, step 1, default 8, `round(1 / tickIntervalSeconds)`
displayed and `setTickInterval(1 / rate)` applied, locked by a round-trip
test; Conway derives grid dimensions from `textureSize(uState, 0)` and drops
`uGridSize` (`GRID_SIZE` lives only where the state resource is declared) and
gains the `uBrushErase` store toggle, replicated in Automa; post-process
keeps fixed 512² resources with `filter: 'linear'`, uses `uTargetResolution`
in both offscreen passes, corrects the vignette against the canvas aspect,
rewrites the panel text to describe the real pipeline, and drops the no-op
Step button; the scenario root gains a Suspense boundary with a localized
fallback; the Shadertoy scenario gains an effects toggle that rebuilds the
pipeline with a minimal hand-written chain (canvas-matched `main` resource,
source pass, one `u_source` effect pass, screen pass), demonstrating the
consumer-owned pattern, canvas-matched sizing, and Engine recreation with
ownership-based continuity; reset controls name their scope — Reseed
(Conway, Automa), Reset time (Shadertoy and SpeedLab, `clock.reset()` +
`invalidate()`), none (post-process), Reset view (Fractal); the seed comment
describes the 128² torus honestly and the brush comment says "scene
coordinates"; scenario copy is normalized to English and the package README
lists all five scenarios as wrapper-based; the Equalizer shader applies the
canonical scene-to-UV conversion; scenarios gain registry tests, one smoke
test per scenario, and control round-trips at the mock seam.

**Key files.** `scenarios/**` (all five scenarios, `registry.ts`,
`Scenario.tsx`), `packages/automa/src/shaders` and stores,
`packages/art-canvas/src/experiments/equalizer/fragment.glsl`.

**Breaking changes.** Scenario behavior and copy only; no public API.

**Consumers migrated.** automa and art-canvas, in this wave.

**Evidence.** E1: the #26 block (registry, smoke, control round-trips,
dimension invariants, unit-tested vignette formula). E3: Conway
(brush/erase/step/display), post-process, Equalizer, and scenario wrapper
shaders. E4 visual captures, judged and recorded: Equalizer portrait
placement (M15), post-process circular vignette on a non-square canvas with
honest text (SCN-3/SCN-4), Shadertoy chain at canvas size after resizes
(SCN-10), Fractal Reset view. E4 automated: localized lazy-loading fallback,
no blank root.

### W8 — Final integration validation and closure

**Owns.** The #24 final integration gate and plan closure.

**Deliverables.** Full E4 checklist re-run on real hardware GPU (pixels,
events, context loss, lazy loading, real RAF cadence); the manual checklist
(multi-monitor DPR transitions, physical touch feel); randomart live-vs-export
equality on hardware; final human review of the English copy and the
five-scenario README; the bounded-claims register reviewed and finalized in
`validation.md`; the absence test asserts the complete removal list of
section 5; `publicExports.test.ts` asserts the final public surface; a
closure note records that every register entry, evidence-matrix check, and
gate is satisfied.

**Evidence.** E4 hardware; E2 completeness; all `validation.md` sections
filled and dated.

## 4. Audit disposition

Every deduplicated register entry resolves in exactly one primary wave
(aliases in parentheses); where a decided contract splits a family into
facets — the reset family (F6/ST-D1/SCN-6), the resolution family
(M4/ST-D3/SCN-4), and the delta family (T3/ST-R2) — each facet's wave is
named in the Resolution column. The audit's section 8 validation gaps are
owned by the #24 evidence matrix, whose checks this section's per-wave
Evidence lines assign.

| Entry                              | Wave | Resolution                                                                                                                                                                    |
| ---------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1 (F1 = R1 = T1; triggers P1, F2) | W1   | Contained faults, `onError` phases, explicit recovery                                                                                                                         |
| F11                                | W1   | Boundary pinned: no `stop()`, context-loss contained and reported with owner-orchestrated replacement (detection completed in W3); the stop facet is out of scope (section 6) |
| M1 (F2)                            | W5   | Construction validation + whole-frame preflight; fault routing via W1                                                                                                         |
| M2 (F3 = S9)                       | W3   | Engine-owned DPR monitoring                                                                                                                                                   |
| M3 (F4 = S3)                       | W3   | Client-coordinate history, joint reprojection, invalidation                                                                                                                   |
| M4 (F5)                            | W5   | `uTargetResolution` + canvas-matched resources; scenario facet as SCN-4                                                                                                       |
| M5 (F7 = R6 = S4)                  | W2   | Auxiliary View control removed at both boundaries                                                                                                                             |
| M6 (F8 = S2)                       | W3   | One-active-pointer contract                                                                                                                                                   |
| M7 (S1)                            | W3   | Terminal events without button gating, capture, `touch-action`                                                                                                                |
| M8 (R2)                            | W1   | Atomic setup, exhaustive rollback                                                                                                                                             |
| M9 (R3)                            | W2   | Committed `frameUniforms` identity change invalidates                                                                                                                         |
| M10 (R4)                           | W2   | One canvas per provider, identity-aware publication                                                                                                                           |
| M11 (R5 = S10)                     | W2   | Per-slot parked defaults                                                                                                                                                      |
| M12 (P1)                           | W5   | RG32F targets rejected at construction                                                                                                                                        |
| M13 (P2)                           | W5   | Reserved namespaces, validation, exact sampler binding                                                                                                                        |
| M14 (S5)                           | W3   | `View` numeric validation                                                                                                                                                     |
| M15 (S6)                           | W7   | Canonical scene-to-UV conversion in the Equalizer (contract in W3)                                                                                                            |
| M16 (ST-D2)                        | W6   | `clock.reset()` + `invalidate()` composition                                                                                                                                  |
| M17 (ST-D4)                        | W6   | Shared chain builder; export reproduces live image                                                                                                                            |
| M18 (SCN-1)                        | W7   | Hz slider with round-trip test                                                                                                                                                |
| F6                                 | W2   | `resetPipeline()` contract                                                                                                                                                    |
| ST-D1                              | W6   | Reset composition simplified with the adapter's removal                                                                                                                       |
| SCN-6                              | W7   | Named reset controls per scenario                                                                                                                                             |
| F9 = S7                            | W3   | Capture release and active-state clearing at end of life                                                                                                                      |
| F9 = S8                            | W3   | Binding-time validation, sign-based wheel                                                                                                                                     |
| F10                                | W1   | Subscription lifecycle, independent registrations, snapshots                                                                                                                  |
| P3                                 | W5   | Upload dimension and payload validation                                                                                                                                       |
| P4                                 | W5   | Single `ResourceDescription` declaration                                                                                                                                      |
| P5                                 | W1   | Uniform post-disposal no-ops                                                                                                                                                  |
| P6                                 | W5   | Unsupported active shapes fail construction                                                                                                                                   |
| P7                                 | W5   | RGBA8 gains nearest/linear filtering without mipmaps; RG32F stays nearest-only; scenario migration as SCN-4                                                                   |
| P9                                 | W5   | Direct `render(ticksDue)` validation                                                                                                                                          |
| T5 + P8 (listener family)          | W1   | Listener isolation, stable rounds, `AggregateError`                                                                                                                           |
| T2                                 | W4   | Manual-step priority, backlog never consumes manual work                                                                                                                      |
| T3                                 | W4   | Intentional unclamped delta, documented                                                                                                                                       |
| T4                                 | W4   | Overflow preserves the sub-tick remainder                                                                                                                                     |
| T6                                 | W4   | Scheduler-owned advancement, timestamp validation                                                                                                                             |
| R7                                 | W4   | Fps windows, one-shot and idle behavior                                                                                                                                       |
| R8                                 | W4   | `updateIntervalMs` validation                                                                                                                                                 |
| ST-D2                              | W6   | Explicit-invalidate reset composition                                                                                                                                         |
| ST-D3                              | W6   | Canvas-matched source and effects                                                                                                                                             |
| ST-D4                              | W6   | Effects-faithful PNG export                                                                                                                                                   |
| ST-D5                              | W6   | Validation against the production wrapper import                                                                                                                              |
| ST-R1                              | W2   | Ownership-based recreation continuity                                                                                                                                         |
| ST-R2                              | W6   | `iTimeDelta` documented as the Presentation delta (delta/Fps contracts in W4)                                                                                                 |
| ST-R3                              | W6   | Split removed; #25 construction is the single validator (W5)                                                                                                                  |
| ST-R4                              | W6   | Hand-rolled offscreen host removed; production machinery reused                                                                                                               |
| ST-R5                              | W6   | Consumer measurement removed; DPR Engine-owned (W3)                                                                                                                           |
| SCN-2                              | W7   | `textureSize` derivation, `uGridSize` removed                                                                                                                                 |
| SCN-3                              | W7   | Honest panel text, no-op Step removed                                                                                                                                         |
| SCN-4                              | W7   | Linear filtering, `uTargetResolution`, aspect-corrected vignette                                                                                                              |
| SCN-5                              | W7   | `uBrushErase` toggle (Conway and Automa)                                                                                                                                      |
| SCN-7                              | W7   | Toroidal seed comment corrected                                                                                                                                               |
| SCN-8                              | W7   | "Scene coordinates" comment corrected                                                                                                                                         |
| SCN-9                              | W7   | Suspense boundary                                                                                                                                                             |
| SCN-10                             | W7   | Effects toggle, canvas-matched sizing, recreation coverage                                                                                                                    |

Documented intentional behaviors (section 5 of the audit, no defect): scene
coordinates as the only convention (W3), render-on-demand and backlog
discard (W4), pipeline execution simplifications (unchanged), `style`
replacement (W2), no shared-type subpath exports (W2), the minimal wrapper
subset (W6), `iTimeDelta` as a presentation metric (W6).

## 5. Removal ledger

No temporary compatibility layer exists at any point in this plan. Every
removal is direct, in its wave, and pinned by the absence test from that wave
onward:

- **W2:** `Engine.reset()` → `resetPipeline()`; `EngineStore.clear()` →
  `unpublish(expectedEngine)`; `CameraControls.view`; the `bindViewControls`
  view parameter.
- **W4:** the `Fps` `smoothing` prop and its EMA.
- **W5:** the built-in override mode; the duplicate `ResourceDescription`
  declaration.
- **W6:** `createShadertoyAdapter`, `ShadertoyAdapter`,
  `ShadertoyAdapterOptions`, `ShadertoyEffect`; `resetFrameRate` (with its
  owner); randomart's hand-rolled offscreen host; container/DPR measurement
  and recreation-on-size.
- **W7:** SpeedLab's millisecond slider semantics; Conway's `uGridSize`; the
  post-process `SIZE` constant and Step button.

## 6. Out of scope and bounded claims

Ruled out by decision, not deferred:

- Public Engine `stop()` and automatic same-Engine context restoration (#23;
  Clock-driven suspension and owner-orchestrated replacement are the paths).
- Free lower-resolution Shadertoy targets (#22).
- `iFrameRate` / `iDate` aliases (#22, dropped with no consumer).
- Mipmapping (#25).
- General per-pass or per-frame `getError` polling (#25).
- Pinch, multi-touch, and multi-finger drawing (#27).
- A `uPointerUv` built-in or shared GLSL helper module (#27).
- Keyed or multi-owner EngineStore (#21).
- Shared-type subpath exports (#21, intentional and documented).
- Hidden-grid pass skipping, `uTickFlash` burst-size encoding, Mandelbrot
  duplication as an import, Conway's paused start, scenario `style` removal
  (all #26, deliberate).
- Full Shadertoy compatibility beyond the wrapper (#18, #22).
- A general Glaze rewrite or feature expansion unrelated to a finding (#18).
- External consumers and permanent backward-compatibility guarantees (#18).

Bounded claims (#24, recorded with reasons in `validation.md`): driver
behavior for zero/fractional `texImage2D` dimensions; physical multi-touch
and stylus feel; real multi-monitor DPR transitions; real hidden-tab RAF
throttling timing; hardware-specific performance and precision.

## 7. Handoff

Execution proceeds as nine `wayfinder:task` tickets (W0–W8) under the map
[#18](https://github.com/joska-p/pg_lab/issues/18), wired with the blocking
edges of section 2. Each ticket references its section here; per-wave
evidence accumulates in `packages/glaze/docs/validation.md`. If executing a
wave requires amending a contract, a new decision record is published first
and this roadmap is updated in the same change — never silently.
