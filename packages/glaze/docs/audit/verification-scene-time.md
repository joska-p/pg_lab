# Verification — Scene input and Time reports

Independent verification of [scene-input.md](./scene-input.md) and [time.md](./time.md) against the current working tree, performed per Step 6 of [PROCEDURE.md](./PROCEDURE.md). [uPointerPosition.md](./uPointerPosition.md) was read as a claim set and cross-checked; it was **not modified**. No domain report, source file, test, or configuration file was modified, and no artifact-generating command was run.

Method:

- Every `file:line` citation of both reports was re-read in the cited files (not merely confirmed to exist).
- Coordinate and time/tick formulas were re-derived algebraically and, where possible, checked against locked test values (landscape/portrait/square/zero-size; fractional ticks, cap, backlog, manual steps, pause, zero speed, backwards timestamps).
- External usages were re-established with fresh repository-wide searches (`@repo/glaze/core/(input|pointer|view)` imports, `new View|Pointer|InputManager|Clock|FrameScheduler(`, `.advance(`, `clock.subscribe`, `subscribeFrame`, `scheduler.stop()`, `touch-action`), not by reusing the reports' searches.
- Cross-references into [engine.md](./engine.md), [react-facade.md](./react-facade.md), and the earlier verification report [verification-react-engine.md](./verification-react-engine.md) were spot-checked where they intersect these two domains.

Classification follows the procedure: Confirmed, Incorrect, Imprecise, Unsupported interpretation, Missing evidence, Missing material topic. Severity judgments are treated as interpretations.

---

## Part 1 — Verification of `scene-input.md`

### 1.1 Overall result

The report is accurate and well-evidenced. All coordinate formulas, ranges, and numeric examples re-derive correctly; all checked citations in §1–§9 resolve to lines that support their claims; both S-defect registers (S1–S10) are supported by decisive source evidence. Three findings require correction (one Incorrect, one citation-scope Imprecise, one minor), and one material topic is missing.

### 1.2 Algebraic re-derivations (all Confirmed)

Conversion chain from `coordinates.ts:8-65` and `Engine.ts:34-36`, for CSS rectangle `W × H`, `m = min(W, H)`, `halfScale = m / 2`:

```text
sceneX = (localX - W/2) / halfScale        y-up: sceneY = (H/2 - localY) / halfScale
```

| Case              | Derivation                                                                                                                                                                                         | Result                                                                               | Report says                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------- |
| Square `W = H`    | both axes span `[-W/2, W/2] / (W/2)`                                                                                                                                                               | `[-1, 1]` × `[-1, 1]`                                                                | ✔ (§4.2)                               |
| Landscape `W > H` | `localX ∈ [0, W]` → `[-W/H, W/H]`; `localY ∈ [0, H]` → `[1, -1]`                                                                                                                                   | x `[-W/H, W/H]`, y `[-1, 1]`                                                         | ✔ (§4.2)                               |
| Portrait `H > W`  | symmetric                                                                                                                                                                                          | x `[-1, 1]`, y `[-H/W, H/W]`                                                         | ✔ (§4.2)                               |
| Zero size         | `smallestSide <= 0` early return                                                                                                                                                                   | `{0, 0}`; delta variant returns `null`                                               | ✔ (§3.3, §4.2)                         |
| Locked examples   | 400×200 top-left `(0,0)` → `((0-200)/100, (100-0)/100) = (-2, 1)`; 200×100 client `(150,25)` (rect at 0,0) → `((150-100)/50, (50-25)/50) = (1, 0.5)`                                               | matches `coordinates.test.ts:11-17` and `Engine.test.ts:157-195`                     | ✔ (§4.2)                               |
| Drawing buffer    | `max(1, round(css × dpr))` (`Engine.ts:38-50`)                                                                                                                                                     | 200×100 @ DPR 2 → `[400, 200]`                                                       | ✔ (§4.4, test `Engine.test.ts:94-155`) |
| Pan direction     | drag right: `deltaX > 0` → `sceneDelta.x > 0` → `panBy(-Δ)` → center moves left, content follows the pointer                                                                                       | matches `Engine.test.ts:213-283` expectations                                        | ✔ (§3.4)                               |
| Zoom anchoring    | `scaleOffset = 1/z − 1/z′`; invariant `center′ + p/z′ = center + p/z` holds identically                                                                                                            | matches `View.test.ts:21-28` (`zoom 2 @ (1,-0.5)` → center `(0.5,-0.25)`)            | ✔ (§3.4)                               |
| Zoom clamp        | `nextZoom = min(z·factor, maxZoom)`; `View.test.ts:30-42` locks `min(8, 3) = 3`                                                                                                                    | ✔ (§3.4, S5)                                                                         | ✔                                      |
| Scene→UV (§4.3)   | `uvX = (W/2 + sceneX·m/2)/W = 0.5 + 0.5·sceneX·(m/W)`; bottom-origin `uvY = 1 − (H/2 − sceneY·m/2)/H = 0.5 + 0.5·sceneY·(m/H)`                                                                     | report's general formula and landscape/portrait expansions are algebraically correct | ✔                                      |
| Equalizer (S6)    | landscape: report formula `x = 0.5 + 0.5·px/aspect` correct, equalizer's `y` term wrong but unused; portrait `aspect < 1`: equalizer multiplies `px` by `1/aspect > 1` → column/line drift outward | matches `equalizer/fragment.glsl:52-54,72`                                           | ✔                                      |

