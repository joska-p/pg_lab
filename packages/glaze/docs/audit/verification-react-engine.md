# Independent verification — React facade and Engine audits (Step 5)

Verifier: an independent session, not the author of the audited reports. This file is the only
file written in this step; `react-facade.md`, `engine.md`, `uPointerPosition.md`, all other audit
files, and all source files are unchanged.

## Scope and method

- Audited reports: `react-facade.md` and `engine.md` in this directory.
- Evidence standard: every material factual claim, formula, numeric example, and `path:line`
  citation was re-read against the current working tree. Adjacent citations supporting one claim
  were verified as a group, but each group's cited lines were actually read, not just the files'
  existence. `Verified in code` / `Interpretation` labels were re-assessed against the code.
- Fresh searches performed (not inherited from the reports): `GlazeCanvas|GlazeProvider`,
  `useEngineStore|useGlazeControllers|GlazeContext|EngineStore`, `frameUniforms`, `<CameraControls`,
  `onError=`, `updateIntervalMs|smoothing=`, `new Engine(`, direct `@repo/glaze/core/engine/*`
  imports, direct Engine method calls (`start`, `resize`, `invalidate`, `subscribeFrame`,
  `bindViewControls`, `reset`, `uploadResource`), `<Fps` consumers, and `uResolution`/`uTime`
  shader usage per experiment.
- Static verification only: no build, test, browser, or GPU artifact was produced. Nothing here
  constitutes runtime GPU evidence; WebGL behavior statements rest on static call evidence and
  mock-based tests.
- Line numbers refer to the current working tree (verified 2026-12-11).

Finding identifiers: `VR-n` for `react-facade.md`, `VE-n` for `engine.md`. The reports' own defect
IDs (`R1…R10`, `F1…F11`) are referenced as-is.

Classification used: **Confirmed** (claim and citations both hold), **Imprecise** (claim true but
wording or citation can mislead), **Incorrect** (claim or citation does not hold), **Unsupported
interpretation** (inference lacks decisive support), **Missing evidence** (no checkable citation
given), **Missing material topic** (material subject omitted).

---

## Part 1 — Verification of `react-facade.md`

### 1.1 Claim-group assessment

