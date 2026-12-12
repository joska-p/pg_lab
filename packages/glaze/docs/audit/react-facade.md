# Glaze React facade audit

## Scope and evidence

This audit covers every file in `packages/glaze/src/react/**`, `packages/glaze/src/core/engine/EngineStore.ts`, their direct tests, and repository call sites needed to establish actual usage. Core `Engine`, scheduler, input, and pipeline code are read only at the React boundary; their full behavior is audited separately in [the Engine audit](./engine.md).

This is a **static audit**: source and tests were read, but no test, browser, or GPU program was run. Line citations refer to the current working tree.

- **Verified** means directly established by source, a test, or a repository call site.
- **Interpretation** means an inferred consequence, risk, or design judgment; it is not a claim about the author's intent.
- **RAF** below means `requestAnimationFrame`. A **controller** is a mutable, React-independent object such as `Clock`, `View`, `Pointer`, or `Uniforms`.

## 1. Purpose, in simple terms

The React facade connects declarative React components to Glaze's imperative canvas runtime:

1. `GlazeProvider` creates or accepts shared controllers and owns one `EngineStore`.
2. `GlazeCanvas` creates, starts, resizes, publishes, and disposes one `Engine` for its DOM canvas.
3. Hooks expose those stable controller objects and the currently published Engine to nearby controls.
4. `CameraControls` attaches pointer/wheel camera interactions when an Engine becomes available.
5. `Fps` turns Engine frame notifications into a throttled React readout.

Only stable object references pass through provider context; per-frame values do not become provider state (`packages/glaze/src/react/GlazeProvider.tsx:11-15`). The canvas, not the provider, owns each Engine (`packages/glaze/src/react/GlazeCanvas.tsx:11-14`). Controllers outlive an individual Engine only while the provider preserves their identities.

## 2. Public API and actual repository examples

### 2.1 Package surface

**Verified.** The package exposes component subpaths through `./react/*`, a special `./react/hooks` module, and `./core/engine/*`, which includes `EngineStore` (`packages/glaze/package.json:6-15`). The public-export smoke test imports all four components, all seven hook functions, and `EngineStore` through package paths (`packages/glaze/src/tests/publicExports.test.ts:1-2,18-30,33-68`).

| Export           | Contract                                                                                                                                    | Actual repository example                                                                                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GlazeProvider`  | Optional `view`, `pointer`, `clock`, and `uniforms` overrides plus children (`packages/glaze/src/react/types.ts:38-44`).                    | Automa supplies a stable custom clock and uniform store (`packages/automa/src/Experiment.tsx:24,29-38,67-76`).                                                                                                                                |
| `GlazeCanvas`    | Required pipeline; optional `frameUniforms`, `onError`, `className`, and `style` (`packages/glaze/src/react/types.ts:46-56`).               | Shadertoy supplies an adapter pipeline, frame callback, initialization-error display, and explicit canvas style (`packages/glaze/src/scenarios/shadertoy/Scene.tsx:18-28`).                                                                   |
| `CameraControls` | Optional view override, pan/zoom switches, mouse button, and zoom factor (`packages/glaze/src/react/CameraControls.tsx:22-41`).             | Both Fracture experiments enable pan and zoom on their provider view (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13,15-29`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:22-31,38-52`). |
| `Fps`            | Optional class/style, update interval in milliseconds, and smoothing factor (`packages/glaze/src/react/Fps.tsx:7-14,102-113`).              | Automa renders the default readout with only positioning/opacity style (`packages/automa/src/components/Controls.tsx:93-96`).                                                                                                                 |
| `EngineStore`    | One nullable Engine reference with stable `get`/`subscribe`, plus `publish`/`clear` (`packages/glaze/src/core/engine/EngineStore.ts:8-42`). | Constructed once per provider and used by Canvas/hooks (`packages/glaze/src/react/GlazeProvider.tsx:27-31`, `packages/glaze/src/react/GlazeCanvas.tsx:18-19,56,66`). No direct external-package construction was found.                       |

`CameraControlsProps` and `FpsProps` are exported from their component modules. `GlazeProviderProps`, `GlazeCanvasProps`, `GlazeControllers`, and `GlazeContextValue` live in `types.ts` (`packages/glaze/src/react/types.ts:16-56`), whose package-subpath limitation is discussed in R10.

### 2.2 Hooks

All hooks require a surrounding `GlazeProvider`; the common context guard throws otherwise (`packages/glaze/src/react/hooks.ts:11-23`). Consequently, `GlazeCanvas`, `CameraControls`, and `Fps` also require that provider because they call these hooks (`packages/glaze/src/react/GlazeCanvas.tsx:18-19`, `packages/glaze/src/react/CameraControls.tsx:42-44`, `packages/glaze/src/react/Fps.tsx:43-45`).

| Hook                    | Verified behavior                                                                                                 | Actual repository example                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useGlazeControllers()` | Returns the complete controller bundle, including nullable members (`packages/glaze/src/react/hooks.ts:25-28`).   | Used internally by Canvas and CameraControls; no external-package direct call was found.                                                                    |
| `useView()`             | Returns `View`; throws if that controller is disabled (`packages/glaze/src/react/hooks.ts:30-42`).                | Fracture reads and resets zoom through the shared view (`packages/fracture/src/experiments/mandelbroot-naive/Controls.tsx:7-20`).                           |
| `usePointer()`          | Returns `Pointer`; throws if disabled (`packages/glaze/src/react/hooks.ts:44-47`).                                | Equalizer subscribes to and displays scene coordinates (`packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20,48-50`).                          |
| `useClock()`            | Returns `Clock`; throws if disabled (`packages/glaze/src/react/hooks.ts:49-51`).                                  | Randomart playback toggles and resets its supplied clock (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:9-29`).                       |
| `useUniforms()`         | Returns the always-present `Uniforms` object (`packages/glaze/src/react/hooks.ts:53-56`).                         | Automa updates brush/grid uniforms imperatively (`packages/automa/src/components/Controls.tsx:16-18,32-40`).                                                |
| `useEngineStore()`      | Returns the provider's raw store; documented as internal-adapter API (`packages/glaze/src/react/hooks.ts:58-64`). | Used by Canvas and `useEngine`; no external-package direct call was found.                                                                                  |
| `useEngine()`           | Subscribes with `useSyncExternalStore` and returns Engine or `null` (`packages/glaze/src/react/hooks.ts:66-73`).  | Perturbation Fracture waits for an Engine before uploading orbit data (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:44-54,97-105`). |