### 1.3 Findings

#### SC-1 — Incorrect (partial): frame-listener exceptions do **not** skip `pointer.endFrame()`

- **Location:** §10 "Cross-domain checks", first bullet.
- **Current claim:** "an exception during `frameUniforms`, pipeline rendering, or a frame listener skips `pointer.endFrame()` for that frame because it is called only after a successful `runtime.render()` (`packages/glaze/src/core/engine/Engine.ts:319-333`)."
- **Evidence:** `Engine.renderFrame` order is: context + environment (lines 320-324) → `this.runtime.render(...)` (326) → `this.pointer?.endFrame()` (328) → frame listeners (330-332). A listener that throws runs **after** `endFrame()` has already executed, so it cannot skip it.
- **Classification:** Incorrect for the frame-listener case (correct for `frameUniforms`/`buildFrameContext` and `runtime.render`).
- **Correction:** replace with: "an exception during `buildFrameContext`/`frameUniforms` or `runtime.render` skips `pointer.endFrame()` for that frame because it is called only after `runtime.render()` returns (`packages/glaze/src/core/engine/Engine.ts:320-328`); an exception in a frame listener runs after `endFrame()` and therefore does not affect pointer history — consistent with engine.md F1."
- Note: [engine.md](./engine.md) F1 states this correctly ("GPU drawing and pointer `endFrame()` have already happened"); the code supports engine.md.

#### SC-2 — Imprecise (citation scope): `CameraControls` is outside the cited smoke-test ranges

- **Location:** §2.1, paragraph on the package surface.
- **Current claim:** the public-export smoke test resolves `InputManager`, `Pointer`, `View`, the four conversion helpers, **and `CameraControls`** through package paths, cited as `publicExports.test.ts:3-17` and `:33-51`.
- **Evidence:** `CameraControls` is imported at `publicExports.test.ts:18` and listed in `reactExports` at line 53 — outside both cited ranges. The other eight names are inside them.
- **Correction:** cite `packages/glaze/src/tests/publicExports.test.ts:3-18` and `:33-53` (or add `:18,53`).

#### SC-3 — Imprecise (minor): drawing-buffer row cites lines that do not evidence origin/axis

- **Location:** §4.1 reference-frame table, "Drawing buffer" row.
- **Current claim:** origin "Bottom-left for `gl_FragCoord`", axes "x right, y up", evidence `Engine.ts:335-340`.
- **Evidence:** `Engine.ts:335-340` establishes only that `uResolution` is `canvas.width/height` (physical pixels). The bottom-left origin and y-up orientation of `gl_FragCoord` are standard WebGL semantics, not shown at those lines.
- **Correction:** either cite a shader that depends on the convention (e.g. `packages/glaze/src/scenarios/conway/display.glsl:14-16`, which reconstructs y-up scene coordinates from `gl_FragCoord`) or mark the origin/axis cells as standard WebGL semantics rather than code evidence.

#### SC-4 — Missing material topic: no `touch-action` on the canvas; touch drags will systematically hit `pointercancel`

Neither report mentions `touch-action`, although S1 itself calls touch cancellation "most damaging". Repository evidence:

- The canvas default style is `{ display: 'block', width: '100%', height: '100%' }` — no `touch-action` (`packages/glaze/src/react/GlazeCanvas.tsx:72-77`).
- The ExperimentLayout stage that hosts the canvas is scrollable (`overflowY: 'auto'`, `packages/ui/src/components/ExperimentLayout.tsx:40-56`) and sets no `touch-action`; the only `touchAction: 'none'` in source applies to the panel resize handle (`packages/ui/src/components/ExperimentLayout.tsx:131`).
- A repository-wide source search for `touch-action`/`touchAction` finds no canvas- or stage-level rule.
- Pan calls `event.preventDefault()` on `pointerdown` (`packages/glaze/src/core/engine/Engine.ts:227`), which does not prevent scrolling under the Pointer Events specification — only CSS `touch-action` does.

**Interpretation (labeled as such):** on touch devices, any drag on the canvas is treated by the browser as a scroll/pinch gesture and is normally ended by `pointercancel`. Consequences: (a) S1's stuck-`uPointerPressed` path becomes the **normal** outcome of every touch stroke (cancel carries `button = -1`, so the `button === 0` gate never releases); (b) pan and drawing are effectively non-functional on touch; (c) pinch-zoom zooms the page, never the view. This strengthens S1's practical impact and deserves its own entry (defect or documented limitation) with the evidence above.

#### SC-5 — Minor omission: Engine test list omits one test inside its cited range

- **Location:** §7.1, Engine bullet, citing `Engine.test.ts:323-391`.
- **Evidence:** that range contains three tests: resize/no-start (323-353), frame-listener unsubscribe + public invalidation (355-371), view-change invalidation (373-391). The middle one is not described. engine.md §6.1 lists all three.
- **Correction:** add "frame-listener unsubscribe and public invalidation (`:355-371`)" to the list.

### 1.4 Claims verified without reservation (sample)

The following were fully re-checked and are Confirmed; listed to bound what "no other findings" means:

- §1 pipeline summary and all five steps with citations.
- §2.1 API table (constructor-attach/dispose, subscription semantics, `Pointer`/`View`/types/`bindViewControls`/`ViewControlsOptions`/`CameraControls` rows) — `package.json:10-15`, `Engine.ts:17-22,180-266`, `Pointer.ts:15-78`, `View.ts:18-88`, `CameraControls.tsx:42-56` all match.
- §2.2 call sites: Fracture imports (`mandelbroot-naive/Experiment.tsx:1`, `mandelbroot-pertubation/Experiment.tsx:2`), provider/hooks/CameraControls seams, `Engine.ts:111`, `Engine.ts:34-36`.
- §3.1–§3.2: six-listener attach/detach with `{ passive: false }` on wheel only; partial-construction disposal (`Engine.ts:127-131`); controller routing gates (`button === 0` press/release, unconditional move); pan state machine including last-position update before the `null` delta check (`Engine.ts:242-246`); defaults (`Engine.ts:14-15,185-194`); both-disabled early return; unbind scope; no arbitration (comment `InputManager.ts:9-11`).
- §3.3: conversion formulas and zero-size behavior; rectangle re-read at every event; no caching.
- §3.5: full `Pointer` lifecycle including press alignment (comment `Pointer.ts:42-43`), `endFrame` timing after successful render (`Engine.ts:326-328`), scheduler subscription invalidation (`Engine.ts:294-300`), single-handle coalescing (`FrameScheduler.ts:22,90-95`).
- §3.6: uniform environment map (`Engine.ts:53-76`), `frameUniforms` spread (`:321-324`), direct `gl.uniform2f` upload with no aspect multiplication (`PipelineRuntime.ts:437-461` upload dispatcher, `:531-536` environment loop), screen vs offscreen viewport (`PipelineRuntime.ts:743-753`), `uResolution` always from the canvas.
- §4.4–§4.5: DPR sampled only at construction/`resize()`; `GlazeCanvas` ResizeObserver (`:58-62`); `View` defaults/validation/no-min-zoom; `reset()` defensive copies; Fracture reset via `useView` (`mandelbroot-naive/Controls.tsx:7-13`).
- §5 S1–S10: every "Verified in code" sentence checked; the Interpretation labels are used correctly (browser `button = -1` convention, multi-pointer policy, staleness, Equalizer ownership, React-owned S10). Severity ratings are plausible interpretations: S1/S2/S3/S4/S5/S6/S10 Medium and S7/S8 Low are all defensible; S9 (DPR-only changes) Medium sits at the upper bound but is justified because `ResizeObserver` does not fire on DPR-only changes, leaving `uResolution` stale until some other resize.
- §6: fresh searches confirm **exactly two** direct external imports of the domain (both Fracture `View`), no external `InputManager`/`Pointer`/`coordinates` import, and the nine-composition table matches the current files (automa `Experiment.tsx:68-75`; fracture `:13-27` / `:22-50`; cobweb `:16`; guilloché `:44`; folded-space `:15`; equalizer `:18` + `Controls.tsx:19-20,48-50`; shader-drawing `:40-50`; randomart-ui `Experiment.tsx:11-18`, `Scene.tsx:46-65`).
- §7 test-coverage claims match the test files; the "missing coverage" list is accurate (no cancel/leave/identity/stale/portrait/maxZoom-invalid tests exist).
- `View.test.ts:44-57` locks no-op non-notification, as cited in §3.4.