| Report section | Claim group                                                                                                                      | Verdict                                               | Decisive evidence                                                                                                                                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §1             | Provider owns one `EngineStore`; canvas owns its Engine; only stable references cross context                                    | Confirmed                                             | `GlazeProvider.tsx:27-31`; `GlazeCanvas.tsx:35-69`; JSDoc at `GlazeCanvas.tsx:11-15`                                                                                                                                          |
| §2.1           | Package surface: `./react/*`, `./react/hooks`, `./core/engine/*` exports                                                         | Confirmed                                             | `package.json:6-15` (verified verbatim)                                                                                                                                                                                       |
| §2.1           | Smoke test imports 4 components, 7 hooks, `EngineStore` via package paths                                                        | Confirmed                                             | `publicExports.test.ts:18-30,33-68`                                                                                                                                                                                           |
| §2.1           | Prop contracts of the four components and `EngineStore`                                                                          | Confirmed                                             | `types.ts:38-56`; `CameraControls.tsx:22-33`; `Fps.tsx:7-14`; `EngineStore.ts:8-42`                                                                                                                                           |
| §2.2           | Hooks require provider; nullable hooks throw on `null`; `useUniforms` never null                                                 | Confirmed                                             | `hooks.ts:17-23,31-38,40-56`                                                                                                                                                                                                  |
| §2.2           | `useEngine` subscribes via `useSyncExternalStore` with server snapshot = `get`                                                   | Confirmed                                             | `hooks.ts:70-73` (`useSyncExternalStore(store.subscribe, store.get, store.get)`)                                                                                                                                              |
| §2.2           | Hooks do not subscribe React to controller mutations; consumers subscribe narrowly                                               | Confirmed                                             | No subscription logic in `hooks.ts`; consumer examples verified (Automa `Controls.tsx:19`, Equalizer `Controls.tsx:20`)                                                                                                       |
| §3.1           | Tri-state controller table; `uniforms={null}` outside TS contract but runtime `??` default                                       | Confirmed                                             | `GlazeProvider.tsx:18-26` (`??` at line 23); `types.ts:42` (`uniforms?: Uniforms`, no `null`)                                                                                                                                 |
| §3.1           | Default controller initial values (View/Pointer/Clock/Uniforms)                                                                  | Confirmed                                             | `View.ts:3-4,18-30`; `Pointer.ts:4,16-18`; `Clock.ts:23,44-61`; `Uniforms.ts:19-23`                                                                                                                                           |
| §3.1           | Any override identity change recreates the whole bundle incl. fresh defaults                                                     | Confirmed                                             | Single `useMemo`, deps `[view, pointer, clock, uniforms]` at `GlazeProvider.tsx:18-26`                                                                                                                                        |
| §3.2           | Render order, refs refreshed by layout effect before passive effect; exact setup sequence                                        | Confirmed                                             | `GlazeCanvas.tsx:20-27,29-70` (sequence as printed)                                                                                                                                                                           |
| §3.2           | Error normalization `Error` kept, others `new Error(String(v))`; handler-or-rethrow; no publish on error                         | Confirmed                                             | `GlazeCanvas.tsx:7-9,46-54`                                                                                                                                                                                                   |
| §3.2           | Wrapper reads `frameUniformsRef.current`; callback identity absent from effect deps                                              | Confirmed                                             | `GlazeCanvas.tsx:44,70` (deps contain the stable ref objects, not the callbacks)                                                                                                                                              |
| §3.2           | Cleanup order `clear → disconnect → dispose`; publish before observe/start                                                       | Confirmed                                             | `GlazeCanvas.tsx:56-69`                                                                                                                                                                                                       |
| §3.3           | Sizing formula, invalidate only on dimension change, observer ownership, disposal chain                                          | Confirmed                                             | `Engine.ts:38-51,143-150`; `GlazeCanvas.tsx:58-69`; `Engine.ts:268-283`                                                                                                                                                       |
| §3.4           | Per-frame path; callback once per rendered frame; overrides built-ins; test proves revisions 1→2 without Engine identity change  | Confirmed                                             | `Engine.ts:319-333`; `types.ts:48-53`; `GlazeCanvas.test.tsx:130-165`                                                                                                                                                         |
| §3.5           | `EngineStore` semantics (null start, identity no-op, clear-only-if-present, stable methods, Set without error isolation)         | Confirmed                                             | `EngineStore.ts:9-41`; test `EngineStore.test.ts:6-42`                                                                                                                                                                        |
| §3.6           | CameraControls selection, effect binding/unbinding, defaults, wheel/pan formulas                                                 | Confirmed                                             | `CameraControls.tsx:35-59`; `Engine.ts:14-22,180-266`; formulas re-derived below (§1.4)                                                                                                                                       |
| §3.7           | Fps sampling, smoothing, throttle, idle timeout, cleanup, "rendered presentation rate"                                           | Confirmed                                             | `Fps.tsx:16-96`; formulas re-derived below (§1.4); `FrameScheduler.ts:138-149`                                                                                                                                                |
| §4.1           | Nearest-provider semantics; `useEngine` JSDoc "nearest `<GlazeCanvas>`" misleading                                               | Confirmed                                             | `hooks.ts:62-73`; store is provider-scoped, not canvas-scoped                                                                                                                                                                 |
| §4.2           | Units table (CSS px, buffer px, RAF ms, delta s, elapsed s, Fps defaults, zoom factor, scene units)                              | Confirmed                                             | Every row's citation checked; `Fps.tsx:10-21,102`; `Engine.ts:14-15,185-213`; `coordinates.ts:3-18`                                                                                                                           |
| §4.2           | Null view/pointer/clock consequences; null clock = render on demand                                                              | Confirmed                                             | `Engine.ts:53-76,285-317`; `FrameScheduler.ts:100-115`                                                                                                                                                                        |
| §4.3           | Default style replaced, not merged; internal scenes repeat defaults                                                              | Confirmed                                             | `GlazeCanvas.tsx:72-77`; `conway/Scene.tsx:65-69`; `speedlab/Scene.tsx:143-150`                                                                                                                                               |
| §4.4           | StrictMode mounts; plain `render(...)` in tests; replay interpretation                                                           | Confirmed                                             | All six entry files checked (`main.ts:11-17` pattern ×5, `apps/playground/src/main.tsx:10-18`); tests use plain `render`                                                                                                      |
| R1             | `onError` covers construction only; frame/listener/observer errors bypass it                                                     | Confirmed                                             | `GlazeCanvas.tsx:35-54` (try/catch spans only `new Engine`); `Engine.ts:319-333`; scenarios' error UI `shadertoy/Scene.tsx:19-46`                                                                                             |
| R2             | Post-construction failures leave published, undisposed Engine                                                                    | Confirmed                                             | publish/observe/start at `GlazeCanvas.tsx:56-63` are outside the try/catch; no cleanup returned on throw; mocks don't exercise failures (`reactCanvas.ts:33-48`, `animationFrames.ts:7-15`)                                   |
| R3             | Callback swap does not invalidate paused/null-clock rendering                                                                    | Confirmed                                             | `GlazeCanvas.tsx:24-27,70`; `FrameScheduler.ts:84-115`; test uses default running clock (`GlazeCanvas.test.tsx:130-165`, `GlazeProvider.tsx:22`)                                                                              |
| R4             | One store slot per provider; `clear()` unconditional; B overwrites A, A's cleanup clears B's engine                              | Confirmed                                             | `GlazeProvider.tsx:27-31`; `EngineStore.ts:9,21-35`; `GlazeCanvas.tsx:56,65-68`                                                                                                                                               |
| R5             | Bundle recreation resets unrelated defaulted controllers; 4 art-canvas experiments construct new `Uniforms` per parameter change | Confirmed                                             | `GlazeProvider.tsx:18-26`; cobweb `12-17`, guilloché `23-45`, equalizer `12-19`, shader-drawing `22-42` all verified                                                                                                          |
| R6             | Override view drives a different camera from the rendered one                                                                    | Confirmed                                             | `CameraControls.tsx:44,50-56`; `Engine.ts:107-110,285-292,340-342`; test `CameraControls.test.tsx:83-106`                                                                                                                     |
| R7             | One-shot render leaves Fps `null`; first update gate uses absolute RAF timestamp                                                 | Confirmed                                             | `Fps.tsx:28-31,47-48,60-61,80-87` (idle timer scheduled only inside the sample callback); `Fps.test.tsx:49-59` starts at 1000                                                                                                 |
| R8             | `NaN` passes clamping; negative/NaN interval behavior; no validation                                                             | Confirmed                                             | `Fps.tsx:35-41,77,82` (`Math.min(1, Math.max(0, NaN)) === NaN`); negative interval always passes `>=`; NaN interval never does                                                                                                |
| R9             | Style replacement semantics; no external class/style call site                                                                   | Confirmed                                             | `GlazeCanvas.tsx:76`; search found no external `className=`/`style=` on `GlazeCanvas`                                                                                                                                         |
| R10            | Shared React types have no public subpath (`./react/*` → `*.tsx` only)                                                           | Confirmed                                             | `package.json:7-8`; `types.ts` is `.ts`, so `@repo/glaze/react/types` cannot resolve                                                                                                                                          |
| §6             | Existing test coverage list                                                                                                      | Confirmed                                             | All cited test ranges read; contents match the descriptions                                                                                                                                                                   |
| §6.2           | Missing-coverage list (10 items)                                                                                                 | Confirmed                                             | None of the 10 paths is asserted in `GlazeCanvas.test.tsx`, `hooks.test.tsx`, `CameraControls.test.tsx`, `Fps.test.tsx`, `EngineStore.test.ts`                                                                                |
| §7             | Nine external provider/canvas compositions; absence claims; sole external `frameUniforms`; 7 Fps and 4 CameraControls consumers  | Confirmed, with 4 out-of-bounds citations (VR-1…VR-4) | Fresh searches reproduce exactly 9 compositions, each with one `<GlazeCanvas>`; no external `onError`/`className`/`style`/`view`/`panButton`/`zoomFactor`/interval/smoothing call site; only randomart passes `frameUniforms` |
| §8, §9         | Glossary baseline and questions                                                                                                  | Confirmed                                             | `docs/GLOSSARY.md:119-135` matches the description                                                                                                                                                                            |
| §10            | Cross-domain expectations                                                                                                        | Confirmed                                             | The referenced Engine findings (F1, F3, F7) exist as described in `engine.md`                                                                                                                                                 |