`GlazeContext` is also exported from the public hooks module (`packages/glaze/src/react/hooks.ts:15`), although no direct consumer outside the facade was found. The private `useFps` function is not exported (`packages/glaze/src/react/Fps.tsx:43-96`).

The hooks do **not** subscribe React to every view, pointer, clock, or uniform mutation. Consumers subscribe narrowly themselves, normally with `useSyncExternalStore`; for example, Automa subscribes to `clock.isPaused`, while Equalizer subscribes to `pointer.position` (`packages/automa/src/components/Controls.tsx:16-20`, `packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20`).

## 3. Full internal data and control flow

### 3.1 Provider creation and updates

**Verified.** On creation, the provider memoizes a controller bundle and a separate, permanently stable `EngineStore` (`packages/glaze/src/react/GlazeProvider.tsx:17-31`). Each controller prop has three source-level states:

| Prop value            | `view`              | `pointer`           | `clock`             | `uniforms`                              |
| --------------------- | ------------------- | ------------------- | ------------------- | --------------------------------------- |
| Omitted / `undefined` | `new View()`        | `new Pointer()`     | `new Clock()`       | `new Uniforms()`                        |
| Supplied instance     | That exact instance | That exact instance | That exact instance | That exact instance                     |
| `null`                | Disabled            | Disabled            | Disabled            | Not allowed by the TypeScript prop type |

The selection expressions are at `packages/glaze/src/react/GlazeProvider.tsx:18-25`, and the public types are at `packages/glaze/src/react/types.ts:32-44`. At runtime, `uniforms={null}` would also select a default because of `??`, but `null` is outside its declared TypeScript contract (`packages/glaze/src/react/GlazeProvider.tsx:23`, `packages/glaze/src/react/types.ts:42`).

The default objects start as follows:

- `View`: center `(0, 0)`, zoom `1`, unbounded maximum zoom unless configured (`packages/glaze/src/core/view/View.ts:3-4,18-30`).
- `Pointer`: current and previous positions `(0, 0)`, not pressed (`packages/glaze/src/core/pointer/Pointer.ts:4,15-19`).
- `Clock`: tick interval `1/60` second, speed `1`, not paused, elapsed time/ticks zero (`packages/glaze/src/core/time/Clock.ts:23-24,43-61`).
- `Uniforms`: empty unless initial values are supplied (`packages/glaze/src/core/pipeline/Uniforms.ts:15-23`).

If any override identity changes, the entire memoized bundle is recreated. Every `undefined` member therefore receives a fresh default, while supplied instances and `null` values are copied into the new bundle (`packages/glaze/src/react/GlazeProvider.tsx:18-26`). The context value changes with that bundle; the EngineStore does not (`packages/glaze/src/react/GlazeProvider.tsx:27-31`). R5 covers the resulting lifecycle effects.

### 3.2 Canvas commit, construction, publication, and start

`GlazeCanvas` first renders a real `<canvas>` with its ref and visual props (`packages/glaze/src/react/GlazeCanvas.tsx:72-77`). Its two callback refs are initialized during render and refreshed on every committed render by a layout effect (`packages/glaze/src/react/GlazeCanvas.tsx:20-27`). This makes the latest `frameUniforms` and `onError` available before the passive Engine effect runs.

The passive effect then performs this exact sequence (`packages/glaze/src/react/GlazeCanvas.tsx:29-70`):

```text
read canvas ref
  -> try new Engine(canvas, pipeline, current controllers, stable frameUniforms wrapper)
       catch: normalize to Error -> latest onError(error), or rethrow -> stop setup
  -> engineStore.publish(engine)
  -> new ResizeObserver(() => engine.resize())
  -> observer.observe(canvas)
  -> engine.start()
  -> return cleanup
```

Construction errors preserve existing `Error` instances; other thrown values become `new Error(String(value))`. The normalized error goes to the latest handler or is rethrown when no handler exists (`packages/glaze/src/react/GlazeCanvas.tsx:7-9,46-53`).

The Engine wrapper passed at construction always reads `frameUniformsRef.current`; changing callback identity therefore does not recreate Engine (`packages/glaze/src/react/GlazeCanvas.tsx:22-27,37-45,70`). Conversely, changes to `pipeline`, `uniforms`, `clock`, `view`, or `pointer` do rerun the effect because they are dependencies (`packages/glaze/src/react/GlazeCanvas.tsx:70`). React cleanup runs before the replacement setup:

```text
engineStore.clear()
  -> resizeObserver.disconnect()
  -> engine.dispose()
  -> construct/publish/observe/start the replacement
```

That cleanup order is at `packages/glaze/src/react/GlazeCanvas.tsx:65-69`. Publication notifies store subscribers before observer creation and before `engine.start()` (`packages/glaze/src/react/GlazeCanvas.tsx:56-63`). Thus “available through `useEngine`” means constructed and published, not a separate public “first frame completed” state.

### 3.3 Resize and disposal

Engine construction synchronously reads the canvas CSS rectangle and DPR before acquiring WebGL; subsequent observer callbacks call `engine.resize()` (`packages/glaze/src/core/engine/Engine.ts:38-50,97-105`, `packages/glaze/src/react/GlazeCanvas.tsx:58-61`). The sizing formula is:

```text
dpr = globalThis.devicePixelRatio || 1
canvas.width  = max(1, round(cssRect.width  * dpr))
canvas.height = max(1, round(cssRect.height * dpr))
```