---

## Part 2 — Verification of `time.md`

### 2.1 Overall result

The report is accurate. Every formula matches the implementation line-for-line; all seven worked examples re-derive from the code and are locked by the cited tests; T1–T6 are real and correctly characterized; the absence checks hold. One recurring wording imprecision about recovery from the T1 stall requires correction, plus two minor citation/wording notes.

### 2.2 Algebraic re-derivations (all Confirmed)

From `Clock.ts:166-224`:

```text
manualTicks = min(pendingStepTicks, 8)          # queue keeps the rest
if paused || speed == 0: commit(manualTicks)    # no time consumed
deltaMs = max(0, now - last); last = now
scaledDelta = delta/1000 * speed
elapsed += scaledDelta; accumulator += scaledDelta
rawTicks = floor(accumulator / interval)
rawTicks <= 0 → 0 (remainder untouched)
rawTicks >  8 → 8, accumulator = 0              # remainder discarded too (T4)
else         → rawTicks, accumulator -= rawTicks·interval
ticksDue = min(scheduled + manual, 8)           # combined cap (T2)
```

| Case                             | Derivation                                                                                                                                                                  | Locked by                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Fractional accumulation          | interval 0.1: `advance(0)`→0; `advance(150)`→ raw 1, remainder 0.05; `advance(250)`→ +1                                                                                     | `Clock.test.ts:17-31` ✔                                                       |
| Cap + discard                    | interval 0.01, speed 2, 100 ms frame: raw `20 > 8` → 8, acc 0, elapsed 0.2; same timestamp again → 0; +5 ms → 1                                                             | `Clock.test.ts:33-51` ✔                                                       |
| Boundary `rawTicks == 8`         | not `> 8` → 8 delivered **and** remainder kept (`Clock.ts:208-213`) — consistent with T4's framing                                                                          | code ✔                                                                        |
| Backwards timestamps             | `advance(1000)`, `advance(500)` → delta clamped 0, `last = 500`; `advance(1100)` → 0.6 s measured **from the earlier timestamp**                                            | `Clock.test.ts:53-59` ✔                                                       |
| Manual queue while paused        | `step(20)` → 8 + 8 + 4, `elapsedSeconds` stays 0; queue persists across frames                                                                                              | `Clock.test.ts:61-72` ✔                                                       |
| T2 combined case                 | `advance` consumes up to 8 manual **and** all due scheduled, then commits `min(sum, 8)`; with 8 scheduled backlog + `step(1)`, the 1 manual tick is consumed and never runs | derivation from `Clock.ts:168,180-181,195-215`; no test exists ✔ (T2 correct) |
| T4                               | 150 ms at 1/60 s → raw 9 → discard 0.15 s; keep-remainder branch would retain `0.15 − 8/60 ≈ 1/60` (one full tick)                                                          | ✔                                                                             |
| Pause/zero-speed timestamp reset | `pause()` (`:104`), `togglePause` (`:119`), `setSpeed(0)` (`:132`) null the timestamp → next delta 0; restoring speed causes no jump                                        | `Clock.test.ts:74-86` ✔                                                       |
| Null clock                       | `FROZEN_CLOCK_STEP` (`FrameScheduler.ts:5-6,100`); elapsed/ticks permanently 0; render only on dirty                                                                        | `FrameScheduler.test.ts:37-73` ✔                                              |
| Presentation delta               | updated only inside `renderFrame` (`:122,138-148`); first rendered frame 0; lower clamp only → unbounded idle gap (T3)                                                      | ✔                                                                             |
| Throughput                       | steady-state `speed / interval` ticks/s; cap 8/frame → 480/s at 60 fps                                                                                                      | ✔ (§4.2)                                                                      |