### 1.2 Public API and examples completeness

The API table and hook table are complete for the current surface: every runtime export of
`./react/*` and `./react/hooks` is described, `CameraControlsProps`/`FpsProps`/provider/canvas
types are attributed correctly (`types.ts:16-56`), and every listed repository example resolves to
real code. No public export and no documented example is missing. The one gap is citation-level,
not content-level (VR-1…VR-4).

### 1.3 External usage re-search

Independent searches confirm:

- Exactly **nine** external experiment compositions (Automa; Fracture naive and perturbation;
  Randomart; Art Canvas cobweb, guilloché, folded-space, equalizer, shader-drawing), each with
  exactly one `<GlazeCanvas>` under its provider. `apps/playground` has no direct Glaze React
  import (`apps/playground/src/main.tsx` imports only `@repo/ui` and react-router).
- **No** external consumer of `useGlazeControllers`, `useEngineStore`, `GlazeContext`, or
  `EngineStore` (all matches are inside `packages/glaze`).
- **No** external `GlazeCanvas onError`, `className`, `style`, `CameraControls view`, custom
  `panButton`/`zoomFactor`, or custom Fps `updateIntervalMs`/`smoothing`.
- Randomart is the sole external `frameUniforms` consumer (`randomart-ui/src/components/Scene.tsx:61-67`).
- Seven external Fps consumers (Automa, both Fracture experiments, cobweb, guilloché, folded-space,
  shader-drawing) and four external CameraControls consumers (Automa, both Fracture experiments,
  shader-drawing). Internal scenario usages (conway, fractal `Scenario.tsx`) exist but are outside
  the report's "other packages" scope.

### 1.4 Formula re-derivation

- **Sizing** (`GlazeCanvas` §3.3 / `Engine` §3.8): `max(1, round(css * dpr))` matches
  `Engine.ts:40-42`; no-change short-circuit at `Engine.ts:44-46`.
- **Pan** (§3.6): client delta → scene via `halfScale = min(w,h)/2`, `y` negated
  (`coordinates.ts:51-64`), then `panBy(-x, -y)` divides by zoom (`View.ts:46-55`). Re-derived with
  the test numbers (200×100 rect, move (150,50)→(200,75)): `center.y = 0.5/1.1` — matches
  `CameraControls.test.tsx:79-80`.
- **Zoom** (§3.6): `factor = deltaY < 0 ? zoomFactor : 1/zoomFactor`, `nextZoom =
  min(current*factor, maxZoom)`, `center += cursor*(1/current - 1/next)` matches
  `Engine.ts:198-213` and `View.ts:58-75`; re-derived `center.x = 1 - 1/1.1` matches
  `CameraControls.test.tsx:58-60`.
- **Fps** (§3.7): `rawFps = 1/deltaSeconds` (only sampled when `deltaSeconds > 0`, so the
  `1000/max(0, Δt)` form never divides by zero on a sampled frame); smoothing with `a =
  clamp(smoothing, 0, 1)` and pass-through when previous is 0; `round` on display; throttle `Δt >=
  updateIntervalMs`; idle `max(1000, 4*interval)`; timeout zeroes both refs — all match `Fps.tsx`
  line-for-line.

### 1.5 Findings and corrections — `react-facade.md`

**VR-1 — Incorrect citation (out of bounds): Automa.**

- Location: §2.1 table (`Experiment.tsx:24-25,30-39,68-84`), §3.6 (`Experiment.tsx:83`), §7 table
  (`Experiment.tsx:68-84`, `Camera: …:83`).
- Current claim: provider/camera usage at those lines.
- Evidence: `packages/automa/src/Experiment.tsx` has **77 lines**. The provider is at **67-76**;
  `CameraControls` is at **74**; the uniforms `useMemo` is at **29-38**. Lines 78-84 do not exist.
- Correction: cite `Experiment.tsx:24,29-38,67-76` and camera usage `:74`. The claims themselves
  are **Confirmed** (stable clock at `:24`, uniform store at `:29-38`, provider `:68-75`,
  `CameraControls enablePan enableZoom` at `:74`).

**VR-2 — Incorrect citation (out of bounds): Fracture naive.**

- Location: §2.1 (`Experiment.tsx:17-33`), §7 (`Camera: …:32`).
- Evidence: the file has **30 lines**; `CameraControls` is at **27**; the provider spans **15-29**.
- Correction: cite `Experiment.tsx:13,15-29` and camera usage `:27`. Claim **Confirmed** (custom
  view, `pointer={null}`, `clock={null}`, pan+zoom enabled).

**VR-3 — Incorrect citation (out of bounds): Fracture perturbation.**

- Location: §2.1 (`Experiment.tsx:40-56`), §7 (`Camera: …:55`).
- Evidence: the file has **53 lines**; `CameraControls` is at **50**; the provider spans **38-52**.
- Correction: cite `Experiment.tsx:22-31,38-52` and camera usage `:50`. Claim **Confirmed**.

**VR-4 — Incorrect citation (out of bounds): Shader Drawing.**

- Location: R5 (`Experiment.tsx:22-42,53-56`), §7 (`Camera: …:53-56`).
- Evidence: the file has **54 lines**; `CameraControls enablePan enableZoom` is at **50**.
- Correction: cite `Experiment.tsx:22-42,50`. Claim **Confirmed** (fresh default `View` on
  parameter change, since `view` is omitted from the provider).

The four VR-1…VR-4 misses share one pattern: every `CameraControls` citation lands ~4-6 lines
beyond the actual JSX line, consistently across both audited reports. This strongly suggests the
citations were drafted against a slightly different revision of the four `Experiment.tsx` files and
never re-checked. Per the procedure's citation rule these must be renumbered before publication.