`resize()` invalidates only when those physical dimensions change (`packages/glaze/src/core/engine/Engine.ts:143-150`). The observer belongs to React and is disconnected during cleanup; Engine disposal then cancels scheduling, detaches input, clears frame listeners, and releases pipeline resources (`packages/glaze/src/react/GlazeCanvas.tsx:65-69`, `packages/glaze/src/core/engine/Engine.ts:268-283`). External controllers are not disposed.

### 3.4 Per-frame callback path

On each rendered frame, Engine builds a copied `FrameContext`, creates standard uniforms, invokes the stable React wrapper, and spreads callback values over the standard environment (`packages/glaze/src/core/engine/Engine.ts:319-356`). At the facade boundary, the data path is:

```text
Clock / View / Pointer / canvas dimensions
  -> Engine FrameContext snapshot
  -> frameUniformsRef.current?.(context)
  -> { ...standardEnvironment, ...callbackResult }
  -> PipelineRuntime.render(...)
  -> Engine frame listeners
  -> Fps and other subscribers
```

The callback runs once per rendered frame and its values override same-named built-ins, as documented in the prop contract (`packages/glaze/src/react/types.ts:48-53`, `packages/glaze/src/core/engine/Engine.ts:320-326`). The provider and context do not participate in this per-frame path. The latest-callback test verifies revision `1` then `2` without changing Engine identity (`packages/glaze/src/react/GlazeCanvas.test.tsx:130-165`); R3 explains the paused-clock invalidation gap not covered by that test.

### 3.5 EngineStore and hook delivery

`EngineStore` starts at `null`. `publish(engine)` stores a different Engine and notifies listeners; publishing the same identity is a no-op. `clear()` stores `null` and notifies only if an Engine was present (`packages/glaze/src/core/engine/EngineStore.ts:9,21-35`). `get` and `subscribe` are stable arrow-function properties, making them suitable for `useSyncExternalStore` (`packages/glaze/src/core/engine/EngineStore.ts:12-19`, `packages/glaze/src/react/hooks.ts:70-73`). The server snapshot is the same `get` function, so it is `null` before client effects publish anything.

Listeners are a `Set`; unsubscribing deletes the listener, and notification iterates that set without error isolation (`packages/glaze/src/core/engine/EngineStore.ts:10,14-19,37-41`). Store transitions are tested, including suppression of redundant notifications and unsubscription (`packages/glaze/src/core/engine/EngineStore.test.ts:22-41`).

### 3.6 CameraControls

`CameraControls` chooses `viewProp ?? contextView`, subscribes to Engine availability, and renders no DOM (`packages/glaze/src/react/CameraControls.tsx:42-44,58`). When both Engine and view are non-null, its effect calls `engine.bindViewControls` and returns the unbind function (`packages/glaze/src/react/CameraControls.tsx:46-56`). A changed Engine, view, or option cleans up the old binding before installing the new one.

Core defaults are pan enabled, zoom enabled, DOM button `1` (middle mouse), and zoom factor `1.1` (`packages/glaze/src/core/engine/Engine.ts:14-22,180-194`). Each nonzero wheel event applies one sign-based multiplicative step, ignoring magnitude:

```text
factor = deltaY < 0 ? zoomFactor : 1 / zoomFactor
nextZoom = min(currentZoom * factor, maxZoom)
```

Pan converts client-pixel deltas to scene units using half the smaller CSS canvas side, then divides translation by current zoom (`packages/glaze/src/core/engine/Engine.ts:217-248`, `packages/glaze/src/core/view/coordinates.ts:47-65`, `packages/glaze/src/core/view/View.ts:45-55`). Full interaction math and input ownership remain in the Engine audit.

### 3.7 Fps sampling and display

`Fps` waits for `useEngine`, clears its readout when Engine identity changes, and subscribes to rendered-frame notifications (`packages/glaze/src/react/Fps.tsx:43-55,80-93`). Only positive frame deltas produce samples (`packages/glaze/src/react/Fps.tsx:24-32`). For rendered frame `n`:

```text
rawFps[n] = 1 / frame.deltaSeconds[n]
          = 1000 / max(0, timestampMilliseconds[n] - previousRenderedTimestampMilliseconds)
          (for sampled frames, where deltaSeconds > 0)

a = min(1, max(0, smoothing))
smoothedFps[n] = rawFps[n]                                      when previous smoothed value is 0
smoothedFps[n] = previous * (1 - a) + rawFps[n] * a             otherwise

displayedFps = round(smoothedFps[n])
```

The first rendered frame has `deltaSeconds = 0`, so it produces no sample (`packages/glaze/src/core/time/FrameScheduler.ts:138-148`, `packages/glaze/src/react/Fps.tsx:28-31`). The timestamp and smoothing calculations are implemented at `packages/glaze/src/react/Fps.tsx:28-40,80-85`.

React display updates are throttled when:

```text
frame.timestampMilliseconds - lastUpdateTimestampMilliseconds >= updateIntervalMs
```

`lastUpdateTimestampMilliseconds` starts at `0` for each Engine/effect setup (`packages/glaze/src/react/Fps.tsx:47-48,60-61,82-85`). After each measurable sample, a real browser timer is scheduled with:

```text
idleTimeoutMs = max(1000, 4 * updateIntervalMs)
```

On timeout, both the smoothed reference and displayed value become zero; effect cleanup clears the timer and unsubscribes (`packages/glaze/src/react/Fps.tsx:16-22,62-78,86-92`). Consequently, Fps measures **rendered presentation rate**, not simulation tick rate and not raw RAF callback rate. With a paused/null clock, isolated invalidated frames can produce very low samples before the idle timer returns the display to zero. The value is an exponential average of instantaneous reciprocals, not `frame count / elapsed window`; those measures differ under variable frame durations.

## 4. Conventions, defaults, units, and lifecycle