### 2.3 Findings

#### TC-1 — Imprecise: `start()` is listed as a recovery path for the T1 stall, but it cannot recover

- **Location:** §3.8 point 3 ("the animation stops entirely until some external `invalidate()` or `start()` happens") and T1 ("Recovery exists only by accident of some later external `invalidate()`/`start()` call").
- **Evidence:** the stall happens while `running === true` (the loop only runs when started). `start()` returns early when already running (`FrameScheduler.ts:57-64`: `if (this.running || this.disposed) return;`), so it is a **no-op** in the stalled state and cannot recover the loop. Recovery requires any path that reaches `scheduleNextFrame()` while `running` is still true: `invalidate()` (directly, or via `Engine.invalidate()`/`resize()`-with-dimension-change/controller or uniform invalidation), or a clock mutation that fires the constructor subscription with work to do (`FrameScheduler.ts:39-44` — e.g. `play()`, `setSpeed(>0)`, `step()`).
- **Classification:** Imprecise (the mechanism and severity of T1 are correct; only the recovery enumeration is wrong).
- **Correction:** replace both mentions with: "until something reaches `scheduleNextFrame()` again — an external `invalidate()` (or any Engine-level invalidation), or a clock notification while work remains (`FrameScheduler.ts:39-44`). `start()` cannot recover a stalled loop because `running` is still true and `start()` returns early (`FrameScheduler.ts:57-64`)."
- This is the same defect already identified for engine.md F1 by [verification-react-engine.md](./verification-react-engine.md) (finding VE-3, which proposes equivalent replacement wording). The two verifiers independently agree; the code supports the corrected version.

#### TC-2 — Imprecise (citation scope): glossary range misses **Cadence**

- **Location:** §8, opening paragraph: "`docs/GLOSSARY.md` already defines **Clock** … **Invalidate**, and **Cadence** (`docs/GLOSSARY.md:60-96`)".
- **Evidence:** `docs/GLOSSARY.md` defines Clock (62), Simulated time (65), Tick (69), Tick interval (72), Ticks due (76), Frame (89), Frame scheduler (92), Invalidate (95), **Cadence (104)**. The cited range stops at 96.
- **Correction:** cite `docs/GLOSSARY.md:62-104`.

#### TC-3 — Minor wording: "nine UI components" vs eleven subscriptions

- **Location:** §2.2 `subscribe` row ("nine UI components use it as a `useSyncExternalStore` store") and T5 ("all nine current subscribers are trivial snapshot getters").
- **Evidence:** fresh search finds `clock.subscribe` in exactly **9 components** (conway, speedlab ×1 component, post-process, automa, randomart PlaybackControls, cobweb, guilloché, folded-space, shader-drawing controls) but **11 `useSyncExternalStore` subscriptions** (speedlab/Controls.tsx alone subscribes three times: `:25,26-29,30`).
- **Correction (optional):** "nine components (eleven subscriptions)" for precision. The substantive claim — all are trivial snapshot getters — is Confirmed.

### 2.4 Claims verified without reservation (sample)