**VR-5 — Imprecise: R3 wording "replaces only `frameUniformsRef.current`".**

- The layout effect (`GlazeCanvas.tsx:24-27`) updates **both** `onErrorRef` and
  `frameUniformsRef`; the report's intended point is that it never calls `engine.invalidate()`.
- Replacement wording: "The layout effect rewrites only the two callback refs (`onErrorRef`,
  `frameUniformsRef`) and performs no invalidation; neither callback's identity appears in the
  Engine effect dependencies (`GlazeCanvas.tsx:70`)."

**VR-6 — Imprecise (harmless): §3.7 rawFps second line.**

- `1000 / max(0, t − prev)` is defined only for sampled frames (where `deltaSeconds > 0`, so the
  denominator is positive); the report already states the first frame produces no sample. Adding
  "(for sampled frames)" removes any division-by-zero reading.

**VR-7 — Severity notes (interpretation, not corrections).**

- **R2 (Medium):** the realistic trigger set is narrow — `new ResizeObserver` throwing and
  `requestAnimationFrame` throwing are exotic in browsers; the consequence (a published, running,
  undisposed Engine plus a leaked observer) is real. Medium is defensible as a policy gap; a
  reconciler optimizing for current impact could justify Low, but then the guarantee
  ("these operations cannot fail") must be documented as required by the report itself.
- **R4 and R6 (Medium):** both are latent — no current call site exercises multi-canvas or the
  view override. Their Medium rating prices design risk, not current impact; keep the reports'
  explicit "latent" qualifiers when carrying severity into the index.
- **R1 (High):** agreed. It is reachable through ordinary configuration error (a duplicate uniform
  from Engine F2 throws inside `renderFrame`) and silently disables both the render loop and the
  advertised error channel.

No **Incorrect** factual claim, no **Unsupported interpretation**, no **Missing evidence**, and no
**Missing material topic** was found in `react-facade.md` beyond VR-1…VR-6.

---

## Part 2 — Verification of `engine.md`

### 2.1 Claim-group assessment