### 4.1 React and ownership conventions

- **Nearest provider, not nearest canvas:** hooks read the nearest provider context. The single store in that provider is the source for `useEngine` (`packages/glaze/src/react/GlazeProvider.tsx:27-33`, `packages/glaze/src/react/hooks.ts:62-73`). The `useEngine` JSDoc's “nearest `<GlazeCanvas>`” wording is therefore misleading in a multi-canvas provider (`packages/glaze/src/react/hooks.ts:66-72`).
- **Stable identities are configuration:** pipeline/controller identity changes recreate Engine; callback identity changes do not (`packages/glaze/src/react/GlazeCanvas.tsx:22-27,70`).
- **Mutation bypasses React rendering:** controller mutations notify their own subscribers. React consumers must subscribe if they need a changed readout (`packages/glaze/src/core/time/Clock.ts:92-97,226-230`, `packages/glaze/src/core/pipeline/Uniforms.ts:29-34,40-50`).
- **Disabled nullable hooks fail loudly:** `useView`, `usePointer`, and `useClock` throw on `null`, while `CameraControls` deliberately becomes inactive when its selected view is null (`packages/glaze/src/react/hooks.ts:30-51`, `packages/glaze/src/react/CameraControls.tsx:44,46-49`).
- **One terminal Engine lifecycle:** constructed, published, started, then cleared/disconnected/disposed. There is no React suspend/resume operation; pausing is a Clock concern (`packages/glaze/src/react/GlazeCanvas.tsx:35-69`).

### 4.2 Units

| Value                                              | Unit/convention                                                                                                                                    |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canvas CSS rectangle                               | CSS pixels from `getBoundingClientRect()` (`packages/glaze/src/core/engine/Engine.ts:38-42`).                                                      |
| `canvas.width/height`, `FrameContext.width/height` | Drawing-buffer physical pixels after DPR scaling (`packages/glaze/src/core/engine/Engine.ts:38-50,335-340`).                                       |
| `FrameContext.timestampMilliseconds`               | RAF timestamp in milliseconds (`packages/glaze/src/core/time/types.ts:3-9`).                                                                       |
| `FrameContext.deltaSeconds`                        | Unscaled real seconds between rendered frames, first frame zero (`packages/glaze/src/core/time/FrameScheduler.ts:117-148`).                        |
| `FrameContext.elapsedSeconds`                      | Simulated clock seconds; frozen at zero with `clock: null` (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,97-109`).                          |
| `Fps.updateIntervalMs`, idle timeout               | Milliseconds; defaults are `250` and `max(1000, 4 * interval)` (`packages/glaze/src/react/Fps.tsx:10-21,102`).                                     |
| `Fps.smoothing`                                    | Dimensionless exponential factor, clamped to `[0, 1]`; default `0.1`, `1` means no smoothing (`packages/glaze/src/react/Fps.tsx:12-13,35-40,102`). |
| Camera zoom factor                                 | Dimensionless multiplier per nonzero wheel event; default `1.1` (`packages/glaze/src/core/engine/Engine.ts:14-15,185-213`).                        |
| Pointer/camera scene units                         | Centered, y-up units normalized by half the smaller CSS side; not drawing-buffer pixels (`packages/glaze/src/core/view/coordinates.ts:3-18`).      |

With `view: null`, built-in `uViewCenter/uViewZoom` are absent. With `pointer: null`, pointer-controller subscriptions and built-in pointer uniforms are absent. With `clock: null`, time is frozen but the initial frame and later invalidated frames still render (`packages/glaze/src/core/engine/Engine.ts:53-76,285-317`, `packages/glaze/src/core/time/FrameScheduler.ts:100-115`). Null clock therefore means **render on demand**, not “never render.”

### 4.3 Default canvas style

The default is exactly `{ display: 'block', width: '100%', height: '100%' }`. A supplied `style` replaces, rather than merges with, that object (`packages/glaze/src/react/GlazeCanvas.tsx:72-77`). The internal Conway, Fractal, post-process, Shadertoy, and SpeedLab scenes explicitly repeat those same defaults (`packages/glaze/src/scenarios/conway/Scene.tsx:65-69`, `packages/glaze/src/scenarios/speedlab/Scene.tsx:143-150`).

### 4.4 StrictMode

**Verified in code.** The Canvas effect has a complete normal cleanup: clear publication, disconnect observer, dispose Engine (`packages/glaze/src/react/GlazeCanvas.tsx:65-69`). The Glaze app and playground mount under `StrictMode`, as do the standalone Automa, Art Canvas, Fracture, and Randomart entry points (`packages/glaze/src/main.ts:11-17`, `apps/playground/src/main.tsx:10-18`, `packages/automa/src/main.ts:11-17`, `packages/art-canvas/src/main.ts:11-17`, `packages/fracture/src/main.ts:11-17`, `packages/randomart-ui/src/main.ts:11-17`).

**Interpretation from React's development effect replay.** One mount performs construct/publish/start, then clear/disconnect/dispose, then a second construct/publish/start. The first scheduled RAF is cancelled by disposal, so the normal steady state has one live Engine, one observer, and one scheduler—not duplicate loops. Store subscribers can observe `Engine -> null -> new Engine`, frame indices restart, and pipeline initialization runs for the replacement Engine. A persistent initialization failure can invoke `onError` once per replayed setup. None of the direct React tests wraps its harness in `StrictMode`; the tests use plain `render(...)` (`packages/glaze/src/react/GlazeCanvas.test.tsx:76-93`, `packages/glaze/src/react/Fps.test.tsx:25-30`).

## 5. Pitfalls, limitations, and defects

Severity reflects likely consumer impact if the path is exercised. It does not assert author intent.

### R1 — High: `onError` covers Engine initialization only; frame failures bypass it

**Verified.** The `try/catch` surrounds only `new Engine(...)` (`packages/glaze/src/react/GlazeCanvas.tsx:35-54`). Publication, observer setup, `engine.start()`, observer callbacks, and all later RAF work are outside it (`packages/glaze/src/react/GlazeCanvas.tsx:56-68`). Engine calls `frameUniforms`, renders, and notifies listeners without routing exceptions to React (`packages/glaze/src/core/engine/Engine.ts:319-333`). The direct React test covers only missing WebGL2 during construction (`packages/glaze/src/react/GlazeCanvas.test.tsx:115-128`).

**Verified.** With no handler, a construction error is normalized and rethrown; with a handler, setup returns without publishing an Engine (`packages/glaze/src/react/GlazeCanvas.tsx:46-54`). If the handler itself throws, that exception propagates.

**Interpretation.** A consumer can reasonably read `onError` as a general canvas error channel, but a throwing frame callback, duplicate uniform, pipeline render error, FPS listener, or resize callback will be an uncaught asynchronous/synchronous error outside that channel. As established by Engine audit F1, a frame exception can also prevent normal rescheduling. This is the highest-priority facade defect because current internal scenes display `onError` messages as their canvas error UI but cannot display these later failures (`packages/glaze/src/scenarios/shadertoy/Scene.tsx:19-46`).

### R2 — Medium: post-construction setup failures can leave a published, undisposed Engine

**Verified.** After construction succeeds, `engineStore.publish`, `new ResizeObserver`, `observe`, and `engine.start` execute before the effect returns its cleanup, and none is inside the constructor `try/catch` (`packages/glaze/src/react/GlazeCanvas.tsx:35-69`). For example, a missing/throwing `ResizeObserver` implementation or a throwing RAF call from `start()` exits setup after Engine has been constructed and published, with no cleanup closure returned. The tests stub both APIs but do not exercise their failure paths (`packages/glaze/src/tests/reactCanvas.ts:33-47`, `packages/glaze/src/tests/animationFrames.ts:7-15`).

**Interpretation.** Such a setup failure can retain DOM/GPU resources, scheduling, and a store reference even when React handles the effect error. Setup should either be covered by rollback/error policy or explicitly guarantee these operations cannot fail.

### R3 — Medium: changing `frameUniforms` does not invalidate a paused/null-clock render

**Verified.** The layout effect rewrites the two callback refs (`onErrorRef` and `frameUniformsRef`) and performs no invalidation (`packages/glaze/src/react/GlazeCanvas.tsx:22-27`). Neither callback identity appears in the Engine effect dependencies (`packages/glaze/src/react/GlazeCanvas.tsx:70`). With a paused or null clock, the scheduler sleeps after dirty work is consumed until invalidation/manual-step activity (`packages/glaze/src/core/time/FrameScheduler.ts:84-115`). The latest-callback test uses the provider's default running Clock and manually runs the next frame, so it proves freshness but not invalidation (`packages/glaze/src/react/GlazeCanvas.test.tsx:130-165`, `packages/glaze/src/react/GlazeProvider.tsx:22`).

**Direct answer.** The **next** rendered frame uses the latest callback without recreating Engine, but changing only `frameUniforms` does **not** cause that next frame to exist when the clock is paused/null. Replacing the callback with `undefined` has the same limitation. A running clock hides the issue because it renders continuously.

**Interpretation.** Callback-driven visual state can remain stale indefinitely after a prop update in on-demand scenes. Randomart currently recreates its adapter pipeline together with its callback, which forces Engine recreation and avoids this specific callback-only path (`packages/randomart-ui/src/components/Scene.tsx:47-67`). Shadertoy's paused reset demonstrates the required explicit invalidation pattern for external callback-owned state (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`).