- §1–§2: JSDoc characterizations (`Clock.ts:39-42`, `FrameScheduler.ts:8-16`); scheduler as only production `advance()` caller and only `FrameScheduler` construction (fresh searches: `FrameScheduler.ts:100`, `Engine.ts:123`); `stop()` has no in-repo caller outside `dispose()` (`FrameScheduler.ts:79` only); full API tables with all cited consumer examples (Conway/SpeedLab 1/8 s, randomart paused, Automa 1/8 s, SpeedLab sliders 1..30 and 0.1..4, Automa guarded `value >= 1` slider 1..64, step buttons, resets).
- §2.1: the removed `ClockStep` re-export is real — commit `8d3e9b6` "glaze: stop re-exporting ClockStep from time/types.ts" exists in history; `time/types.ts` currently re-exports nothing.
- §3.3–§3.5: handleAnimationFrame sequence, render gate, dirty-cleared-before-`onFrame` (`:124-125`), `frameIndex` increment after return (`:135`), polling condition, decision table (all five rows), `start()` unconditional dirty, coalescing, reentrancy analysis of §3.5 (re-derived: a clock mutation inside `onFrame` fires the subscription synchronously with the handle cleared, requesting the next frame before `frameIndex += 1` at line 135; the single-handle guard absorbs the post-callback reschedule; the extra wakeup renders nothing when paused and not dirty — the Interpretation is sound).
- §3.6: single production consumer (`Engine.ts:125`), uniform mapping (`Engine.ts:53-59`), `ticksDue` repetition with identical environment (`PipelineRuntime.ts:704-716`), `subscribeFrame` notification with the original `FrameInfo` (`Engine.ts:330-332`), Fps and SpeedLab and adapter seams (`Fps.tsx:24-41,71-87`, `Readout.tsx:44-59`, `Scene.tsx:133-141`, `adapter.ts:11-12,89-116`).
- §3.7–§3.8: lifecycle transitions and disposal detachment; no `try/catch` in the scheduler; exception consequences (frameIndex frozen, reschedule skipped, dirty already cleared); clock arithmetic cannot throw.
- §4: units table; normalization (`Number.isFinite(Infinity) === false` fallback); `tickCount ≠ floor(elapsed/interval)` after spill; counter semantics table; null/paused/zero-speed distinctions; lifecycle defaults (all consumer citations checked).
- §5 T1–T6 and non-defect observations: all confirmed, including `stop()` leaving `dirty` set, `FROZEN_CLOCK_STEP` never mutated, and same-timestamp zero delta (`Clock.test.ts:44-50`). Severity ratings are plausible; T1 High matches engine.md F1 and react-facade R1's High.
- §6: test inventories match both files exactly (including `Engine.test.ts:65,87,333` as the three direct `clock: null` constructions and `:323-353` proving no frames before `start()`); the missing-coverage list is accurate (no combined-queue, exception-path, idle-delta, mid-loop-pause, mid-accumulator-interval-change, or throwing-`requestFrame` tests exist).
- §7: inside-glaze table and external table verified against the current files (automa `Experiment.tsx:24,68`, `Controls.tsx:16-28,51,67,95`; randomart `Experiment.tsx:11`, `PlaybackControls.tsx:12-30`, `ArtworkActions.tsx:33`, `Scene.tsx:47-67`; art-canvas cobweb/guilloché/folded-space/shader-drawing/equalizer citations all match; fracture `clock={null}` at `:16` and `:39`); `apps/playground` has no direct time import; the §7.3 exclusion (`packages/ui/src/scenarios/workbench/Scene.tsx:116` `speedVal` is unrelated local state) checks out.

---

## Part 3 — Contradictions and cross-report consistency

| #   | Reports                                                          | Subject                                                                   | Resolution                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | scene-input §10 vs engine.md F1                                  | Whether a frame-**listener** exception skips `pointer.endFrame()`         | scene-input says yes; engine.md F1 says endFrame has already happened. **Code supports engine.md** (`Engine.ts:328` precedes `330-332`). Apply SC-1. Resolved by code.                                                                                                                                                                                                                                                                                                |
| C2  | time.md §3.8/T1 vs verification-react-engine VE-3 (engine.md F1) | Recovery paths after a scheduler stall                                    | Both reports under-approximate (time.md adds a non-functional `start()`). **Code supports VE-3's version.** Apply TC-1. Resolved by code.                                                                                                                                                                                                                                                                                                                             |
| C3  | uPointerPosition.md lines 111-114 vs scene-input §4.3            | Pointer→UV formula                                                        | The uPointerPosition.md formula block is typographically corrupted (`+`/`*` rendered as `-`), but its own landscape expansion (lines 115-117) uses the correct signs, and scene-input §4.3 restates the correct formula, which re-derives algebraically. **Code/tests support scene-input §4.3.** uPointerPosition.md must stay unchanged; the reconciler should record the corruption in `index.md` so later readers do not copy the broken block. Resolved by code. |
| C4  | scene-input vs time.md                                           | Pointer-event coalescing, invalidation-on-input, previous-position timing | No contradiction: both describe single-handle coalescing (`FrameScheduler.ts:22,90-95`) and post-render `endFrame` consistently, and both match the code. Confirmed consistent.                                                                                                                                                                                                                                                                                       |
| C5  | scene-input S4 vs engine.md F7                                   | View-controls-drive-a-different-view defect                               | Same finding, duplicate identifiers. No factual conflict; the reconciler should merge (both citations verified).                                                                                                                                                                                                                                                                                                                                                      |
| C6  | scene-input S10 / react-facade                                   | Provider-recreation resetting default controllers                         | Consistent: `GlazeProvider.tsx:17-27` memo rebuilds defaults when any override identity changes; `GlazeCanvas.tsx:70` deps recreate the Engine. Ownership assigned to the React facade in both. No conflict.                                                                                                                                                                                                                                                          |
| C7  | time.md §4.4/§10 vs engine.md F6                                 | `Engine.reset()` leaves clock/`frameIndex` alone                          | Consistent and code-supported (`Engine.ts:159-164` calls only `runtime.reset()`; `Clock.reset()` reachable only from scenario controls).                                                                                                                                                                                                                                                                                                                              |
| C8  | time.md §10 note about scenarios.md                              | "scenarios.md should not describe tick drops (T2)"                        | Flag carried for Step 8: no current scenario reaches the combined-backlog condition (verified: no scenario issues `step()` during a running-clock backlog).                                                                                                                                                                                                                                                                                                           |