| Report section | Claim group                                                                                                                                                                           | Verdict                                                 | Decisive evidence                                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §1             | Ownership boundary; JSDoc; GlazeCanvas sole production constructor; hooks as the indirect path                                                                                        | Confirmed                                               | `Engine.ts:78-81`; `new Engine(` appears only in `GlazeCanvas.tsx:37` and `Engine.test.ts` (fresh search); `hooks.ts:70-73`                                                                              |
| §2.1           | Export surface, `ViewControlsOptions`/`EngineOptions`/`Engine` lines, `FrameContext` shape, "controllers must be supplied, `null` disables"                                           | Confirmed                                               | `Engine.ts:17-32,82-95`; `engine/types.ts:1-17`; `GlazeProvider.tsx:17-27`                                                                                                                               |
| §2.2           | Method table: constructor order, `canvas`, `start`, `resize`, `invalidate`, `reset`, `subscribeFrame`, `uploadResource`, `bindViewControls`, `dispose`                                | Confirmed                                               | Each row's lines read; behavior matches (see §2.3 below for lifecycle detail)                                                                                                                            |
| §2.2           | "No public `stop()`, synchronous `render()`, `isDisposed`, context-loss recovery, or core error callback"                                                                             | Confirmed                                               | Full class read; only `start/resize/invalidate/reset/subscribeFrame/uploadResource/bindViewControls/dispose` exist; `FrameScheduler.stop()` exists unexposed (`FrameScheduler.ts:66-72`)                 |
| §2.3           | `FrameContext` field table incl. `ticksDue` semantics, `frameIndex` zero-based, width/height from canvas, copied view/pointer                                                         | Confirmed                                               | `time/types.ts:3-9`; `FrameScheduler.ts:26,117-135`; `Engine.ts:335-357`; test `Engine.test.ts:94-150`                                                                                                   |
| §2.3           | Adapter maps context to `iResolution/iTime/iTimeDelta/iFrameRate/iFrame/iDate`; SpeedLab and Randomart examples                                                                       | Confirmed                                               | `adapter.ts:89-116`; `speedlab/Scene.tsx:126-147`; `randomart-ui/src/components/Scene.tsx:47-67`                                                                                                         |
| §3.1           | Constructor order 1-6, null-context throw message, failure cleanup, no rollback of initial resize, no forced context loss                                                             | Confirmed                                               | `Engine.ts:97-134` (order verified); `InputManager.ts:48-51` (attaches in constructor); catch block `127-131` disposes runtime + input only                                                              |
| §3.2           | Invalidation-source table (all 8 rows)                                                                                                                                                | Confirmed                                               | `Engine.ts:152-157,285-292,294-315,143-150`; `PipelineRuntime.ts:592-595,601-608,647-657`; `FrameScheduler.ts:30-45,84-95,25,57-64`; `Uniforms.ts:29-34`                                                 |
| §3.2           | Coalescing via single handle; invalidation does not start a stopped scheduler                                                                                                         | Confirmed                                               | `FrameScheduler.ts:22,90-95`                                                                                                                                                                             |
| §3.3           | Seven-step scheduler sequence; dirty cleared **before** `onFrame`; `frameIndex` incremented **after**; null-clock and running-clock tests                                             | Confirmed                                               | `FrameScheduler.ts:97-135`; `FrameScheduler.test.ts:36-73,75-117`                                                                                                                                        |
| §3.4           | Snapshot → environment → callback spread → render(ticksDue from `frame`) → `endFrame()` → listeners receive original `FrameInfo`                                                      | Confirmed                                               | `Engine.ts:319-333,335-357`; `Pointer.ts:58-64`                                                                                                                                                          |
| §3.4           | Callback may replace built-ins; store/environment collision throws before drawing                                                                                                     | Confirmed                                               | merge at `Engine.ts:321-324`; collision check `PipelineRuntime.ts:615-622`                                                                                                                               |
| §3.5           | Runtime boundary 5 steps; init passes all run before frame/tick passes; same environment reused per tick; upload order persistent→environment→samplers; viewport sources              | Confirmed                                               | `PipelineRuntime.ts:610-636,696-717,517-545,743-753`                                                                                                                                                     |
| §3.6           | Reset = `needsInit = true` + invalidate; explicit non-goals list; Conway/Automa seed passes; Shadertoy separate reset                                                                 | Confirmed                                               | `Engine.ts:159-164`; `PipelineRuntime.ts:601-608`; `conway/Scene.tsx:22-36`; `automa/src/components/Scene.tsx:26-40`; `shadertoy/Controls.tsx:19-25`                                                     |
| §3.7           | Upload semantics: rg32f data resource only, RG interleaved, reallocates, invalidates, throws on unknown/non-data/length; `data.length = width*height*2`; Fracture height reallocation | Confirmed                                               | `Engine.ts:173-178`; `PipelineRuntime.ts:337-347,647-657`; `referenceOrbit.ts:75-78`; tests `PipelineRuntime.behavior.test.ts:298-342`                                                                   |
| §3.8           | DPR formula; CSS rectangle source; no-op when unchanged; no core observer; DPR sampled only in constructor/`resize()`                                                                 | Confirmed                                               | `Engine.ts:38-51,97,143-150`; `GlazeCanvas.tsx:58-62`                                                                                                                                                    |
| §3.9           | Disposal order (5 steps) and post-disposal no-ops incl. empty `bindViewControls` cleanup; external controllers not disposed; React owns observer                                      | Confirmed                                               | `Engine.ts:268-283,136-183`; `InputManager.ts:108-115`; `FrameScheduler.ts:74-82`; `PipelineRuntime.ts:638-645,786-799`; `GlazeCanvas.tsx:65-69`                                                         |
| §4.1           | Coordinate conventions and both formulas (point and pan/zoom); zero-size behaviors; DPR absent from conversion; stored pointer not recomputed                                         | Confirmed                                               | `coordinates.ts:8-18,20-45,51-65`; `View.ts:45-75`; re-derivation matched tests (Part 1 §1.4); `Engine.ts:34-36,300-308`                                                                                 |
| §4.2           | Time/index conventions; `uFrameDelta` ≠ derivative of `uTime`; 8-tick cap and discard                                                                                                 | Confirmed                                               | `FrameScheduler.ts:138-149`; `Clock.ts:21-23,167-215` (`min(scheduled+manual, 8)`, surplus discarded at `207-211`, manual remainder stays pending at `195-199`)                                          |
| §4.3           | Standard-uniform table incl. declaration conventions and the Randomart `uResolution` regression note                                                                                  | Confirmed                                               | `Engine.ts:53-76`; `Engine.test.ts:16-28,136-150`; `conway/brush.glsl:9` and `automa/shaders/brush.glsl:11` declare `uPointerPressed` as `float`; `randomart-ui/src/postProcessing/effects.test.ts:7-18` |
| §4.3           | `uResolution` is canvas resolution even for offscreen passes; post-process hardcodes `SIZE`                                                                                           | Confirmed                                               | `Engine.ts:338-339`; `PipelineRuntime.ts:743-753`; `post-process/Scene.tsx:6,16,31,42-54`                                                                                                                |
| §4.4           | Lifecycle states; `invalidate()` before `start()` records dirty but requests no RAF; disposal terminal                                                                                | Confirmed                                               | `FrameScheduler.ts:51-64,90-95`; `Engine.ts:136-141,268-283`                                                                                                                                             |
| F1             | Frame exception escapes; skips `frameIndex` increment and reschedule; throwing listener blocks later listeners after GPU work                                                         | Confirmed (mechanism below, §2.3)                       | `Engine.ts:319-333`; `FrameScheduler.ts:108-135`; React boundary `GlazeCanvas.tsx:35-54`                                                                                                                 |
| F2             | Collision check covers every environment key; cannot be diagnosed at construction; tested at runtime level only                                                                       | Confirmed                                               | `PipelineRuntime.ts:615-622`; `PipelineRuntime.behavior.test.ts:261-275`                                                                                                                                 |
| F3             | DPR read only in constructor/`resize()`; no listener; React observes size only; no DPR-only test                                                                                      | Confirmed                                               | `Engine.ts:38-51,97,143-150`; `GlazeCanvas.tsx:58-62`; `Engine.test.ts:323-353` (CSS change only)                                                                                                        |
| F4             | Pointer computed only on down/move; rectangle re-read per event; nothing recomputed on resize/scroll                                                                                  | Confirmed                                               | `Engine.ts:34-36,143-150,206-210,237-241,300-308`                                                                                                                                                        |
| F5             | `uResolution` not target resolution; resource viewport can differ; post-process workaround                                                                                            | Confirmed                                               | `Engine.ts:335-340`; `PipelineRuntime.ts:743-753`; `post-process/Scene.tsx:6-18,22-52`                                                                                                                   |
| F6             | Reset narrow; next frame still runs normal passes and due ticks; consumers compensate                                                                                                 | Confirmed                                               | `PipelineRuntime.ts:573,601-608`; `conway/Scene.tsx:22-36`; `shadertoy/Controls.tsx:19-25`                                                                                                               |
| F7             | Engine subscribes/snapshots only constructor view; `bindViewControls` mutates its argument; override test proves provider view unchanged                                              | Confirmed                                               | `Engine.ts:107-110,180-266,285-292,340-342`; `CameraControls.test.tsx:83-106`                                                                                                                            |
| F8             | Pointer binding checks only button 0, handles every move, no pointer ID; pan replaces ID without releasing old capture                                                                | Confirmed                                               | `Engine.ts:294-315,217-257` (down handler never calls `releasePointerCapture` for a previous id)                                                                                                         |
| F9             | No zoomFactor validation; (0,1) reverses; 1/nonpositive/non-finite no-op via `zoomAt`; wheel magnitude/`deltaMode` ignored; unbind does not release capture                           | Confirmed                                               | `CameraControls.tsx:31-32`; `Engine.ts:185-213,261-265`; `View.ts:58-64` (`factor <= 0                                                                                                                   |     | !isFinite |     | === 1`returns);`InputManager.ts:55-60` (cancel/leave routed to up handlers) |
| F10            | `subscribeFrame` unguarded; duplicate listener stored once; `FrameInfo` fields mutable / nothing frozen; listeners iterate a live `Set`                                               | Confirmed                                               | `Engine.ts:93,166-171,330-332`; `time/types.ts:3-9` (no `readonly`); `engine/types.ts:8-17` (`readonly` is TS-only)                                                                                      |
| F11            | No stop/context-loss; scheduler has `stop()` unexposed; input event list has input events only                                                                                        | Confirmed                                               | `Engine.ts:102-105,268-283`; `FrameScheduler.ts:66-72`; `InputManager.ts:53-61`                                                                                                                          |
| §6.1           | Nine-item test inventory                                                                                                                                                              | Confirmed                                               | All ranges read; each description matches (incl. `clock: null` in every direct construction at `54-69,83-90,329-336`)                                                                                    |
| §6.2           | Missing-coverage list; mock limitations (marker-string compiler, fixed `drawingBufferWidth/Height`)                                                                                   | Confirmed                                               | `Engine.test.ts` full read; `webgl2Mock.ts:171-175,223-250`                                                                                                                                              |
| §7.1           | Exactly two external direct Engine capabilities (Automa reset, Fracture upload); no other direct imports/calls                                                                        | Confirmed                                               | Fresh searches: `engine?.reset()` at `automa/src/components/Controls.tsx:46-48`; `activeEngine.uploadResource` at `fracture/…/Scene.tsx:97-105`; no external `@repo/glaze/core/engine/*` import          |
| §7.2           | Nine external canvas call sites with built-in usage per experiment                                                                                                                    | Confirmed, one grouped-citation note (VE-2)             | All cited files/ranges read; shader usages match                                                                                                                                                         |
| §7.3           | Fps/CameraControls consumer lists; no external `panButton`/`zoomFactor`/`view` override                                                                                               | Confirmed for content; 4 out-of-bounds citations (VE-1) | Fresh searches reproduce the consumer sets exactly                                                                                                                                                       |
| §8-§10         | Glossary baseline, questions, cross-domain checks                                                                                                                                     | Confirmed                                               | `docs/GLOSSARY.md:119-135`; expectations match what `react-facade.md` actually contains                                                                                                                  |