### R4 — Medium: one provider store cannot safely represent multiple canvases

**Verified.** Each provider owns exactly one nullable Engine slot (`packages/glaze/src/react/GlazeProvider.tsx:27-31`, `packages/glaze/src/core/engine/EngineStore.ts:9`). Every Canvas under that provider publishes into the same slot, and every Canvas cleanup calls unconditional `clear()` rather than `clear(ownedEngine)` (`packages/glaze/src/react/GlazeCanvas.tsx:56,65-68`, `packages/glaze/src/core/engine/EngineStore.ts:29-35`).

**Verified consequence.** If Canvas A publishes Engine A and Canvas B publishes Engine B, B overwrites A. If A then unmounts or reconfigures, A's cleanup clears the store even though B is still live. A later publish by any canvas can overwrite the slot again. `useEngine`, `Fps`, and `CameraControls` all follow that one slot (`packages/glaze/src/react/hooks.ts:70-73`, `packages/glaze/src/react/Fps.tsx:43-55`, `packages/glaze/src/react/CameraControls.tsx:42-50`).

**Interpretation.** Multi-canvas use can produce null controls beside a live canvas, attach controls to the wrong Engine, and reset FPS on unrelated transitions. Either one canvas per provider must be an explicit/enforced contract, or publication needs identity-aware ownership/keying. Every current production call site found uses one Canvas per provider, so this is latent rather than an existing experiment failure.

### R5 — Medium: changing one override reconstructs unrelated default controllers and the Engine

**Verified.** The four defaults are created inside one `useMemo` whose dependency list contains all four overrides (`packages/glaze/src/react/GlazeProvider.tsx:18-26`). Therefore changing only `uniforms` creates fresh default View, Pointer, and Clock objects wherever those props are omitted. The stability test covers rerenders with unchanged dependencies only (`packages/glaze/src/react/hooks.test.tsx:49-68`). Any changed controller also reruns the Canvas effect, disposes the old Engine, and starts a new one (`packages/glaze/src/react/GlazeCanvas.tsx:65-70`).

**Verified actual exposure.** Four Art Canvas experiments construct a new `Uniforms` when their store-backed parameters change (`packages/art-canvas/src/experiments/cobweb/Experiment.tsx:12-17`, `packages/art-canvas/src/experiments/guilloche/Experiment.tsx:23-45`, `packages/art-canvas/src/experiments/equalizer/Experiment.tsx:12-19`, `packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:22-42`). In particular:

- Cobweb omits `clock`, so a gap update creates a fresh default Clock as well as a new Uniforms/Engine (`packages/art-canvas/src/experiments/cobweb/Experiment.tsx:12-17`).
- Equalizer omits `view` and `pointer`, so parameter updates recreate those controllers; its readout subscribes to whichever Pointer the provider currently exposes (`packages/art-canvas/src/experiments/equalizer/Experiment.tsx:12-19`, `packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20`).
- Shader Drawing omits `view`, so a parameter update creates a fresh center-0/zoom-1 View and rebinds `CameraControls` to it (`packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:22-42,50`).

**Interpretation.** Routine slider updates can reset unrelated camera/pointer/time state and recreate GPU resources/frame history. The new Uniforms already forces Engine recreation in these consumers; bundling default construction adds the unrelated controller resets. Independently memoizing defaults, or documenting atomic-bundle replacement as intentional, would remove the ambiguity.

### R6 — Medium: a CameraControls view override can drive a different camera from the rendered one

**Verified.** `CameraControls` prefers its explicit view, but Canvas always receives the provider view (`packages/glaze/src/react/CameraControls.tsx:42-55`, `packages/glaze/src/react/GlazeCanvas.tsx:18,37-45`). Engine subscribes/snapshots only its constructor view (`packages/glaze/src/core/engine/Engine.ts:107-110,285-292,340-342`). The override test verifies that the explicit view zooms and the provider view remains unchanged (`packages/glaze/src/react/CameraControls.test.tsx:83-106`).

**Interpretation.** If those identities differ, interactions mutate the override without changing this Engine's `uViewCenter/uViewZoom` or triggering its view subscription. The control can appear alive while the rendered camera remains static, especially with a paused/null clock. This is the React-facing form of Engine audit F7. No external production call site uses the override; all use the provider view.

### R7 — Low: Fps can remain blank after a one-shot render, and its first update gate uses absolute RAF time

**Verified.** The first frame has zero delta and is ignored; idle timeout scheduling exists only inside the positive-delta sample callback (`packages/glaze/src/react/Fps.tsx:28-31,80-87`, `packages/glaze/src/core/time/FrameScheduler.ts:138-148`). A null/paused-clock Engine that renders exactly once therefore leaves Fps at its initial `null`, not `0 fps`. The component comment says “until the engine has produced a frame,” while the implementation and test require a **measurable** frame (`packages/glaze/src/react/Fps.tsx:98-106`, `packages/glaze/src/react/Fps.test.tsx:49-59`).

**Verified.** The initial update comparison uses `timestampMilliseconds - 0 >= updateIntervalMs` (`packages/glaze/src/react/Fps.tsx:47-48,60-61,82-85`). If the first measurable frame's RAF timestamp is below the interval, display remains null until either a qualifying timestamp arrives or the idle timer fires and displays `0 fps`; if the timestamp is already large, the first measurable sample displays immediately. Existing tests start at timestamp `1000`, so they exercise only the latter case (`packages/glaze/src/react/Fps.test.tsx:50-58`).

**Interpretation.** These are debug-readout edge inconsistencies rather than rendering defects. A one-shot scene arguably should show `0 fps` after an idle timeout, and initial throttling is easier to reason about relative to subscription/first-sample time.

### R8 — Low: Fps numeric props are documented but not validated

**Verified.** `smoothing` is clamped, but `NaN` passes through the min/max calculation as `NaN`; `updateIntervalMs` has no finite/nonnegative validation (`packages/glaze/src/react/Fps.tsx:35-40,77,82,102-103`). A negative interval makes every measurable sample pass the update comparison. A `NaN` interval never satisfies the `>=` comparison, and `NaN` smoothing contaminates smoothing after the first sample.

**Interpretation.** Invalid debug props fail silently or yield a missing/`NaN fps` readout instead of a clear configuration error. Defaults and all current production call sites are valid; only tests override them, with `250` and `1` (`packages/glaze/src/react/Fps.test.tsx:16-21`).

### R9 — Low: custom canvas style silently removes default sizing

**Verified.** `style={style ?? defaultStyle}` is replacement, not merging (`packages/glaze/src/react/GlazeCanvas.tsx:72-77`). A caller supplying only `position`, for example, also loses `display: block` and `width/height: 100%`.

**Interpretation.** This can unexpectedly change layout and drawing-buffer dimensions. It may be an intentional escape hatch, but merge-versus-replace semantics should be explicit. No external call site supplies Canvas class/style; internal scenes repeat the full defaults.

### R10 — Low: shared React prop/context types have no public package subpath

**Verified.** `GlazeProviderProps`, `GlazeCanvasProps`, `GlazeControllers`, and `GlazeContextValue` are exported only from `src/react/types.ts` (`packages/glaze/src/react/types.ts:16-56`). The `./react/*` export maps to `./src/react/*.tsx`, with a separate mapping only for `hooks.ts`; there is no mapping for `types.ts` (`packages/glaze/package.json:6-15`). The public export smoke test checks runtime components/hooks, not these types (`packages/glaze/src/tests/publicExports.test.ts:18-30,52-68`).

**Interpretation.** Consumers can use inferred component/hook signatures but cannot directly import these named types through a declared package subpath. This is a limitation only if those interfaces are intended as public API.

## 6. Tests and missing coverage

### 6.1 Existing direct coverage

