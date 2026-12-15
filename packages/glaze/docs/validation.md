# Glaze remediation validation report

The living evidence record for the Glaze remediation
([roadmap](remediation/roadmap.md)). Every wave closes at its wave gate:
E1 suites for its contracts, green E2 (typecheck, boundaries, exports,
absence), green workspace `vp test`, its section here filled, E3 for every
touched shader, and same-wave E4 for browser-only behavior.

Policy: [#24 validation strategy](https://github.com/joska-p/pg_lab/issues/24#issuecomment-7660908661).

## Evidence levels

| Level | Name                  | Proves                                                        | Never proves                         |
| ----- | --------------------- | ------------------------------------------------------------- | ------------------------------------ |
| E1    | Contract test         | Control flow, error paths, accounting at the mock seam        | Pixels, drivers, real events, timing |
| E2    | Static check          | Migration and removal completeness (typecheck, absence)       | Runtime behavior                     |
| E3    | Real GLSL compilation | Exact production shader source compiles (`glslangValidator`)  | Runtime behavior                     |
| E4    | Browser evidence      | Pixels, drivers, real events, real timing (only tier allowed) | —                                    |

**Honesty rule.** Any claim about pixels, drivers, real timing, or physical
gestures requires E3 or E4. Mock-level evidence is never cited for those.

## Bounded claims register

Claims explicitly left unverified, with their reasons. Each entry is a
decision, reviewed and finalized in W8.

| #   | Claim                                                                       | Reason                                                                           |
| --- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | Driver behavior for zero/fractional `texImage2D` dimensions                 | #25 rejects them before mutation; GPU behavior stays out of scope per the audit. |
| 2   | Physical multi-touch/stylus feel (real cancellation, hardware capture loss) | Simulation is not proof of the finger.                                           |
| 3   | Real multi-monitor DPR transitions                                          | Browser zoom is emulatable; display changes are not.                             |
| 4   | Real hidden-tab RAF throttling timing                                       | The timestamp contract is proven in E1; real browser timing stays bounded.       |
| 5   | Hardware-specific performance and precision (aliasing, float precision)     | Outside the remediation strategy's scope.                                        |

**W8 review (2026-12-15).** Finalized unchanged as the five bounded claims fixed by #24. The W8
manual checks may supply the named observations for claims 2 and 3, but do not generalize them to
all hardware or gestures. W4's browser check proves display throttling, not hidden-tab timing, so
claim 4 remains bounded. No bounded claim is promoted without the required E4 evidence.

## E2 migration proofs

- **Absence suite:** `src/tests/absence.test.ts` scans `packages/*/src` and
  `apps/*/src` (`.ts`, `.tsx`, `.glsl`) and fails if a removed identifier
  reappears. Its `REMOVED_IDENTIFIERS` ledger grows as each wave's removals
  land, mirroring roadmap section 5. Current ledger: **W2** (`Engine.reset(`,
  `EngineStore.clear(`, the `CameraControls` view prop, and the former
  `bindViewControls` view parameter) and **W4** (the removed `Fps` prop
  declaration `smoothing?:`, its usages `smoothing=`/`smoothing:`, and its EMA
  helper `smoothFps`, scoped because the bare word appears legitimately in
  unrelated packages); and **W5** (`...this.frameUniforms?.(context)`, the legacy
  built-in spread override, and `export interface ResourceDescription`, the former
  duplicated declaration); and **W6** (`createShadertoyAdapter`, `ShadertoyAdapter`,
  `ShadertoyAdapterOptions`, `ShadertoyEffect`, and `resetFrameRate`); and **W7**
  (`uGridSize`, `const SIZE = 512`, `label="Tick interval ms"`, and
  `Math.round(1000 / tickRate)`). W8 completes the ledger with W6's removed `RenderKey`/`needsRender`
  gate and file-scoped randomart assertions for the hand-written GL host and container/DPR
  measurement, plus a file-scoped W7 assertion for Post-process Step. File scoping keeps legitimate
  identical identifiers in other consumers permitted. The scanner and its scoped behavior are
  covered by fixture tests.
- **Public exports:** `src/tests/publicExports.test.ts` asserts the exact final package export map,
  the complete recursive public-module inventory, and every named export (including types) through
  the TypeScript compiler's module symbol tables.
- **Boundaries:** `vpr lint:boundaries` remains the cross-package guard.
- **Copy items** (English scenario copy, README): human-reviewed and recorded
  in the owning wave's section, without a test.

## W0 — Evidence infrastructure

**Gate.** The infrastructure exists and CI is green.

**Delivered (2026-12-13).**

- Consolidated mock seam `src/tests/webgl2Mock.ts`: fault injection at GL
  calls (`mock.faults`) with a full GL call log (`mock.calls`), RAF control
  (`installAnimationFrames`, faults at `requestAnimationFrame` and
  `requestAnimationFrame.callback`), ResizeObserver control
  (`installCanvas`, faults at `ResizeObserver`, `ResizeObserver.observe` and
  `ResizeObserver.callback`, observed-target tracking, observer state
  introspection), and pointer event simulation (press/move/release/cancel with
  `button = -1`/leave/wheel, `lostpointercapture`, capture tracking). Former
  `animationFrames.ts` and `reactCanvas.ts` folded in and deleted; all
  consumers migrated in this wave. Seam covered by
  `src/tests/webgl2Mock.test.ts` (20 tests).
- Absence-test mechanism `src/tests/absence.test.ts` (scanner fixture tests +
  workspace scan, empty ledger until W2).
- CI workflow `.github/workflows/ci.yml`: `vp check` + `vp test` with
  glslang-tools installed. The E3 glslang guards now **fail in CI** when the
  validator is unavailable instead of skipping silently.
- Automated E4 harness `packages/glaze/e2e/` + `playwright.config.ts`:
  headless Chromium with software WebGL2 (SwiftShader), trusted pointer
  strokes driven through the browser input pipeline with native capture
  assertions (`pointerStroke`, `hasCanvasPointerCapture`), synthetic pointer
  events for sequences the mouse API cannot express (`pointercancel` with
  `button = -1`), DPR emulation via the Playwright context `deviceScaleFactor`,
  canvas geometry readback, viewport resizing through the real ResizeObserver
  path, `WEBGL_lose_context` loss/restore, rAF-aligned pixel readback, and
  compositor screenshots. Readback is only valid in a frame that rendered: a
  paused engine presents nothing, so resume the clock or invalidate first. A
  missing canvas or context throws instead of reading as a black frame. Run
  manually: `pnpm --filter @repo/glaze exec playwright test` (browsers via
  `playwright install chromium`). Captures land in `e2e/artifacts/`
  (git-ignored, regenerated by the run). E4 stays out of CI.

**E1/E2.** `vp check` green; `vp test` green workspace-wide (72 files,
404 tests) on 2026-12-13.

**E4 evidence (automated, 2026-12-13).** Headless Chromium 160.0.8195.19,
SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`), DPR 1
unless stated.

| Check                                                                                                                                                   | Result | Capture                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------ |
| Default scenario (conway) renders lit pixels after resume                                                                                               | Pass   | `e2e/artifacts/smoke-conway.png`           |
| DPR 2: drawing buffer follows CSS size × 2                                                                                                              | Pass   | —                                          |
| Viewport resize: drawing buffer follows the new CSS size                                                                                                | Pass   | —                                          |
| `WEBGL_lose_context` loss, `preventDefault`, restore back to a live context                                                                             | Pass   | —                                          |
| Trusted middle-button stroke: Engine captures on `pointerdown`, releases on `pointerup`; a synthetic `pointercancel` (`button = -1`) reaches the canvas | Pass   | `e2e/artifacts/pointer-capture-stroke.png` |

**CI status.** Green. [Run 49088965878](https://github.com/joska-p/pg_lab/actions/runs/49088965878)
succeeded in 1m 2s on 2026-12-13 for commit `7e55aac`: `vp check` and
`vp test` passed on a clean runner with glslang-tools installed, so E3 never
skipped. The Pages deploy of the same commit also succeeded.

**Gate met (2026-12-13).** The infrastructure exists and CI is green.

## W1 — Engine lifecycle and error contracts

**Gate.** E1 #23 matrix block; E2 typecheck/boundaries/exports; E4 real RAF
cadence and coalescence observed at least once.

**Delivered.** Contained, phase-annotated faults (`construction`, `setup`,
`resize`, `frame`, `context-loss`) as `GlazeFault` (core/errors) reported
through the latest `GlazeCanvas.onError`; throwing handlers propagate without
recursion and leave the Engine faulted; one report per fault episode with
listener failures aggregated into it; a failed frame does not advance
`frameIndex` (the scheduler swallows faults already contained by their owner)
and pointer history advances only after successful pipeline rendering; frames
are not transactions (consumed time/ticks and GPU writes are not rolled back);
atomic construction and setup with exhaustive, reverse-order rollback whose
cleanup failures are retained on the fault; idempotent disposal attempting
every cleanup step and aggregating failures; uniform post-disposal no-ops on
Engine and PipelineRuntime (including `render`, uploads, subscriptions);
isolated listeners via a shared registry on Clock, Uniforms, EngineStore,
View, Pointer, InputManager, and Engine frame listeners — stable rounds,
deferred additions, removal-before-turn, independent registrations for the
same function, `AggregateError` outside canvas-owned operations; frozen
`FrameInfo`/`FrameContext` snapshots (nested view/pointer included);
`webglcontextlost` interception with `context-loss` reporting and permanent
fault (detection completion remains W3); no public Engine `stop()`.

**E1.** The #23 matrix block is covered in `Clock.test.ts`,
`Uniforms.test.ts`, `EngineStore.test.ts`, `FrameScheduler.test.ts`,
`Engine.test.ts` (frame/resize/context-loss episodes, rollback with a failing
binding, disposal, snapshots), `PipelineRuntime.behavior.test.ts`
(post-disposal no-ops), and `GlazeCanvas.test.tsx` (latest-handler routing).
Workspace `vp test` green and `vp check` (typecheck, lint, boundaries,
exports) green on 2026-12-13. Post-disposal `PipelineRuntime.render` changed
from throwing to no-op per #23 (P5), pinned by its behavior suite.

**E4 checklist.**

- [x] Real RAF cadence and coalescence observed. Date: 2026-12-13 GPU:
      SwiftShader (headless Chromium, software WebGL2) Captures: —
      `e2e/rafCadence.e2e.ts` samples the real presentation clock for ~700 ms:
      monotonic timestamps at bounded (~60 Hz) intervals, and three
      same-task rAF requests coalescing into one frame's callbacks. The first
      interval may absorb headless startup work (bounded at 250 ms); later
      intervals are bounded at 100 ms.

## W2 — React ownership, identity, and publication

**Gate.** E1 #21 matrix block; E2 exports plus absence (`Engine.reset(`,
`EngineStore.clear(`).

**Delivered (2026-12-13).** One-canvas ownership per provider, rejected as a
React configuration error without overwriting or faulting the first Engine;
per-slot lazy defaults that retain parked state across supplied/disabled/default
transitions; identity-only Engine recreation with transient `null`, fresh GPU
and presentation history, and retained external controller state; strict
`publish` and identity-aware `unpublish(expectedEngine)`; publication only
after observer/start setup with exhaustive rollback; context-loss containment,
idempotent cleanup, and consumer-remount recovery; committed `frameUniforms`
identity invalidation for paused/null clocks, including removal; provider-only
`CameraControls` and own-View `Engine.bindViewControls(options?)`; scoped
`resetPipeline()`; active-drag capture release and retained-Pointer stroke
termination; documented style replacement and the intentional absence of
shared-type subpath exports. Art-canvas uniform overrides now keep controller
identity and update values in effects; Automa and Conway use `resetPipeline()`.

**E1.** The #21 matrix block is covered in `EngineStore.test.ts` (strict
identity transitions and notification), `hooks.test.tsx` (independent lazy
defaults and parked-state resumption), `GlazeCanvas.test.tsx` (cardinality,
setup rollback, publication order/transitions, recreation continuity,
StrictMode replay, paused/null-clock callback invalidation and removal,
context-loss/remount, active-stroke cleanup, and presentation-only prop
changes), `Engine.test.ts` (pipeline-only reset, own-View binding, disposal,
and active-pan capture), and `CameraControls.test.tsx` (provider-only View and
disabled-View behavior). No shaders changed, so no new E3 claim is made.

**E2 (2026-12-13).** `vp check --fix` green (631 files); workspace `vp test`
green (72 files, 438 tests); `vpr lint:boundaries` green (676 modules, 1813
dependencies). The absence ledger now pins the four W2 removals and passes;
`publicExports.test.ts` passes with no shared-type subpath added. Workspace
typechecking covers Automa, Fracture, and randomart-ui; art-canvas override
call sites and both `resetPipeline()` consumers are migrated.

**E4 checklist.** None assigned beyond the workspace-wide E1/E2 evidence. The
real-browser context-loss episode remains assigned to W3 per the roadmap.

## W3 — Input, geometry, and DPR

**Gate.** E1 #27 matrix block; E4 events block and the context-loss episode.

**Delivered (2026-12-13).** One-active-pointer contract shared by pan and drawing: the first
primary contact opens the stroke, only its pointer ID moves or releases it, and the other
behavior stays idle while a stroke is active. Every terminal event (`pointerup`,
`pointercancel`, `pointerleave`, `lostpointercapture`) ends the stroke with no gate on the
button value; drawing acquires pointer capture and observes capture loss; unbind and
`dispose()` release capture and clear only canvas-created state (pressed flag, active ID),
retaining the externally owned `Pointer`'s position, history, and presence. The full pointer
history lives in client coordinates on the controller; the Engine converts current and previous
positions to scene coordinates at frame time with the current canvas rectangle, so any geometry
change (resize, scroll, layout movement) reprojects both together and invalidates. Presence is
explicit on the controller and exposed as the reserved built-in `uPointerPresent` (`0`/`1`,
supplied only with a bound `Pointer`); `uPointerPosition` stays `(0, 0)` while absent. The
Engine owns DPR monitoring (drawing buffer re-evaluated when rounded physical dimensions
change), event-driven geometry observation (capture-phase scroll, window resize, and DPR media
changes, coalesced to one geometry re-read per frame; a following frame always converts with the
then-current rectangle), and context-loss detection, completing W1's path; React keeps only the
CSS `ResizeObserver` bridge to `engine.resize()`. `View` validates all numerics with
argument errors; `zoomFactor` (finite, > 1) and `panButton` (nonnegative integer, never `0`
with a bound Pointer) validate at binding; the wheel keeps one sign-based step per nonzero
event, non-passive with `preventDefault()`, documented as the intended feel. Scene coordinates
remain the only core convention, with the canonical scene-to-UV GLSL formula documented in
`core/view/coordinates.ts` and the README (no `uPointerUv`). The default canvas style gains
`touch-action: none`, replaceable through the documented style-replacement contract; the five
Glaze scenarios dropped their identical explicit styles and rely on that default. Consumers: the
Equalizer pointer readout now labels client pixels (`pointer.position` semantics changed from
scene to client); Automa/Conway shaders keep consuming the scene-coordinate built-ins unchanged.

**E1.** The #27 matrix block is covered in `Engine.test.ts` (active-ID scoping, terminals
without button gating including `pointercancel` at `button = -1`, drawing capture and its
release, pan/drawing sharing one active pointer, presence transitions with `uPointerPresent`,
joint client-history reprojection on resize/scroll with invalidation, scroll layout-movement
invalidation, DPR-change buffer re-evaluation, binding validation), `Pointer.test.ts`
(presence and client history), `View.test.ts` (numeric validation), `GlazeCanvas.test.tsx`
(touch-action default and style replacement), and `CameraControls.test.tsx` (provider pan/zoom
with primary contacts). Workspace `vp check` green (822 files) and `vp test` green (72 files,
469 tests) on 2026-12-13. No shaders changed, so no new E3 claim is made.

**E2 (2026-12-13).** W3 removes no public identifier (the `Pointer.position` change is a
semantics change, not a removal), so the absence ledger gains no entry; `publicExports.test.ts`
passes unchanged. Typechecking covers art-canvas, automa, fracture, and randomart-ui.

**E4 checklist (automated, `e2e/inputContracts.e2e.ts`).**

- [x] Pointer sequences with `pointercancel` (`button = -1`) and capture loss: a trusted
      left-button stroke captures natively and releases on `pointerup`; synthetic
      `pointercancel` (`button = -1`) and `lostpointercapture` reach the canvas without wedging
      the next trusted stroke; computed `touch-action` is `none`; a CDP touch stroke
      (`touchStart`/`touchMove`/`touchEnd`, `pointerType: touch`) holds capture through the move
      without `pointercancel` and releases on end. Stroke-end semantics on terminals are proven
      at E1 (the browser cannot synthesize a real cancellation). Date: 2026-12-13 GPU:
      SwiftShader (headless Chromium, software WebGL2) Captures:
      `e2e/artifacts/input-contracts-stroke.png`
- [x] Sign-based wheel with `preventDefault`: a nonzero synthetic wheel is prevented, a zero
      delta is not. Hover presence under the cursor is proven at E1 only (no scenario surface
      renders hover state). Date: 2026-12-13 GPU: SwiftShader Captures: —
- [x] Resize/scroll alignment and DPR emulation: at DPR 2 the buffer follows CSS size × 2
      across a viewport resize; after a real page scroll moves the canvas, rendering continues
      with unchanged buffer dimensions. Date: 2026-12-13 GPU: SwiftShader Captures: —
- [x] Context loss via `WEBGL_lose_context`: contained and reported through the scenario
      `onError` surface ("WebGL context lost."), the restored context renders nothing on the
      same mount (old Engine never reused), and a fresh mount renders again. Date: 2026-12-13
      GPU: SwiftShader Captures: `e2e/artifacts/input-contracts-context-recovery.png`

## W4 — Time and presentation

**Gate.** E1 #19 matrix block; E2 absence (`smoothing`); E4 real throttling
timing observed at least once (bounded claim 4 stands for hidden-tab timing).

**Delivered (2026-12-13).** Tick delivery and accounting in `Clock.advance`: queued manual
steps have priority within the eight-tick cap and any remainder stays queued (including while
running); scheduled ticks fill only the remaining capacity, excess whole scheduled ticks are
discarded, and the fractional sub-tick remainder is preserved (`accumulator mod tickInterval`
instead of zeroing); `tickCount` counts ticks actually delivered (manual included, discarded
scheduled excluded) and is not derived from elapsed time. Time-source ownership: `FrameScheduler`
remains the only supported caller of `Clock.advance` (documented on the method), on the finite
monotonic RAF/`performance.now()` time base. A non-finite timestamp throws from `Clock.advance`
before any mutation (manual queue included) and, at the scheduling boundary, becomes a
`frame`-phase `GlazeFault`: the scheduler routes it through a new optional `onFault` option,
which Engine wires into its existing fault episode (`enterFault('frame', …)`), so it is reported
once through `GlazeCanvas.onError` (or propagates out of the RAF callback without a handler) and
recovers only via explicit `invalidate()`/`start()`. Backwards timestamps are ignored without
mutation at both seams (Clock state and manual queue untouched; the scheduler renders nothing and
keeps its render-delta origin). Consumed time and delivered ticks are not rolled back when a
frame fails (the failed frame's ticks already count in `tickCount`). Presentation deltas stay
real, unscaled, and unclamped — `deltaSeconds`, `uFrameDelta`, and `iTimeDelta` — with the first
rendered frame at zero, documented as the intentional contract on `FrameInfo` and the frame
environment. `Fps` now measures `frames * 1000 / elapsed` over non-overlapping 500 ms windows of
rendered frames (first frame included), shows `- fps` before any frame and `0 fps` from the first
frame until a window completes, drops to `0 fps` after `max(1000, 4 * updateIntervalMs)` ms
without a frame with per-frame re-arm and a fresh window on recovery, and resets completely on
Engine identity change. `updateIntervalMs` throttles only React display updates (the first frame
and the first completed window display immediately, never compared against absolute RAF time
zero) and must be finite and strictly positive or the component throws a React configuration
error before subscribing. The `smoothing` prop and its EMA are removed directly; no in-repo
consumer passed either prop, so only the Fps test harness migrated.

**E1.** The #19 matrix block is covered in `Clock.test.ts` (manual priority and remainder while
running, overflow fraction preservation, delivered `tickCount`, backwards no-mutation, non-finite
rejection running and paused), `FrameScheduler.test.ts` (non-finite timestamp as a `frame`
`GlazeFault` before mutation with polling halted, backwards timestamp ignored with the delta
origin unmoved, no rollback of consumed time/ticks on frame failure), `Engine.test.ts` (non-finite
timestamp reported once as a `frame` fault through `onError`, recovery via `invalidate()`), and
`Fps.test.tsx` (dash → `0 fps` → windowed rates, display throttling independent of the measurement
window, idle zero with re-arm and fresh-window recovery, Engine-change reset, invalid-interval
configuration errors). No shaders changed, so no new E3 claim is made.

**E2 (2026-12-13).** The absence ledger gains the W4 identifiers `smoothing?:` (the removed prop
declaration), `smoothing=`/`smoothing:` (its usages), and `smoothFps` (the removed EMA helper),
deliberately scoped instead of the bare word `smoothing`, which appears legitimately in unrelated
packages (mol-demo pattern tests).
Workspace `vp check --fix` green (633 files) and `vp test` green (72 files, 480 tests) on
2026-12-13.

**Gate met (2026-12-13).** E1 #19 matrix block, E2 absence, full workspace green, and the
display-throttling E4 check above.

**E4 checklist (automated, `e2e/fpsThrottling.e2e.ts`).**

- [x] Display-throttling timing observed at least once: the default scenario clock is resumed in
      a real browser and the rendered `Fps` readout is sampled — it reaches a positive windowed
      rate and displayed changes stay throttled (default 250 ms interval, 100 ms polling, 200 ms
      tolerance). This proves the display throttle in a real browser, not RAF throttling itself:
      real hidden-tab timing remains bounded claim 4. Date: 2026-12-13 GPU:
      SwiftShader (headless Chromium, software WebGL2) Captures:
      `e2e/artifacts/fps-throttling.png`

## W5 — Pipeline validation, uniforms, and canvas-matched resources

**Gate.** E1 #25 matrix block; E2 absence (override mode, duplicate
`ResourceDescription`); E3 touched shaders; E4 pixels/GPU block.

**Delivered (2026-12-13).** `uTargetResolution` is supplied per pass beside canvas-only
`uResolution`; all built-ins and pass sampler names are reserved against the store and
`frameUniforms`, with the former callback override mode removed directly. Construction validates
resource dimensions, IDs, formats, wrap/filtering, targets, shader compile/link, active uniform
shapes, exact sampler/read correspondence, and initial store names/values. Active arrays
(including size one), matrices, unsigned values, unsupported samplers, and RG32F pass targets are
rejected with pass/name diagnostics. A whole-frame preflight validates dynamic collisions,
missing values, arity, and finiteness before any draw. RGBA8 supports nearest/linear filtering
(nearest remains the default); RG32F stays nearest-only and upload-only. `uploadResource`
validates positive integer dimensions and exact RG payload length before mutation; direct
`render(ticksDue)` rejects negative, fractional, and non-finite counts; VAO, default framebuffer,
and blend cleanup runs on success and failure. The duplicate `ResourceDescription` interface is
consolidated into one fixed/canvas-matched union. Canvas-matched RGBA8 resources follow the
drawing buffer on `Engine.resize()`, re-arm initialization passes, and invalidate without
preserving contents. Fracture already uploads its computed RG32F orbit with positive dimensions
and an exact `width * height * 2` payload, so its consumer migration requires no source change;
workspace typechecking covers it.

**E1.** The #25 matrix block is covered in `PipelineRuntime.behavior.test.ts` (all construction
rejections, store reservations and initial values, dynamic preflight without partial draws,
per-pass resolution, direct tick counts, guaranteed cleanup, filtering, uploads, and
canvas-matched reallocation), `Engine.test.ts` (callback override faults and canvas-matched
`Engine.resize()`), and `PipelineRuntime.test.ts` (existing blend/cadence behavior under the new
validation). The mock seam now exposes array, matrix, unsigned, boolean-vector, and unsupported
sampler declarations. No production shader changed; the E4 shaders below are compiled and linked
by the real WebGL2 driver, so no additional E3 claim is made.

**E2 (2026-12-13).** The absence ledger gains `...this.frameUniforms?.(context)` (the legacy
spread override) and `export interface ResourceDescription` (the duplicated declaration shape).
The public README and `GlazeCanvas.frameUniforms` contract document the new reservation and
canvas-matched behavior. `vp check --fix` is green (634 files); workspace `vp test` is green
(72 files, 512 tests); `vpr lint:boundaries` is green (679 modules, 1820 dependencies);
typechecking covers all consumers including fracture.

**Review fixes (2026-12-14).** Adapter-provided `i*` values pass through `frameUniforms` as
providers (not overrides) while remaining reserved against the store; Engine/Pipeline `u*`
overrides still fail preflight. Render cleanup now attempts VAO, framebuffer, and blend
restoration even when the initial VAO bind fails, and aggregates render/cleanup failures. The
per-pass viewport E4 check reads the far offscreen texel, so an undersized viewport cannot pass.
Fixed-only pipelines skip canvas-matched buffer validation on resize.

**E4 checklist (automated, `e2e/pipelineContracts.e2e.ts`).**

- [x] Evolving ping-pong pixels by readback (64 then 128 red); straight-alpha blend output
      (128/0/128). Date: 2026-12-13 GPU: SwiftShader (headless Chromium, software WebGL2)
      Captures: programmatic readback, no screenshot. Final run: 2026-12-14.
- [x] Real framebuffer completeness during construction; per-pass viewport with
      `uTargetResolution` (offscreen 2×1 and canvas 4×2 readback); honored repeat/clamp wrap and
      nearest/linear filtering (nearest 0, linear 128, repeat 255); RG32F reads (64/128).
      Date: 2026-12-14 GPU: SwiftShader Captures: programmatic readback, no screenshot. The
      viewport assertion reads the far texel of the 2×1 offscreen target.
- [x] Disposal without residual GL errors; real compile and link logs in construction errors.
      Four browser tests passed on 2026-12-14. GPU: SwiftShader Captures: —

**Gate met (2026-12-14).** E1 #25 matrix block, E2 absence/typecheck, full workspace green, and
the four E4 pixels/GPU checks above.

## W6 — Shadertoy wrapper surface and randomart

**Gate.** E1 construction/preflight rejections; E2 absence (adapter family,
`resetFrameRate`); E3 wrapper output and randomart sources; E4 export equality
and paused Reset.

**Delivered (2026-12-14).** The adapter family is deleted without alias; `wrapShadertoyFragment`
is the only Shadertoy surface and emits the reserved `uResolution`, `uTime`, `uFrameDelta`, and
`uFrame` built-ins plus their four GLSL global aliases, assigned first in `main()`. `iFrameRate` and
`iDate` are gone, and the wrapper/README document the minimal Image-source scope, unsupported-name
behavior, and Presentation-delta semantics. The pipeline no longer reserves an adapter-era `i*`
namespace; ordinary pipeline rules reject unsupported sampler reads at construction and missing
non-sampler values at whole-frame preflight before any draw. This phase amendment is recorded in
[#34](https://github.com/joska-p/pg_lab/issues/34#issuecomment-7693163882): construction cannot
reject values that a dynamic `frameUniforms` callback may supply later. The Shadertoy scenario uses
one inline wrapped pass and Reset time composes only `clock.reset()` + `invalidate()`.
Randomart's `buildEffectChain` is shared by its live canvas and PNG export, with a canvas-matched
`main` resource and no consumer width/height/DPR measurement. The hand-rolled offscreen host and
obsolete render gate are deleted; export executes the same description through `PipelineRuntime`
with export-time `uTime`, zero `uFrameDelta`, and zero `uFrame`. PlaybackControls explicitly
invalidates after resetting a paused clock. randomart-core compiles generated sources against the
imported production wrapper.

**E1/E2 (2026-12-14).** `PipelineRuntime.behavior.test.ts` retains construction rejection of an
active unsupported sampler without `reads`, frame-preflight rejection of an active non-sampler
without a value before any draw, and acceptance of inactive declarations; `effectChain.test.ts`
pins direct source rendering and ordered active effects through a canvas-matched resource. The W6
absence identifiers and public export assertions pass. `vp check --fix` is green (633 files);
workspace `vp test` is green (71 files, 507 tests); `vpr lint:boundaries` is green (679 modules,
1822 dependencies).

**E3 (2026-12-14).** `wrap.test.ts` compiles the exact production wrapper output with all four
aliases, proves an undeclared unsupported name fails, and proves a declared unsupported name is
valid GLSL for pipeline validation. `randomart-core/src/glslang.test.ts` compiles default, registry,
and randomly drawn golden sources through the imported production wrapper (3 tests);
`randomart-ui/src/postProcessing/effects.test.ts` compiles every touched effect shader. All run
with real `glslangValidator` in the green workspace suite.

**E4 checklist.**

- [x] Automated: PNG export pixel-equals live render at equal 2048×2048 size with grain active
      (M17). `packages/randomart-ui/e2e/rendering.e2e.ts` captures the live WebGL buffer before
      export, decodes the downloaded PNG, flips the WebGL row origin, and requires zero mismatched
      pixels across all 4,194,304 pixels. Date: 2026-12-14 GPU: SwiftShader (headless Chromium)
      Captures: programmatic readback, no screenshot.
- [x] Visual: paused Reset redraws the zeroed state (M16). The browser drives Play → Pause →
      Reset and requires the composited reset capture to equal the initial zero-time capture while
      differing from the animated capture; the final capture was visually inspected. Date:
      2026-12-14 GPU: SwiftShader (headless Chromium) Captures:
      `packages/randomart-ui/e2e/artifacts/randomart-paused-reset.png`. Both E4 tests pass.

**Gate met (2026-12-14).** E1 construction/preflight rules, E2 absence/typecheck/boundaries, E3
production shader compilation, the full workspace suite, and both E4 checks above are green.

## W7 — Scenario workbench and remaining consumers

**Gate.** E1 #26 block; E3 scenario shaders; E4 visual captures judged and
recorded; E4 lazy-loading fallback.

**Delivered (2026-12-15).** SpeedLab displays and applies hertz (1–30, step 1, default 8) and gains
Reset time with explicit invalidation. Conway derives brush, step, and grid dimensions from
`textureSize(uState, 0)`, drops `uGridSize`, and gains `uBrushErase`; Automa replicates the erase
store toggle. Both expose Reseed. Post-process keeps fixed 512² linear-filtered resources, uses
`uTargetResolution` in every pass, aspect-corrects the vignette against the canvas, documents the
real all-frame pipeline and upscaling consequence, and removes Step and Reset. The scenario root
has a localized Suspense fallback. Shadertoy gains a stable-identity direct/effects pipeline pair:
the effects chain uses one canvas-matched `main` resource and an inverting `u_source` screen pass,
so toggling recreates the Engine while retaining the Clock. Reset view, Reset time, English scenario
copy, honest Conway seed/brush comments, and the five-scenario README are in place. Equalizer uses
the canonical scene-to-UV formula for both its pointer column and line.

**E1.** `registry.test.ts` covers unknown-id fallback and option projection; `Scenario.test.tsx`
covers the localized fallback and selector handoff; `scenarioSmoke.test.tsx` mounts all five
scenarios, asserts program construction, error-overlay behavior, and program disposal. Conway's
suites cover erase/radius store writes and Reseed without stepping. SpeedLab covers the hertz
round-trip and paused Reset time invalidation. Shadertoy covers Engine recreation with controller
continuity and Reset time; Fractal covers Reset view. Post-process covers fixed 512²/linear resource
invariants, absent stateful controls, honest copy, and equal physical offsets having equal vignette
distance on a non-square canvas, plus the Vignette intensity slider-to-store round-trip.
Shadertoy's description test pins the canvas-matched `main` and `u_source` chain.

**E2 (2026-12-15).** The W7 absence identifiers pass. `vp check --fix` is green (657 files). The
final `pnpm ready` is green: 86 test files / 540 tests, the playground build, `vpr lint:boundaries`
(703 modules, 1886 dependencies), and `vpr lint:types`. English copy and the five-scenario README
were source-reviewed; final human copy review remains the explicit W8 integration check.

**E3 (2026-12-15).** Real `glslangValidator` compiles all five Conway production shaders
(`conway/shaders.test.ts`), all three post-process passes (`post-process/Scene.test.ts`), the wrapped
Shadertoy source and inversion effect (`shadertoy/Scene.test.ts`), Equalizer's exact production
shader (`art-canvas/.../equalizer/fragment.test.ts`), and Automa's exact production brush shader
(`automa/src/shaders/brush.test.ts`). No E3 check skipped.

**Review fixes (2026-12-15).** The unit-tested vignette formula and its GLSL projection now come
from one `computeVignetteDistance` definition, so the E1 test cannot drift independently from the
shader. Post-process gained its missing `uIntensity` round-trip, and the absence ledger pins the
removed millisecond conversion as well as its label. Reseed handlers and erase-state names are
consistent in Conway and Automa. The E4 harness uses compositor screenshots for render-on-demand
scenarios instead of invalid post-presentation GL reads; two consecutive full W7 E4 runs passed
(10/10 checks).

**E4 checklist (automated, `e2e/scenarioContracts.e2e.ts`).** All five checks pass on 2026-12-15
with headless Chromium and SwiftShader. Every capture below was visually inspected.

- [x] Visual: Equalizer portrait placement (M15): a trusted pointer at 75% width / 25% bottom
      produces a white line at the same normalized canvas position; the portrait capture confirms
      the highlighted column and line alignment. GPU: SwiftShader Captures:
      `e2e/artifacts/w7-equalizer-portrait.png`.
- [x] Visual: post-process circular vignette on a non-square canvas with honest text
      (SCN-3/SCN-4): the radial darkening and 512²/upscaling explanation are visible; Step and Reset
      are absent. GPU: SwiftShader Captures: `e2e/artifacts/w7-post-process-vignette.png`.
- [x] Visual: Shadertoy chain at canvas size after resizes (SCN-10): with Effects enabled the
      drawing buffer follows the resized CSS canvas and the inverted source keeps rendering. GPU:
      SwiftShader Captures: `e2e/artifacts/w7-shadertoy-chain-resized.png`.
- [x] Visual: Fractal Reset view: wheel zoom changes the canvas pixels and Reset view restores the
      exact initial canvas screenshot. GPU: SwiftShader Captures:
      `e2e/artifacts/w7-fractal-reset-view.png`.
- [x] Automated: localized lazy-loading fallback, no blank root: the Conway module request is held
      while `Loading scenario…` is visible, then released and the canvas mounts. GPU: SwiftShader
      Captures: `e2e/artifacts/w7-lazy-loading-fallback.png`.

**Gate met (2026-12-15).** E1 #26 block, E2 absence/typecheck/boundaries/build, E3 production
shaders, the full workspace suite, and all assigned E4 checks are green. W8 retains the real
hardware-GPU rerun and final human copy review.

## W8 — Final integration validation and closure

**Gate.** Full E4 checklist re-run on real hardware GPU plus the manual
checklist; bounded-claims register finalized; absence ledger complete;
`publicExports.test.ts` asserts the final surface; closure note.

**E2 completeness (2026-12-15).** The absence ledger now covers every removal in roadmap section 5,
including file-scoped randomart host/measurement and Post-process Step assertions.
`publicExports.test.ts` also pins the exact final package export map. The two focused suites pass
(9 tests), and Glaze formatting, lint, and typechecking pass (90 files). The bounded-claims register
is finalized above. Final `pnpm ready` is green: formatting (847 files), lint/typechecking
(657 files), 86 test files / 544 tests, the playground build, `vpr lint:boundaries`
(705 modules, 1874 dependencies), and `vpr lint:types`. The build retains its pre-existing warning
about chunks larger than 500 kB; it is unrelated to this remediation.

**E4 checklist (manual hardware, 2026-12-15).** The operator completed and approved
`.scratch/w8-manual-validation.md`. The form records Intel hardware rendering through ANGLE/Mesa
Intel UHD Graphics 630 (OpenGL ES 3.2) and Firefox Intel HD Graphics 400 (or similar). These are
manual hardware checks, not an automated hardware Playwright run; no such run is claimed.

- [x] Full visual and interactive E4 checklist: lazy fallback, scenario rendering, pointer capture
      and release, zoom/resets, Effects after resize, circular vignette, positive real RAF/FPS,
      contained context loss, and valid rendering after scenario remount. Evidence: operator-checked
      manual form and retained browser observations.
- [x] Physical touch on a smartphone: one active contact, ignored extra contact, complete
      termination/cancellation, no unwanted browser gesture, and no stuck capture. No stylus was
      available, so no stylus-feel claim is made.
- [x] Randomart paused Reset plus live-vs-export equality with Grain active at 2048×2048 and zero
      mismatched pixels, as attested by the operator's checked hardware assertion. English copy and
      the five-scenario README passed the final human review.
- [x] Single-display DPR check: Firefox reported DPR 1 with drawing-buffer dimensions 1269×491,
      exactly matching CSS dimensions × DPR. Multi-monitor transitions were not tested because the
      operator has only one display; the operator explicitly approved skipping this check. This is
      an owner-approved exception to the original manual gate, not a passing multi-monitor test.

**Closure note (2026-12-15).** E1, E2, E3, the full workspace suite, SwiftShader browser checks,
and the operator-approved hardware/manual checklist are complete. Every bounded claim is backed by
its recorded evidence or explicitly limited above. W8 closes with the documented multi-monitor
waiver and without a stylus-feel claim; no broader hardware, driver, or gesture coverage is implied.