### 2.2 Public API and examples completeness

The exported surface, method table, and `FrameContext` table are complete and match the current
code. The two "no consumer outside Engine.ts" claims (`canvas`; direct construction outside
React/tests) were re-verified by fresh search and hold. No public API item is missing. One
candidate addition, not a defect: the class also exposes nothing else (no getters), so the table is
exhaustive.

### 2.3 Special-attention item: the claimed scheduler stall (F1)

Verified mechanically, since this is the issue's headline claim:

1. `handleAnimationFrame` clears the pending handle first (`FrameScheduler.ts:98`).
2. It calls `renderFrame` → `onFrame` (i.e. `Engine.renderFrame`) at lines `109` → `127-133`.
3. `Engine.renderFrame` (`Engine.ts:319-333`) has no try/catch; a throw from `frameUniforms`
   (`:323`), `runtime.render` (`:326`), or a listener (`:330-332`) propagates.
4. Because the throw unwinds through `FrameScheduler.renderFrame`/`handleAnimationFrame`:
    - `this.dirty = false` already happened **before** `onFrame` (`:125`), so the invalidating work
      that triggered the frame is lost;
    - `this.frameIndex += 1` (`:135`) is skipped;
    - the reschedule at `:112-114` is skipped.
5. The scheduler stays `running === true` but with no pending handle: nothing will fire again until
   some external call reaches `scheduleNextFrame()` — i.e. `Engine.invalidate()`, or any clock
   notification while `shouldKeepPolling()` is true (`FrameScheduler.ts:39-44,84-88`), e.g.
   `play()`, `pause()`, `setSpeed()`, `step()`, `reset()`, or `setTickInterval()`.
6. React's `onError` cannot observe the failure (`GlazeCanvas.tsx:35-54` wraps only the
   constructor); the exception surfaces as an uncaught error in the RAF callback.

So F1's "Verified" statements and its "Interpretation" (stall until later external action, no
routed diagnostic) are both **Confirmed**. One sharpening for the reconciler (VE-3 below): with a
paused/null clock and no subscriber calling `invalidate()`, the stall is permanent; with a running
clock it ends at the next clock state change. Naming the recovery paths makes the severity
reasoning self-contained.

### 2.4 Findings and corrections — `engine.md`

**VE-1 — Incorrect citations (out of bounds): all four CameraControls consumers in §7.3.**

- Current citations: Automa `Experiment.tsx:77-84`; naive `Experiment.tsx:28-33`; perturbation
  `Experiment.tsx:51-56`; shader-drawing `Experiment.tsx:53-56`.
- Evidence: file lengths are 77, 30, 53, 54 lines respectively; `CameraControls` sits at **74**,
  **27**, **50**, **50**.
- Correction: cite `:74`, `:27`, `:50`, `:50`. The consumer-set claim itself is **Confirmed** (also
  "No external consumer overrides `panButton`, `zoomFactor`, or `CameraControls.view`" re-verified
  by search).

**VE-2 — Imprecise grouped citation: §4.3 / F5 post-process evidence.**

- The claim "only the screen display uses `uResolution`" is evidenced by `DISPLAY_SHADER` at
  `post-process/Scene.tsx:42-54` (declaration `:46`, use `:51`), while the cited `:56-93` is the
  pipeline description. The offscreen-hardcode evidence (`:6`, `:16`, `:31`) is correct.
- Correction: cite `post-process/Scene.tsx:6,16,31,42-54,56-93` (or replace `56-93` with `42-54`
  for the display half of the claim).

**VE-3 — Imprecise: F1 recovery paths could be named.**

- Current wording: "until some later external action happens to schedule work".
- Evidence: recovery happens through `Engine.invalidate()` (`FrameScheduler.ts:52-55`) or any clock
  notification while `shouldKeepPolling()` holds (`FrameScheduler.ts:39-44,84-88`).
- Replacement wording: "until something calls `scheduleNextFrame()` again — `Engine.invalidate()`,
  or a clock notification (play/pause/speed/step/reset) while the scheduler would keep polling. With
  a paused or null clock and no invalidation the stall is permanent."