- **Canvas:** publish/clear on mount/unmount, DPR resize, initialization error with and without `onError`, and latest frame callback without Engine recreation (`packages/glaze/src/react/GlazeCanvas.test.tsx:76-182`).
- **Provider/hooks:** default creation and stability across unchanged rerenders, explicit/null controllers, disabled-controller errors, and outside-provider error (`packages/glaze/src/react/hooks.test.tsx:48-115`).
- **CameraControls:** provider-view pan/zoom, explicit-view precedence, and both interactions disabled (`packages/glaze/src/react/CameraControls.test.tsx:37-148`).
- **Fps:** blank first frame, measurable second frame, throttling, idle zero, and clearing after Engine disappearance (`packages/glaze/src/react/Fps.test.tsx:49-98`).
- **EngineStore:** stable methods, publish/clear snapshots, effective-transition notification counts, and unsubscribe (`packages/glaze/src/core/engine/EngineStore.test.ts:6-42`).
- **Public exports:** runtime import smoke coverage (`packages/glaze/src/tests/publicExports.test.ts:33-69`).

The browser tests use mocked WebGL, manually driven RAF, and a manually triggered ResizeObserver (`packages/glaze/src/tests/reactCanvas.ts:8-59`, `packages/glaze/src/tests/animationFrames.ts:3-31`). They establish control flow, not real browser/GPU timing or rendering.

### 6.2 Missing facade-level coverage

The following paths are not asserted directly:

1. StrictMode setup/cleanup replay, exactly one surviving RAF/observer/Engine, and duplicate initialization-error reporting.
2. Pipeline or controller identity replacement, including disposal, re-publication order, and preservation/reset of controller state.
3. Changing one provider override while other controllers are defaulted—the actual R5 transition.
4. Multiple canvases under one provider and identity-safe cleanup.
5. `frameUniforms` identity changes with paused and null clocks, including removal of the callback.
6. Latest `onError` identity, non-`Error` thrown values, throwing handlers, observer/start failures, resize failures, and RAF `frameUniforms`/pipeline/listener failures.
7. Camera option changes, unmount cleanup, absent/null view, Engine replacement, active-drag cleanup, and render invalidation for an override different from the provider view.
8. Fps smoothing values other than `1`, clamping, invalid numeric props, the `4 * interval` idle branch, first RAF timestamps below the update interval, one-shot rendering, and direct Engine-A-to-Engine-B replacement.
9. EngineStore listener exceptions/reentrancy and multi-owner publication policy.
10. Canvas custom style/class behavior and public type-subpath resolution.

These are coverage observations, not claims that every untested path is defective.

## 7. Exhaustive usages in other packages

A repository-wide static import/call-site search found **nine external `GlazeProvider`/`GlazeCanvas` experiment compositions**, all with one Canvas per provider. This section lists every external facade usage, including indirect Fps and camera usage. Name-only matches in unrelated rendering systems are excluded.

| Package / experiment                   | Provider and Canvas                                                                                                                                                                                                             | Camera, hooks, and Fps                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Automa**                             | Custom clock/uniforms, default view/pointer: `packages/automa/src/Experiment.tsx:24,29-38,67-76`. Canvas: `packages/automa/src/components/Scene.tsx:12-16,66`.                                                                  | Camera: `packages/automa/src/Experiment.tsx:74`. `useClock/useEngine/useUniforms`: `packages/automa/src/components/Controls.tsx:16-18`; reset at `:46-48`; uniform updates at `:32-40`; Fps at `:95`.                                                                                                                                            |
| **Fracture — naive Mandelbrot**        | Custom view, `pointer={null}`, `clock={null}`, default uniforms: `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13-17`. Canvas: `packages/fracture/src/experiments/mandelbroot-naive/Scene.tsx:17-18`.     | Camera: `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:27`. `useView`: `packages/fracture/src/experiments/mandelbroot-naive/Controls.tsx:7-12`; Fps at `:21`.                                                                                                                                                               |
| **Fracture — perturbation Mandelbrot** | Custom view/uniforms, null pointer/clock: `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:22-40`. Canvas: `packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:116`.                  | Camera: `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:50`. `useEngine/useUniforms/useView`: `packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:44-47`; upload/subscription at `:49-114`. `useView` and Fps also at `packages/fracture/src/experiments/mandelbroot-pertubation/Controls.tsx:11-21`. |
| **Randomart UI**                       | Supplied initially paused Clock, default view/pointer/uniforms: `packages/randomart-ui/src/Experiment.tsx:9-18`. Canvas and latest adapter callback: `packages/randomart-ui/src/components/Scene.tsx:47-67`.                    | No CameraControls or Fps. `useClock` in playback: `packages/randomart-ui/src/components/controls/PlaybackControls.tsx:9-29`; `useClock` for export time: `packages/randomart-ui/src/components/controls/ArtworkActions.tsx:11-15,29-39`.                                                                                                         |
| **Art Canvas — Cobweb**                | New parameter Uniforms, null pointer/view, default Clock: `packages/art-canvas/src/experiments/cobweb/Experiment.tsx:12-17`. Canvas: `packages/art-canvas/src/experiments/cobweb/Scene.tsx:17-18`.                              | `useClock`: `packages/art-canvas/src/experiments/cobweb/Controls.tsx:9-16`; Fps at `:31`. No CameraControls.                                                                                                                                                                                                                                     |
| **Art Canvas — Guilloché**             | Supplied Clock and new parameter Uniforms, null pointer/view: `packages/art-canvas/src/experiments/guilloche/Experiment.tsx:23-45`. Canvas: `packages/art-canvas/src/experiments/guilloche/Scene.tsx:18-22`.                    | `useClock`: `packages/art-canvas/src/experiments/guilloche/Controls.tsx:35-36`; Fps at `:97`. No CameraControls.                                                                                                                                                                                                                                 |
| **Art Canvas — Folded Space**          | Supplied Clock, null pointer/view, default Uniforms: `packages/art-canvas/src/experiments/folded-space/Experiment.tsx:12-16`. Canvas: `packages/art-canvas/src/experiments/folded-space/Scene.tsx:17-18`.                       | `useClock`: `packages/art-canvas/src/experiments/folded-space/Controls.tsx:6-8`; Fps at `:15`. No CameraControls.                                                                                                                                                                                                                                |
| **Art Canvas — Equalizer**             | Null Clock and new parameter Uniforms, default view/pointer: `packages/art-canvas/src/experiments/equalizer/Experiment.tsx:12-19`. Canvas: `packages/art-canvas/src/experiments/equalizer/Scene.tsx:18-22`.                     | `usePointer`: `packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20`; readout at `:48-50`. No CameraControls or Fps.                                                                                                                                                                                                                 |
| **Art Canvas — Shader Drawing**        | Supplied Clock and new parameter Uniforms, null pointer, default view: `packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:22-42`. Canvas: `packages/art-canvas/src/experiments/shader-drawing/Scene.tsx:18-22`. | Camera: `packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:50`. `useClock`: `packages/art-canvas/src/experiments/shader-drawing/Controls.tsx:30-31`; Fps at `:87`.                                                                                                                                                               |