No contradiction was found between scene-input.md and time.md themselves, nor with uPointerPosition.md's substantive claims (full DOM→scene→uniform path, centered y-up scene convention, ranges, DPR independence, no smoothing, coalescing, "previous rendered frame" timing, Equalizer portrait defect — all re-confirmed here).

---

## Part 4 — Confirmed defects (deduplicated, by proposed severity)

Severity labels are the reports' proposals, re-endorsed here as interpretations unless noted.

**High**

- **T1 = engine F1 = react R1.** A frame exception stops scheduler rescheduling; stalled animation, frozen `frameIndex`, no routed diagnostic. (time.md §3.8/T1; recovery wording needs TC-1.)

**Medium**

- **S1.** Terminal pointer events gated on `button === 0` with no pointer identity; drawing has no capture; disposal leaves external pointer state. Amplified by SC-4 (no `touch-action`: touch drags routinely end in `pointercancel`, making the stuck-pressed path the norm for touch input).
- **S2.** Shared pointer/pan state has no pointer-ID or primary-pointer policy.
- **S3.** Stored scene coordinates not reprojected after resize/scroll without a new pointer event.
- **S4 = engine F7.** View controls can mutate a view other than the rendered one.
- **S5.** `View.maxZoom` unvalidated → zoom/center corruption (`0`/negative/`NaN`).
- **S6.** Equalizer scene→UV conversion wrong in portrait (and its y term wrong in landscape, unused).
- **S9.** DPR-only changes leave `uResolution` stale (no dedicated trigger; `ResizeObserver` does not fire).
- **S10 (React-owned).** Provider recreation resets default `Pointer`/`View` and recreates the Engine.

**Low**