**VE-4 — Imprecise: §3.4 step 4 note on `ticksDue`.**

- Current claim: "tick count comes from the original `FrameInfo`, not from the callback-visible
  context (`Engine.ts:326`)".
- Evidence: true as to which expression is used, but `buildFrameContext` spreads the frame
  (`Engine.ts:337`), so `context.ticksDue === frame.ticksDue` always; the distinction has no
  observable effect and the callback cannot influence it either way.
- Correction: append "the two values are identical by construction (`context` is a spread of
  `frame`); the distinction is about code path, not behavior."

**VE-5 — Severity notes (interpretation, not corrections).**

- **F1 (High):** agreed; see §2.3. It converts ordinary configuration mistakes (F2) into a silent,
  unreported stall, which is the worst failure mode a facade can have.
- **F2 (Medium):** agreed. Note the interaction: because the callback merge is a documented
  override feature while the store collision throws, the two namespace policies are asymmetric —
  the report already says exactly this.
- **F3 (Medium):** agreed; the failure window is real (display switch / browser zoom with unchanged
  CSS size fires no `ResizeObserver` callback), and the repair requires the owner to know about
  `resize()`.
- **F4 (Medium):** agreed, and it self-heals on the next pointer event; the cross-domain owner is
  the input/coordinates report.
- **F6 (Medium):** defensible, but this is an API-naming/documentation risk, not a behavioral
  defect — the report itself frames it that way. A reconciler could carry it as Low-to-Medium
  documentation debt without changing any code fact.
- **F7 (Medium):** latent (no current call site uses the override); keep the "latent" qualifier
  when deduplicating with R6.
- **F8 (Medium):** agreed for touch devices; for mouse-only experiments it is a policy gap. The
  "explicit limitation vs missing feature" fork belongs to the input report and the author.
- **F9/F10/F11 (Low):** agreed; all are hygiene/edge items with verified code evidence.

No **Incorrect** factual claim, **Unsupported interpretation**, **Missing evidence**, or
**Missing material topic** was found in `engine.md` beyond VE-1…VE-4.

---

## Part 3 — Cross-report contradictions and `uPointerPosition.md` cross-check

### 3.1 Between `react-facade.md` and `engine.md`

**No factual contradictions found.** The two reports describe the same seams from their own sides
and agree everywhere they overlap:

| Shared topic                                     | React side                                          | Engine side            | Code verdict                                                                                              |
| ------------------------------------------------ | --------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------- |
| Frame exception / stall                          | R1, §10                                             | F1, §10                | Code supports both; identical mechanism (Part 2 §2.3). Same severity (High) from both sides — consistent. |
| `onError` scope                                  | R1                                                  | F1 "Verified boundary" | Identical reading of `GlazeCanvas.tsx:35-54`.                                                             |
| Callback-only prop change with paused/null clock | R3                                                  | §10                    | Identical; code supports it (`GlazeCanvas.tsx:70`, `FrameScheduler.ts:84-115`).                           |
| View-override mismatch                           | R6 (Medium)                                         | F7 (Medium)            | Same defect, two layers, same severity; both mark it latent.                                              |
| DPR-only changes                                 | §10 defers to F3                                    | F3 owns it             | Consistent; no double-claiming.                                                                           |
| Post-disposal subscriptions                      | §10 asks Engine to retain the warning               | F10 retains it         | Consistent.                                                                                               |
| Cleanup order / observer ownership               | §3.3                                                | §3.8, §3.9             | Identical.                                                                                                |
| Reset semantics                                  | §10 ("`Engine.reset()` is not pipeline recreation") | F6, §3.6               | Consistent.                                                                                               |

One terminology note for the reconciler (not a contradiction): R2's "post-construction setup
failures" and F1's "frame failures" are different failure windows (effect-setup time vs RAF time);
the index should keep them separate when deduplicating the `onError` symptom.

### 3.2 With `uPointerPosition.md`

**No contradictions found.** Checked claim set:

- Previous-position timing (`endFrame()` after render; previous is the previous **frame**, not the
  previous event) — agrees with `engine.md` §3.4 and `react-facade.md` §3.4.
- Stale stored pointer after resize/scroll until the next event — agrees with F4.
- No dedicated DPR listener; DPR re-read only at construction/`resize()` — agrees with F3.
- Event coalescing before a frame — agrees with `engine.md` §3.2.
- Coordinate formulas and ranges — agree with `engine.md` §4.1 (same `halfScale` formulas; the
  equalizer's own aspect division is a consumer-side defect there, which neither audited report
  contradicts).
- uPointerPosition cites `Engine.test.ts:157-195` for the pointer-uniform test — the test spans
  157-211; the cited subrange covers the assertions it is cited for.

### 3.3 Severity disagreements

None between the two reports. R1/F1 both High, R6/F7 both Medium. No topic is rated differently in
the two reports, so there is no disagreement to force-resolve; the only severity judgments left to
the reconciler are the latent-risk items (R4/R6/F7) and F6, as noted in VR-7/VE-5.

---

## Part 4 — Confirmed defects by severity

This is the verification-adjusted register (defects whose code evidence was re-checked here). Both
reports' defect inventories were confirmed; no defect was invalidated. Severity is interpretation.