Additional absence checks across packages outside `packages/glaze`:

- No direct `useGlazeControllers`, `useEngineStore`, `GlazeContext`, or `EngineStore` consumer was found.
- No external `GlazeCanvas.onError`, Canvas `className`/`style`, `CameraControls.view`, custom `panButton`/`zoomFactor`, or custom Fps interval/smoothing call site was found.
- Randomart is the sole external `frameUniforms` consumer (`packages/randomart-ui/src/components/Scene.tsx:61-67`).
- The seven external Fps consumers are Automa, both Fracture experiments, Cobweb, Guilloché, Folded Space, and Shader Drawing; the four external CameraControls consumers are Automa, both Fracture experiments, and Shader Drawing, as cited above.
- `apps/playground` mounts experiments under StrictMode but has no direct Glaze React import (`apps/playground/src/main.tsx:10-18`).

## 8. Glossary proposals

The current glossary defines uniforms, frame environment, pointer, and view but not React ownership/availability or presentation-FPS terminology (`docs/GLOSSARY.md:119-135`). Proposed additions or clarifications:

- **React facade**: The provider/canvas/hooks/control adapters that connect stable React-owned references to the imperative Engine lifecycle.
- **Controller override**: Tri-state provider configuration: `undefined` creates/uses a default, an instance is shared verbatim, and `null` disables view/pointer/clock. Uniforms has only default/instance states in its declared type.
- **Engine availability**: Whether the provider's EngineStore currently contains a constructed canvas Engine; distinct from “started” and “first frame rendered.”
- **Canvas ownership**: The Canvas component's responsibility for Engine construction, publication, observation, start, and disposal. If multi-canvas remains unsupported, add **one canvas per provider** as an explicit invariant.
- **Initialization error**: A synchronous Engine-construction failure reported through `GlazeCanvas.onError`; currently distinct from setup, resize, and frame errors.
- **Latest callback ref**: A stable imperative wrapper that reads the newest committed React callback without recreating Engine; it does not itself invalidate rendering.
- **Presentation FPS**: An exponentially smoothed reciprocal of real time between rendered frames; distinct from simulation tick rate and a windowed frame-count average.
- **Render on demand**: Scheduler behavior with a paused/null clock in which rendering occurs after invalidation or manual steps rather than continuously.

## 9. Author-only policy questions

1. Is exactly one `GlazeCanvas` per `GlazeProvider` intended? If so, should it be documented and guarded, or should EngineStore support identity-aware/multiple owners?
2. Is `GlazeCanvas.onError` deliberately initialization-only? Should it also cover observer/start failures, resize failures, frame callbacks, pipeline errors, and frame listeners?
3. Should a `frameUniforms` identity change automatically invalidate a paused/null-clock Engine, or is explicit consumer invalidation part of the API contract?
4. Should unspecified default controllers retain identity when a different provider override changes, or is atomic replacement of the whole controller bundle intentional?
5. Is full Engine recreation on pipeline/controller identity change the intended update contract? Which state—pipeline init resources, frame index, FPS history—should consumers expect to reset?
6. Is `CameraControls.view` intended to support a different view from the Engine-rendered provider view? If not, should identity be enforced or the override also drive rendering/invalidation?
7. Should Fps show `0 fps` after a single one-shot frame, and should initial display throttling be relative to subscription rather than absolute RAF time? Is instantaneous-reciprocal EMA the desired metric versus a windowed frame count?
8. Should Fps reject or repair non-finite/negative update intervals and non-finite smoothing values?
9. Should custom Canvas style merge with default block/full-size style or intentionally replace it?
10. Are the shared React prop/context interfaces intended to be directly importable public types?

## 10. Cross-domain checks for the other audits

- **Engine/time errors:** Reconcile React R1/R2 with Engine F1. Decide whether frame exceptions stop scheduling deliberately, how they are reported, and whether a later invalidation can recover the loop.
- **Paused/null-clock invalidation:** Time audit should confirm the exact wake-up contract for Clock pause/play/reset/manual step and callback-owned state. React R3 shows why Shadertoy explicitly calls `engine.invalidate()` after adapter reset (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`).
- **Pipeline recreation:** Provider/controller/pipeline identity changes construct a new PipelineRuntime. Confirm expected init-pass re-execution, GPU resource deletion/reallocation, and persistent-state loss across React recreation; `Engine.reset()` is not the same operation.
- **Input/camera identity:** Engine audit F7 and React R6 are the same override mismatch seen from two layers. Input audit should also verify active pointer-capture release when CameraControls unbinds during a drag and when Engine disposes.
- **Store versus disposal:** Normal Canvas cleanup clears the store before disposing Engine (`packages/glaze/src/react/GlazeCanvas.tsx:65-69`). Engine audit should retain its warning that previously captured Engine references can still exist after `useEngine` returns null, including `subscribeFrame` after disposal.
- **Resize/DPR:** React observes element size only. Engine audit F3 owns the DPR-only change limitation; React R2 additionally needs an observer-construction/callback error policy.
- **Fps versus frame semantics:** Time audit should confirm that `deltaSeconds` remains real, unscaled time between **rendered** frames. Changing it to clock-scaled time or RAF-request cadence would invalidate the formulas and consumer meaning documented here.