- **T2.** Combined scheduled + manual ticks above the cap are silently dropped, not deferred.
- **T3.** Presentation delta unbounded after idle → `uFrameDelta`/`iTimeDelta` spike, `iFrameRate` collapse, bogus FPS sample.
- **T4.** Cap overflow discards the retained sub-tick remainder.
- **T5.** Clock listeners have no error isolation; live-`Set` iteration.
- **T6.** Clock time base is an unenforced convention (`advance` public, `scheduler.clock` public readonly).
- **S7.** Unbind/disposal does not release active pan capture; no `lostpointercapture` listener.
- **S8.** Invalid `zoomFactor` silently accepted; wheel magnitude/`deltaMode` ignored.
- **SC-4 (new, from this verification).** No `touch-action` on canvas/stage → touch pan/zoom/drawing non-functional and `pointercancel` routine. Proposed Low as a standalone entry (it overlaps S1's Medium impact; the reconciler may fold it into S1 or keep it separate with the evidence above).

---

## Part 5 — Required corrections (precise replacements)

1. **scene-input.md §10, first bullet** → apply SC-1's replacement sentence (frame-listener exceptions do not skip `endFrame()`; cite `Engine.ts:320-328`).
2. **scene-input.md §2.1** → extend the smoke-test citation to `publicExports.test.ts:3-18` and `:33-53` (SC-2).
3. **scene-input.md §4.1, drawing-buffer row** → re-cite or annotate the origin/axis cells per SC-3.
4. **scene-input.md §7.1** → add the frame-listener unsubscribe test (`Engine.test.ts:355-371`) to the covered list (SC-5).
5. **scene-input.md §5 and/or §7** → add the missing `touch-action` topic with the SC-4 evidence; optionally extend S1's interpretation to reference it, and add an author question ("should the canvas set `touch-action: none`, and is touch input in scope at all?").
6. **time.md §3.8 point 3 and T1** → apply TC-1's replacement wording (drop `start()` as a recovery path; add clock-notification recovery), aligning with verification-react-engine VE-3.
7. **time.md §8** → citation `docs/GLOSSARY.md:62-104` (TC-2).
8. **time.md §2.2/T5** → optionally "nine components (eleven subscriptions)" (TC-3).

---

## Part 6 — Unresolved author-only questions

Carried forward from both reports (still unresolved after verification), plus one new:

1. Is the input domain intentionally mouse/single-pointer only? Desired primary-pointer/pointer-ID/multi-touch policy? (scene-input Q1–Q2)
2. Should `pointercancel`/`pointerleave` release unconditionally, and should drawing use capture? (scene-input Q2)
3. Should resize/scroll reproject stored pointer coordinates? (scene-input Q3)
4. Is the neutral `(0,0)` pre-presence pointer intentional? (scene-input Q4)
5. Should `View` validate `maxZoom`/later mutations, and `zoomFactor` at the binding boundary? (scene-input Q5)
6. Is a `CameraControls` view override that differs from the rendered view a supported feature? (scene-input Q6)
7. Should wheel input consider magnitude/`deltaMode`? (scene-input Q7)
8. Is the Equalizer conversion correction scheduled; shared GLSL helper or `uPointerUv`? (scene-input Q8)
9. Should Engine disposal reset external controller state? (scene-input Q9)
10. Should the combined cap drop explicitly requested manual ticks (T2)? (time Q1)
11. Is discarding the accumulator remainder on overflow (T4) intended? (time Q2)
12. Should the presentation delta be clamped after idle (T3), and to what? (time Q3)
13. Should `tickCount` count delivered or due ticks? (time Q4)
14. Is `Clock.advance` internal-to-the-scheduler API (T6)? (time Q5)
15. Should the scheduler catch `onFrame` exceptions? (time Q6)
16. Should Engine expose pause-without-dispose (`stop()`)? (time Q7 / engine F11)
17. Is one shared `Clock` across several canvases supported? (time Q8 / react R4)
18. **New:** should the canvas (or stage) set `touch-action: none` so pointer pan/drawing works on touch — or is touch explicitly out of scope? (from SC-4)

---

## Part 7 — Checklist for the final reconciler

1. Apply the eight corrections in Part 5 to `scene-input.md` and `time.md` only; re-check each against source before editing (all line numbers in this report were verified against the current tree).
2. Merge the defect register: T1≡engine F1≡react R1; S4≡engine F7; S10 → react-facade; keep T2–T6, S1–S3, S5–S9; decide SC-4's placement (standalone Low or folded into S1) and record the decision in `index.md`.
3. Record in `index.md` that uPointerPosition.md's formula block (its lines 111-114) is typographically corrupted and that the authoritative formula is scene-input §4.3 (C3), without editing uPointerPosition.md.
4. Carry the eighteen author-only questions into `index.md`, deduplicated.
5. For Step 8's cross-report pass: check whether scenarios.md heeds time.md §10's note about T2 (C8), and whether engine.md/react-facade.md wording of F1/R1 recovery was already corrected per VE-3.
6. Preserve `uPointerPosition.md` byte-for-byte; confirm this step wrote only `verification-scene-time.md`.
7. Keep formulas fenced and `Verified in code` / `Interpretation` distinctions intact when applying corrections.

---

## Completion statement

Every material claim of `scene-input.md` and `time.md` was checked against current source, tests, and fresh repository searches; coordinate and time/tick formulas were independently re-derived for landscape, portrait, square, and zero-size viewports, and for fractional-tick, cap, backlog, manual-step, pause, zero-speed, null-clock, and backwards-timestamp cases. Findings: 1 Incorrect (partial), 3 Imprecise (one material, two minor), 1 Missing material topic, 1 minor omission — all with precise corrections above. Everything else was Confirmed. `uPointerPosition.md` was not modified; no other file was written or changed; no artifact-generating command was run.