| Severity | ID      | Title (deduplicated)                                                             | Reports       | Verification status     |
| -------- | ------- | -------------------------------------------------------------------------------- | ------------- | ----------------------- |
| High     | F1 + R1 | Frame exceptions stall the scheduler and bypass `onError`                        | engine, react | Confirmed (Part 2 §2.3) |
| Medium   | R2      | Post-construction setup failure leaks a published, running Engine                | react         | Confirmed               |
| Medium   | R3      | `frameUniforms` swap does not invalidate paused/null-clock rendering             | react         | Confirmed               |
| Medium   | R4      | One provider store cannot safely represent multiple canvases (latent)            | react         | Confirmed               |
| Medium   | R5      | Changing one override recreates unrelated default controllers and the Engine     | react         | Confirmed               |
| Medium   | F2      | Uniform store/environment collisions fail late, on first render                  | engine        | Confirmed               |
| Medium   | F3      | DPR-only changes have no invalidation path                                       | engine        | Confirmed               |
| Medium   | F4      | Pointer scene state stale after resize/scroll until next event                   | engine        | Confirmed               |
| Medium   | F5      | `uResolution` is canvas resolution, not render-target resolution                 | engine        | Confirmed               |
| Medium   | F6      | `reset()` re-arms init passes only; name invites a broader reading (policy risk) | engine        | Confirmed               |
| Medium   | R6 + F7 | View controls can drive a view the Engine does not render (latent)               | react, engine | Confirmed               |
| Medium   | F8      | Shared pointer state is not pointer-ID/primary-pointer scoped                    | engine        | Confirmed               |
| Low      | R7      | Fps blank after one-shot render; absolute first-update gate                      | react         | Confirmed               |
| Low      | R8      | Fps numeric props unvalidated (`NaN`/negative)                                   | react         | Confirmed               |
| Low      | R9      | Custom canvas style replaces defaults instead of merging                         | react         | Confirmed               |
| Low      | R10     | Shared React prop/context types lack a public subpath                            | react         | Confirmed               |
| Low      | F9      | View-control option and capture-cleanup edge cases                               | engine        | Confirmed               |
| Low      | F10     | `subscribeFrame` unguarded; mutable frame records; live-Set iteration            | engine        | Confirmed               |
| Low      | F11     | No Engine stop or WebGL context-loss recovery                                    | engine        | Confirmed               |

## Part 5 — Claims requiring correction

All are citation/wording corrections; no factual reversal is required.

1. **VR-1** — `react-facade.md` §2.1/§3.6/§7: Automa citations → `Experiment.tsx:24,29-38,67-76`,
   camera `:74`.
2. **VR-2** — §2.1/§7: Fracture naive → `Experiment.tsx:13,15-29`, camera `:27`.
3. **VR-3** — §2.1/§7: Fracture perturbation → `Experiment.tsx:22-31,38-52`, camera `:50`.
4. **VR-4** — R5/§7: Shader Drawing → `Experiment.tsx:22-42,50`.
5. **VE-1** — `engine.md` §7.3: camera consumer citations → `:74`, `:27`, `:50`, `:50`.
6. **VE-2** — `engine.md` §4.3/F5: post-process citation → `Scene.tsx:6,16,31,42-54,56-93`.
7. **VR-5** — R3 wording: layout effect rewrites both callback refs; state that it performs no
   invalidation.
8. **VE-3** — F1 wording: name the recovery paths (`invalidate()`, clock notifications) and the
   permanent-stall case for paused/null clocks.
9. **VE-4** — §3.4 step 4: note `context.ticksDue === frame.ticksDue` by construction.
10. **VR-6** — §3.7 rawFps formula: add "for sampled frames".

## Part 6 — Unresolved author-only questions

Consolidated from both reports' §9 sections (deduplicated; none resolvable from code):

1. Is one `GlazeCanvas` per `GlazeProvider` the intended contract, and should it be enforced or
   documented (R4)?
2. Is `onError` deliberately initialization-only, and should it become the runtime error channel
   for observer/start/resize/frame/listener failures (R1/F1)?
3. Should a `frameUniforms` identity change auto-invalidate a paused/null-clock Engine (R3)?
4. Is atomic replacement of the whole controller bundle on any override change intended (R5)?
5. What state should consumers expect to reset on Engine recreation (pipeline init, frame index,
   FPS history) (R5/§10)?
6. Is `CameraControls.view` a supported auxiliary-view use case (R6/F7)?
7. Is `Engine.reset()` intentionally "re-run init passes", and should the facade offer a broader
   reset (F6)?
8. Is the asymmetric uniform namespace policy (callback may override built-ins; store may not
   coexist) intended, and should collisions be validated earlier (F2)?
9. Is `uResolution` intentionally always canvas resolution; is a target-aware uniform wanted (F5)?
10. Is pointer input intentionally single-contact/mouse-oriented; what touch semantics are desired
    (F8)?
11. Should core own DPR/context-loss listeners (F3/F11)?
12. Should Engine expose `stop()`, and should post-disposal `subscribeFrame` no-op (F10/F11)?
13. Fps policy set: one-shot display, idle zero, absolute vs relative first-update gate,
    instantaneous-reciprocal EMA vs windowed average, prop validation (R7/R8)?
14. Should custom canvas style merge with or replace the defaults (R9)?
15. Are the shared React prop/context interfaces meant to be publicly importable types (R10)?

## Part 7 — Checklist for the final reconciler

- [ ] Apply corrections 1-10 from Part 5 (citations first; they are the only "Incorrect" items).
- [ ] Verify each correction against the current tree before editing (file lengths used here:
      automa `Experiment.tsx` 77 lines, naive 30, perturbation 53, shader-drawing 54).
- [ ] Deduplicate F1+R1 (frame exception), R6+F7 (view override), R2-observer vs F3 (resize/DPR
      ownership), keeping one entry each in the defect register with both report references.
- [ ] Keep F1/R1 as High; keep R4/R6(F7) Medium but preserve the "latent — no current call site"
      qualifier; optionally re-grade F6 as documentation debt.
- [ ] Record that no contradiction exists between the two reports, nor with `uPointerPosition.md`
      (Part 3), so no forced wording changes are needed beyond Part 5.
- [ ] Keep the seam terminology distinct: "setup failure" (R2, effect time) vs "frame failure"
      (F1, RAF time) vs "initialization error" (the only `onError` case today).
- [ ] Carry the test-coverage gaps (react-facade §6.2, engine §6.2) into the index as coverage
      observations, not defects.
- [ ] Preserve `Verified in code` vs `Interpretation` labels when rewording; the recovery-path
      addition in VE-3 is code-verified fact, while all severity statements remain interpretation.
- [ ] Confirm `uPointerPosition.md` remains byte-identical and no source file changed in this step.

---

Verification completeness: every material claim group in both reports was assessed against the
current source (not merely file existence); all formulas were re-derived; all absence claims were
re-searched fresh; all special-attention topics from the issue were verified directly and are
answered in Parts 1-3. Static only; no commands producing artifacts were run; only this file was
written.
