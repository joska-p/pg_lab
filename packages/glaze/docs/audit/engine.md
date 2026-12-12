# Glaze Engine audit

## Scope and evidence

This audit covers `packages/glaze/src/core/engine/Engine.ts`, `packages/glaze/src/core/engine/types.ts`, and their direct tests. React adapters, `EngineStore`, coordinate conversion, input dispatch, time, and pipeline internals have separate auditors; they are read here only where needed to establish the Engine's contracts and effects.

This is a **static audit**: source and tests were read, but no test, browser, or GPU program was run. Line citations refer to the current working tree.

- **Verified** means directly established by source, a test, or a repository call site.
- **Interpretation** means an inferred consequence, risk, or design judgment; it is not a claim about the author's intent.

## 1. Purpose, in simple terms

`Engine` connects one mounted HTML canvas to everything needed to draw it:

1. it creates the WebGL2 pipeline runtime;
2. it listens to shared view, pointer, uniform, and clock controllers;
3. it decides, through `FrameScheduler`, when another frame is needed;
4. it takes a per-frame snapshot and turns it into standard shader uniforms;
5. it runs the pipeline, advances pointer history, and notifies frame listeners;
6. it owns canvas input bindings and GPU-runtime cleanup.

The class JSDoc states the same ownership boundary: canvas runtime, pipeline execution, scheduling, input wiring, and controller-invalidation subscriptions (`packages/glaze/src/core/engine/Engine.ts:78-81`). The React canvas is the only production code that directly constructs an `Engine`; ordinary experiments normally meet it indirectly through `<GlazeCanvas>` and `useEngine` (`packages/glaze/src/react/GlazeCanvas.tsx:29-45`, `packages/glaze/src/react/hooks.ts:66-73`).

The Engine does **not** own the meaning of simulation time, pass execution, coordinate math, or controller storage. Those belong to the scheduler/clock, pipeline, coordinate helpers, and controllers respectively.

## 2. Public API and actual repository examples

### 2.1 Exported surface

The package export wildcard exposes `@repo/glaze/core/engine/Engine` and `@repo/glaze/core/engine/types` (`packages/glaze/package.json:6-15`). The public-export smoke test imports `Engine` through the package path (`packages/glaze/src/tests/publicExports.test.ts:1-2,33-51`).

`Engine.ts` exports:

- `ViewControlsOptions`: optional `enablePan`, `enableZoom`, `panButton`, and `zoomFactor` (`packages/glaze/src/core/engine/Engine.ts:17-22`);
- `EngineOptions`: required canvas, pipeline, uniforms, clock, view, and pointer, plus optional `frameUniforms` (`packages/glaze/src/core/engine/Engine.ts:24-32`);
- `Engine`: the runtime facade (`packages/glaze/src/core/engine/Engine.ts:82-95`).

`types.ts` exports `FrameContext`, which extends `FrameInfo` with canvas dimensions and nullable view/pointer snapshots (`packages/glaze/src/core/engine/types.ts:1-17`).

All non-optional controller options must be supplied explicitly when using core directly. `null` disables clock, view, or pointer behavior; the uniforms object is always required. React supplies defaults for these controllers in `GlazeProvider` (`packages/glaze/src/react/GlazeProvider.tsx:17-27`).

### 2.2 Methods

| API                                       | Verified behavior                                                                                                                                                                                                    | Actual repository example                                                                                                                                                                                               |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new Engine(options)`                     | Resizes the buffer, gets WebGL2, creates input/runtime/scheduler, then binds controllers (`packages/glaze/src/core/engine/Engine.ts:97-134`).                                                                        | `GlazeCanvas` is the sole production constructor call (`packages/glaze/src/react/GlazeCanvas.tsx:35-45`). Direct construction otherwise appears in `packages/glaze/src/core/engine/Engine.test.ts:54-70,78-92,323-336`. |
| `canvas`                                  | Public readonly reference to the supplied canvas (`packages/glaze/src/core/engine/Engine.ts:82-84,107`).                                                                                                             | No consumer outside `Engine.ts` was found.                                                                                                                                                                              |
| `start()`                                 | Starts scheduling; no-op after disposal (`packages/glaze/src/core/engine/Engine.ts:136-141`). Scheduler start is idempotent (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`).                                | Called once after React publishes and observes the canvas (`packages/glaze/src/react/GlazeCanvas.tsx:56-63`).                                                                                                           |
| `resize()`                                | Re-reads CSS size and DPR; invalidates only if physical dimensions changed (`packages/glaze/src/core/engine/Engine.ts:143-150`).                                                                                     | React's `ResizeObserver` callback (`packages/glaze/src/react/GlazeCanvas.tsx:58-61`).                                                                                                                                   |
| `invalidate()`                            | Marks the scheduler dirty and asks for a frame (`packages/glaze/src/core/engine/Engine.ts:152-157`).                                                                                                                 | Shadertoy reset explicitly invalidates while paused (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`).                                                                                                      |
| `reset()`                                 | Delegates to `PipelineRuntime.reset()` (`packages/glaze/src/core/engine/Engine.ts:159-164`). It re-arms init passes; it is not a global state reset (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:601-608`). | Conway and Automa reset their simulation (`packages/glaze/src/scenarios/conway/Controls.tsx:32-34`, `packages/automa/src/components/Controls.tsx:46-48`).                                                               |
| `subscribeFrame(listener)`                | Adds a listener and returns an unsubscriber (`packages/glaze/src/core/engine/Engine.ts:166-171`). Listeners run after rendering (`packages/glaze/src/core/engine/Engine.ts:326-332`).                                | FPS sampling and SpeedLab readout (`packages/glaze/src/react/Fps.tsx:24-32`, `packages/glaze/src/scenarios/speedlab/Readout.tsx:36-60`).                                                                                |
| `uploadResource(id, data, width, height)` | Delegates an RG float upload to the pipeline (`packages/glaze/src/core/engine/Engine.ts:173-178`).                                                                                                                   | Perturbation Mandelbrot uploads its CPU reference orbit (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:97-105`).                                                                                 |
| `bindViewControls(view, options?)`        | Installs wheel zoom and/or pointer-drag pan and returns an unbind function (`packages/glaze/src/core/engine/Engine.ts:180-266`).                                                                                     | `<CameraControls>` installs it in an effect (`packages/glaze/src/react/CameraControls.tsx:42-56`).                                                                                                                      |
| `dispose()`                               | Idempotently unsubscribes controllers, clears frame listeners, detaches input, stops scheduling, and releases pipeline resources (`packages/glaze/src/core/engine/Engine.ts:268-283`).                               | React cleanup after store clearing and observer disconnection (`packages/glaze/src/react/GlazeCanvas.tsx:65-69`).                                                                                                       |

There is no public `stop()`, synchronous `render()`, `isDisposed`, context-loss recovery, or core error callback. The underlying scheduler has `stop()`, but Engine does not expose it (`packages/glaze/src/core/time/FrameScheduler.ts:66-72`).

### 2.3 `FrameContext` and concrete consumers

A callback receives one fresh context per rendered frame. Its fields are:

| Field                   | Source and meaning                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `timestampMilliseconds` | Animation-frame timestamp in milliseconds (`packages/glaze/src/core/time/types.ts:3-9`).                                                                                                                 |
| `deltaSeconds`          | Unscaled seconds between rendered frames, first frame `0` (`packages/glaze/src/core/time/FrameScheduler.ts:117-148`).                                                                                    |
| `elapsedSeconds`        | Clock-controlled simulated seconds; frozen at `0` with `clock: null` (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,97-109`).                                                                      |
| `ticksDue`              | Number of simulation ticks for tick-cadence passes in this presentation frame (`packages/glaze/src/core/time/FrameScheduler.ts:100-109`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-716`). |
| `frameIndex`            | Zero-based rendered-frame index (`packages/glaze/src/core/time/FrameScheduler.ts:26,127-135`).                                                                                                           |
| `width`, `height`       | `canvas.width` and `canvas.height`, in drawing-buffer pixels (`packages/glaze/src/core/engine/Engine.ts:335-340`).                                                                                       |
| `view`                  | Copied center and zoom, or `null` (`packages/glaze/src/core/engine/Engine.ts:340-342`).                                                                                                                  |
| `pointer`               | Copied current position, previous-frame position, and pressed flag, or `null` (`packages/glaze/src/core/engine/Engine.ts:343-355`).                                                                      |

Actual callback examples are:

- SpeedLab derives wall-clock elapsed seconds and a tick flash from the same context (`packages/glaze/src/scenarios/speedlab/Scene.tsx:126-147`);
- the Shadertoy adapter maps it to `iResolution`, `iTime`, `iTimeDelta`, `iFrameRate`, `iFrame`, and `iDate` (`packages/glaze/src/core/shadertoy/adapter.ts:89-116`);
- Randomart passes that adapter callback to its canvas (`packages/randomart-ui/src/components/Scene.tsx:47-67`).

The Engine test verifies a DPR-2 snapshot of `400 × 200`, copied view/pointer values, and one callback invocation per frame (`packages/glaze/src/core/engine/Engine.test.ts:94-150`).

## 3. Full internal data and control flow

### 3.1 Construction and failure cleanup

The constructor order is significant (`packages/glaze/src/core/engine/Engine.ts:97-134`):

1. `syncCanvasDrawingBuffer()` reads the canvas CSS rectangle and current DPR and writes `canvas.width`/`height` if needed (`packages/glaze/src/core/engine/Engine.ts:38-51,100`).
2. `canvas.getContext('webgl2')` is called once. A null context throws `Unable to initialize a WebGL2 context.` (`packages/glaze/src/core/engine/Engine.ts:102-105`).
3. Engine stores the canvas/controllers/callback and constructs `InputManager`, which immediately attaches DOM listeners (`packages/glaze/src/core/engine/Engine.ts:107-112`, `packages/glaze/src/core/input/InputManager.ts:48-61`).
4. Inside a `try`, it constructs `PipelineRuntime`, then `FrameScheduler`. Runtime invalidations call `this.scheduler.invalidate()` (`packages/glaze/src/core/engine/Engine.ts:113-126`).
5. If runtime or scheduler construction throws, an already-created runtime is disposed and input listeners are removed before rethrowing (`packages/glaze/src/core/engine/Engine.ts:127-131`). Pipeline compilation also cleans up its own allocated GPU resources (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:576-595`).
6. Only after both exist does Engine subscribe to view and pointer controllers (`packages/glaze/src/core/engine/Engine.ts:133-134,285-317`).

The initial canvas resize is not rolled back if construction fails, and Engine does not force WebGL context loss during cleanup. Controllers are supplied from outside and are not disposed by Engine.

### 3.2 Controller subscriptions and invalidation sources

| Source                | Path to the next frame                                                                                                                                                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public `invalidate()` | Marks scheduler dirty (`packages/glaze/src/core/engine/Engine.ts:152-157`).                                                                                                                                                                                                |
| View mutation         | Constructor-view subscription invalidates (`packages/glaze/src/core/engine/Engine.ts:285-292`).                                                                                                                                                                            |
| Pointer mutation      | Pointer subscription invalidates; DOM handlers mutate that same pointer (`packages/glaze/src/core/engine/Engine.ts:294-315`).                                                                                                                                              |
| Uniform mutation      | `PipelineRuntime` subscribes to `Uniforms.onChange` and forwards invalidation (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:592-595`). `Uniforms.set(..., { notify: false })` deliberately does not notify (`packages/glaze/src/core/pipeline/Uniforms.ts:29-34`). |
| Reset or data upload  | Pipeline calls its invalidation callback after re-arming init or a successful upload (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:601-608,647-657`).                                                                                                              |
| Resize                | Engine invalidates only when target buffer dimensions differ (`packages/glaze/src/core/engine/Engine.ts:143-150`).                                                                                                                                                         |
| Clock                 | Scheduler subscribes to clock changes. A running clock keeps presentation continuous; pending manual steps wake a paused clock (`packages/glaze/src/core/time/FrameScheduler.ts:30-45,84-95`).                                                                             |
| `start()`             | Scheduler sets its initial dirty flag and requests the first animation frame (`packages/glaze/src/core/time/FrameScheduler.ts:25,57-64`).                                                                                                                                  |

Multiple invalidations before one animation frame coalesce because only one animation-frame handle is kept (`packages/glaze/src/core/time/FrameScheduler.ts:22,90-95`). Invalidation does not start a stopped scheduler: `scheduleNextFrame()` returns unless it is running (`packages/glaze/src/core/time/FrameScheduler.ts:90-95`).

### 3.3 Scheduler-to-Engine sequence

For each requested animation frame, the scheduler (`packages/glaze/src/core/time/FrameScheduler.ts:97-135`):

1. clears its stored handle;
2. advances the clock, or uses the frozen `{ ticksDue: 0, elapsedSeconds: 0 }` step;
3. renders if dirty, ticks are due, or clock time is running;
4. computes presentation delta and clears dirty **before** calling Engine, so invalidation during rendering is preserved;
5. calls `Engine.renderFrame(frame)`;
6. increments `frameIndex` only after Engine returns;
7. requests another frame if dirty, clock-running, or pending-step state requires it.

With a null clock, the first `start()` frame renders and then the scheduler sleeps until invalidation. This behavior is explicitly tested (`packages/glaze/src/core/time/FrameScheduler.test.ts:36-73`). With a running clock, presentation continues even on frames with zero ticks (`packages/glaze/src/core/time/FrameScheduler.test.ts:75-117`).

### 3.4 Frame snapshot and environment merge

`Engine.renderFrame()` performs the following operations in order (`packages/glaze/src/core/engine/Engine.ts:319-333`):

1. `buildFrameContext(frame)` spreads the frame record, reads current canvas dimensions, and copies every controller leaf value into new objects (`packages/glaze/src/core/engine/Engine.ts:335-357`).
2. `createFrameEnvironment(context)` creates standard uniforms from that snapshot, not directly from controllers (`packages/glaze/src/core/engine/Engine.ts:53-76`).
3. `frameUniforms?.(context)` is called once, and its result is spread **over** the standard environment (`packages/glaze/src/core/engine/Engine.ts:320-324`). React documents this override order (`packages/glaze/src/react/types.ts:46-53`).
4. `runtime.render(frame.ticksDue, environment)` executes the pipeline. The tick count expression reads the original `FrameInfo`, while `context.ticksDue` is identical by construction because the context spreads that frame; the callback cannot change either value (`packages/glaze/src/core/engine/Engine.ts:326,335-357`).
5. Only after a successful pipeline return, `pointer.endFrame()` makes current pointer position the previous position for the next frame (`packages/glaze/src/core/engine/Engine.ts:327-328`, `packages/glaze/src/core/pointer/Pointer.ts:58-64`).
6. Frame listeners receive the original `FrameInfo`, not the full `FrameContext` or environment (`packages/glaze/src/core/engine/Engine.ts:330-332`).

Equivalent merge pseudocode is:

```text
environment = {
    ...standardEnvironmentFrom(snapshot),
    ...experimentFrameUniforms(snapshot)
}
```

Thus a callback can replace even `uResolution`, `uTime`, or pointer/view built-ins for that frame. The persistent `Uniforms` store is separate and cannot legally contain any key present in the final environment; `PipelineRuntime.render()` throws on such a duplicate before drawing (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:610-622`).

### 3.5 `PipelineRuntime.render()` boundary

The runtime receives one environment for the whole presentation frame. It (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:610-636`):

1. rejects environment/store name duplicates;
2. binds the common vertex array;
3. on the first frame or after reset, runs every init pass in declaration order;
4. makes a second pass over the declaration list, running each frame pass once and each tick pass `ticksDue` times;
5. unbinds the vertex array/framebuffer and disables blending.

Init passes therefore all run before frame/tick passes, regardless of interleaving in the declaration array (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:696-717`). The same environment values are reused for every pass and every repeated tick; there is no per-tick time or tick-index update in Engine.

For each draw, persistent uniforms upload first, environment uniforms second, and sampler-unit bindings last; only active program uniforms are written (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:517-545`). Screen passes use `gl.drawingBufferWidth/Height`; resource passes use the resource's fixed dimensions (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:743-753`).

### 3.6 Reset

`Engine.reset()` only delegates to `PipelineRuntime.reset()`. That method sets `needsInit = true` and invalidates (`packages/glaze/src/core/engine/Engine.ts:159-164`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:601-608`).

On the next rendered frame, init passes run again, followed by the normal frame passes and any ticks due. Reset does **not** itself:

- reset clock time, tick count, frame index, or frame delta;
- reset view or pointer;
- clear persistent uniforms or callback-owned state;
- clear targets that have no init pass;
- restore an uploaded RG32F data resource;
- suppress the current frame's brush/frame/tick passes.

Conway and Automa have a seed init pass targeting their state texture, so their reset buttons reseed the simulation (`packages/glaze/src/scenarios/conway/Scene.tsx:22-36`, `packages/automa/src/components/Scene.tsx:26-40`). Shadertoy instead resets its clock and adapter separately, then invalidates (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`). Pipeline-level reset/invalidation ordering is tested directly (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:143-180`).

### 3.7 Resource upload

`uploadResource` adds no Engine-side validation or queuing; it synchronously delegates (`packages/glaze/src/core/engine/Engine.ts:173-178`). At pipeline level:

- the ID must identify an `rg32f` data resource, not a normal target resource;
- `data` is a `Float32Array` of interleaved RG pairs;
- the upload reallocates the texture at the supplied width and height;
- a successful upload invalidates; an unknown/non-data resource or wrong data length throws (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:337-347,647-657`).

The required length is:

```text
data.length = width * height * 2
```

The Fracture consumer relies on reallocating texture height as orbit capacity changes and allocates two floats per texel (`packages/fracture/src/experiments/mandelbroot-pertubation/referenceOrbit.ts:75-78`). Pipeline tests cover valid upload, invalid length, non-data rejection, and invalidation (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:298-342`).

### 3.8 DPR resize

Both construction and explicit `resize()` use (`packages/glaze/src/core/engine/Engine.ts:38-50`):

```text
dpr = globalThis.devicePixelRatio || 1
targetWidth  = max(1, round(cssRect.width  * dpr))
targetHeight = max(1, round(cssRect.height * dpr))
```

The CSS rectangle comes from `canvas.getBoundingClientRect()`. If both attributes already match, no writes and no invalidation occur. Otherwise both attributes are assigned and one invalidation is requested (`packages/glaze/src/core/engine/Engine.ts:38-50,143-150`).

This changes the canvas drawing buffer, not pipeline resource declarations. Core Engine installs no observer; React owns a `ResizeObserver` and calls `resize()` (`packages/glaze/src/react/GlazeCanvas.tsx:58-62`). DPR is sampled only during these calls, not subscribed to independently.

### 3.9 Disposal

`dispose()` sets `disposed = true` before cleanup and returns immediately on subsequent calls (`packages/glaze/src/core/engine/Engine.ts:268-283`). It then:

1. unsubscribes constructor-bound view/pointer listeners and pointer DOM handlers;
2. clears frame listeners;
3. detaches all canvas input listeners and clears all input subscribers, including view-control bindings;
4. cancels pending animation work and unsubscribes the clock;
5. unsubscribes uniforms and deletes pipeline GPU resources.

InputManager, scheduler, and runtime each implement their respective cleanup (`packages/glaze/src/core/input/InputManager.ts:63-71,108-116`, `packages/glaze/src/core/time/FrameScheduler.ts:74-82`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:638-645,786-799`).

After disposal, `start`, `resize`, `invalidate`, `reset`, and `uploadResource` are silent no-ops; `bindViewControls` returns an empty cleanup (`packages/glaze/src/core/engine/Engine.ts:136-183`). Engine does not dispose the external clock/view/pointer/uniform objects, remove the canvas, or disconnect React's observer; the React owner handles the latter (`packages/glaze/src/react/GlazeCanvas.tsx:65-69`).

## 4. Conventions and contracts

### 4.1 Units, sizes, and coordinate systems

- **CSS pixel**: a layout pixel from `getBoundingClientRect()`.
- **Drawing-buffer pixel**: a physical canvas pixel stored in `canvas.width/height`; DPR maps CSS size to this size.
- **DPR (device pixel ratio)**: browser-provided physical/CSS pixel ratio.
- **Scene coordinates**: centered, y-up coordinates normalized by half the smaller CSS side; this is not UV space (`packages/glaze/src/core/view/coordinates.ts:3-18`).
- **Frame context**: the copied data record for one frame, before conversion to shader uniforms (`packages/glaze/src/core/engine/types.ts:4-17`).
- **Frame environment**: the standard plus callback-provided uniforms for one render (`docs/GLOSSARY.md:119-126`).

Pointer conversion in Engine reads client coordinates and the current CSS rectangle on each event (`packages/glaze/src/core/engine/Engine.ts:34-36,300-308`). For nonzero CSS dimensions (`packages/glaze/src/core/view/coordinates.ts:8-17,20-45`):

```text
halfScale = min(rect.width, rect.height) / 2
sceneX = (clientX - rect.left - rect.width  / 2) / halfScale
sceneY = (rect.height / 2 - (clientY - rect.top)) / halfScale
```

DPR is deliberately absent from this conversion. A zero-sized rectangle produces `(0, 0)` for a point and `null` for a pan delta (`packages/glaze/src/core/view/coordinates.ts:8-17,51-64`). Stored pointer values are not recomputed by `resize()`.

For middle-button pan, Engine converts each client delta and calls `view.panBy(-sceneDelta.x, -sceneDelta.y)` (`packages/glaze/src/core/engine/Engine.ts:217-248`). Combining that with `View.panBy` gives (`packages/glaze/src/core/view/View.ts:45-55`):

```text
sceneDeltaX =  deltaClientX / halfScale
sceneDeltaY = -deltaClientY / halfScale
view.center.x -= sceneDeltaX / view.zoom
view.center.y -= sceneDeltaY / view.zoom
```

Wheel zoom uses one multiplicative step per nonzero event, based only on the sign of `deltaY` (`packages/glaze/src/core/engine/Engine.ts:198-213`):

```text
factor = deltaY < 0 ? zoomFactor : 1 / zoomFactor
nextZoom = min(currentZoom * factor, maxZoom)
center' = center + cursorScene * (1 / currentZoom - 1 / nextZoom)
```

The default pan button is DOM button `1` (middle), default zoom factor is `1.1`, and both controls default to enabled (`packages/glaze/src/core/engine/Engine.ts:14-22,185-194`). Zoom-at-pointer math and its upper zoom clamp live in `View` (`packages/glaze/src/core/view/View.ts:57-74`).

### 4.2 Time and indices

- `timestampMilliseconds` is the RAF timestamp, not simulated time.
- `deltaSeconds` is the nonnegative, unscaled wall duration between **rendered** frames; the first rendered frame gets zero (`packages/glaze/src/core/time/FrameScheduler.ts:138-149`).
- `elapsedSeconds` / `uTime` is clock-controlled simulated time and can pause or run at another speed (`packages/glaze/src/core/time/Clock.ts:166-181`).
- `uFrameDelta` is therefore not generally the derivative of `uTime`: at non-unit clock speed they differ, and an invalidated frame while paused can have positive real delta with frozen simulated time.
- `frameIndex` / `uFrame` counts rendered frames, not ticks, and is not reset by `Engine.reset()`.
- With the standard `Clock`, at most eight combined scheduled and manual ticks are delivered in one frame. Excess accumulated scheduled ticks are discarded to avoid a catch-up spiral; when the combined total exceeds the cap, manual ticks already consumed from their queue can also be dropped (`packages/glaze/src/core/time/Clock.ts:18-23,168-181,195-215`). Engine itself only forwards the resulting count.

### 4.3 Standard uniforms

All standard values are created in `createFrameEnvironment` (`packages/glaze/src/core/engine/Engine.ts:53-76`).

| Name                       | Presence         | Repository declaration/convention                                                                                                                                                                                                  |
| -------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uResolution`              | Always           | Two numbers: canvas drawing-buffer width and height in physical pixels, **not** CSS size and **not** current offscreen target size. Tests declare `vec2` (`packages/glaze/src/core/engine/Engine.test.ts:16-28,136-150`).          |
| `uTime`                    | Always           | Simulated elapsed seconds, normally `float`.                                                                                                                                                                                       |
| `uFrameDelta`              | Always           | Real presentation delta seconds, normally `float`.                                                                                                                                                                                 |
| `uFrame`                   | Always           | Zero-based rendered-frame count; tests declare `int` (`packages/glaze/src/core/engine/Engine.test.ts:21,143`).                                                                                                                     |
| `uViewCenter`              | Non-null view    | `vec2` view center in the experiment's scene/world units.                                                                                                                                                                          |
| `uViewZoom`                | Non-null view    | Positive scale multiplier, normally `float`.                                                                                                                                                                                       |
| `uPointerPosition`         | Non-null pointer | Current scene-coordinate `vec2`.                                                                                                                                                                                                   |
| `uPointerPreviousPosition` | Non-null pointer | Previous rendered-frame scene-coordinate `vec2`.                                                                                                                                                                                   |
| `uPointerPressed`          | Non-null pointer | Numeric `1` or `0`. Tests use `int`; Conway and Automa use `float` (`packages/glaze/src/core/engine/Engine.test.ts:26,148`, `packages/glaze/src/scenarios/conway/brush.glsl:7-10`, `packages/automa/src/shaders/brush.glsl:9-12`). |

Numeric uploads select integer or floating WebGL calls from the active GLSL type, truncating numbers for integer types (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:427-490`). Consumers must declare the expected vector width/type: WebGL type mismatch is not turned into a descriptive Engine exception. Randomart has a specific regression test because a wrong `uResolution` declaration otherwise causes `INVALID_OPERATION` and black/flat output (`packages/randomart-ui/src/postProcessing/effects.test.ts:7-18`).

`uResolution` is global to the frame, even for an offscreen pass. The post-process scenario demonstrates the alternative for fixed `512 × 512` resources: its offscreen shaders hardcode `SIZE`, while only the screen display uses `uResolution` (`packages/glaze/src/scenarios/post-process/Scene.tsx:6,16,31,42-54,56-93`).

### 4.4 Lifecycle contract

The practical states are:

```text
constructed (no RAF yet)
    -> start() -> started (initial frame dirty)
    -> dispose() -> disposed (terminal)

started + null/paused clock: render on invalidation, then sleep
started + running clock: render every animation frame
```

Calling `invalidate()` before `start()` records dirty work but does not request RAF; `start()` later flushes it (`packages/glaze/src/core/time/FrameScheduler.ts:51-64,90-95`). There is no Engine-level stopped-but-restartable state because `stop()` is not exposed. Disposal is terminal: `start()` after disposal does nothing (`packages/glaze/src/core/engine/Engine.ts:136-141,268-283`).

## 5. Pitfalls, limitations, and defects

Severity reflects likely consumer impact, not certainty of author intent. Every impact statement marked **Interpretation** should be confirmed against intended API policy.

### F1 — High: a frame exception escapes and prevents automatic rescheduling

**Verified.** `renderFrame()` has no error handling around `frameUniforms`, pipeline rendering, pointer completion, or listeners (`packages/glaze/src/core/engine/Engine.ts:319-333`). Scheduler dirty state is cleared before the callback and `frameIndex` increments after it; the next-frame request occurs only after the callback returns (`packages/glaze/src/core/time/FrameScheduler.ts:108-135`). Therefore an exception skips both the increment and normal reschedule. A throwing frame listener also prevents later listeners from running, although GPU drawing and pointer `endFrame()` have already happened.

**Verified boundary.** React's `onError` wraps only `new Engine(...)`; it does not wrap RAF rendering or `engine.start()` (`packages/glaze/src/react/GlazeCanvas.tsx:35-54,56-68`).

**Interpretation.** A single callback bug, duplicate uniform, or listener failure can freeze an otherwise running animation with no routed diagnostic through `GlazeCanvas.onError`. Recovery requires another call that reaches `scheduleNextFrame()`: an invalidation, or a clock notification while work remains, such as `play()`, `setSpeed(> 0)`, or `step()`. `start()` cannot recover because the stalled scheduler is still marked running. With a paused or null clock and no later invalidation, the stall is permanent (`packages/glaze/src/core/time/FrameScheduler.ts:39-64,84-95`). This is the highest-priority defect because a configuration error becomes a stalled loop and an asynchronous uncaught exception. Missing tests are listed below.

### F2 — Medium: uniform collisions fail late, on the first render

**Verified.** Any key shared by persistent `Uniforms` and the final frame environment throws before drawing (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:615-622`). The check covers every environment key, not only uniforms active in a shader. Standard keys always include `uResolution`, `uTime`, `uFrameDelta`, and `uFrame`; view/pointer add more. This cannot be fully diagnosed at construction because callback-provided keys are computed per frame. The runtime behavior is tested, but not its Engine/scheduler consequence (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:261-275`).

**Interpretation.** Putting a conventional value such as `uTime` in the observable store is an easy migration/configuration mistake and triggers F1. Conversely, the documented callback-over-built-in merge is a deliberate override feature, so namespace policy is asymmetric: callback may replace built-ins, store may not coexist with them (`packages/glaze/src/react/types.ts:46-53`). This needs explicit documentation or earlier validation where possible.

### F3 — Medium: DPR-only changes have no dedicated invalidation path

**Verified.** DPR is read in the constructor and `resize()` only (`packages/glaze/src/core/engine/Engine.ts:38-50,97-100,143-150`). Core installs no DPR/media-query listener. React observes canvas size, not DPR explicitly (`packages/glaze/src/react/GlazeCanvas.tsx:58-62`). Tests cover DPR 2 at construction and after a CSS-rectangle change, not a DPR change with an unchanged rectangle (`packages/glaze/src/core/engine/Engine.test.ts:323-353`).

**Interpretation.** Moving a window between displays or changing browser zoom can leave buffer size and `uResolution` stale if no resize callback fires for that browser/layout situation. A public `resize()` call repairs it, but the owner must know to call it.

### F4 — Medium: pointer state can become stale after layout movement or resize

**Verified.** Pointer scene coordinates are computed only on pointer down/move; resize changes only drawing-buffer dimensions (`packages/glaze/src/core/engine/Engine.ts:143-150,300-308`). The CSS rectangle is re-read on each new event (`packages/glaze/src/core/engine/Engine.ts:34-36,206-210,237-241`). No stored pointer position is recomputed on resize or scroll.

**Interpretation.** After the canvas changes size or moves under a stationary cursor, the next frame can contain the new `uResolution` with old pointer scene coordinates until another pointer event arrives. This is a cross-domain input/coordinate limitation, already visible from Engine's control flow, not a DPR conversion error.

### F5 — Medium: `uResolution` is not the current render-target resolution

**Verified.** Frame width/height always come from the canvas (`packages/glaze/src/core/engine/Engine.ts:335-340`), while an offscreen viewport uses the target resource dimensions (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:743-753`). Resource dimensions can differ greatly from the canvas. The fixed-size post-process example hardcodes its offscreen size instead of using `uResolution` (`packages/glaze/src/scenarios/post-process/Scene.tsx:6,16,31,42-54`).

**Interpretation.** A generic offscreen shader using `gl_FragCoord.xy / uResolution` will normalize incorrectly unless resource and canvas sizes coincide. This is a coherent “canvas resolution” convention, but it is insufficiently named/documented for a multi-target pipeline. A target-size uniform or explicit shader constants are required for generic resource passes.

### F6 — Low (design/policy gap): `reset()` is intentionally narrow but its name invites a broader reading

**Verified.** Only init-pass state is re-armed (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:573,601-608`). Clock, frame index, controllers, callback state, and data resources are untouched. The next frame still executes normal passes and due ticks. Existing consumers compensate according to their needs: Conway resets the simulation through its seed pass, whereas Shadertoy separately resets clock and adapter (`packages/glaze/src/scenarios/conway/Scene.tsx:22-36`, `packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`).

**Interpretation.** This is not an implementation defect relative to `PipelineRuntime`'s documented behavior; it is an API-semantics risk at the broader `Engine` facade. A consumer expecting “restore initial Engine state” will get only “run init passes again.”

### F7 — Medium: view controls may drive a different view from the rendered one

**Verified.** Engine snapshots and subscribes only `options.view` (`packages/glaze/src/core/engine/Engine.ts:107-110,285-292,340-342`). `bindViewControls(view)` mutates whichever separate `View` argument it receives (`packages/glaze/src/core/engine/Engine.ts:180-266`). `<CameraControls view={...}>` explicitly prefers such an override over the provider view, and its test verifies that the provider view remains unchanged (`packages/glaze/src/react/CameraControls.tsx:42-56`, `packages/glaze/src/react/CameraControls.test.tsx:83-106`).

**Interpretation.** With a different view and no other subscription, controls neither invalidate this Engine nor alter its `uViewCenter/uViewZoom`; they only mutate the external object. This may be intentional for driving auxiliary state, but as a camera API it is a significant configuration footgun. Existing external consumers use the provider-view path, not this mismatch.

### F8 — Medium: shared pointer drawing state is not pointer-ID or primary-pointer scoped

**Verified.** The pointer controller binding checks only `event.button === 0` on down/up, handles every pointer move, and stores no active pointer ID (`packages/glaze/src/core/engine/Engine.ts:294-315`). Pan does track an ID, but another pan-button down replaces it without first releasing the old capture (`packages/glaze/src/core/engine/Engine.ts:217-257`). Tests use one pointer at a time (`packages/glaze/src/core/engine/Engine.test.ts:157-211,213-283`).

**Interpretation.** Multi-touch or multiple simultaneous pointing devices can move the shared position, press/release another contact's stroke, or steal pan capture. If Glaze is mouse/single-pointer-only for now, that limitation should be explicit; otherwise primary-pointer and active-ID policy is missing.

### F9 — Low: view-control options and capture cleanup have edge cases

**Verified.** `CameraControls` documents `zoomFactor > 1`, but Engine performs no validation (`packages/glaze/src/react/CameraControls.tsx:29-32`, `packages/glaze/src/core/engine/Engine.ts:185-213`). Values in `(0, 1)` reverse wheel direction; `1`, nonpositive, or non-finite values become no-ops through `View.zoomAt` rather than producing a configuration error (`packages/glaze/src/core/view/View.ts:57-64`). Wheel magnitude and `deltaMode` are ignored; each nonzero event gets one step.

**Verified.** Pan capture is set on down and released only on the matching up/cancel/leave dispatch (`packages/glaze/src/core/engine/Engine.ts:223-257`, `packages/glaze/src/core/input/InputManager.ts:53-60`). The returned unbind closure only removes subscribers; it does not release an active capture (`packages/glaze/src/core/engine/Engine.ts:261-265`).

**Interpretation.** These are low-frequency control edge cases, but unbinding during an active drag can leave capture until browser-driven release, and malformed options fail silently rather than loudly.

### F10 — Low: frame subscription is less guarded than the rest of the lifecycle API

**Verified.** `subscribeFrame` has no disposed check (`packages/glaze/src/core/engine/Engine.ts:166-171`). A subscription added after disposal remains in the set until its returned cleanup runs; the earlier `dispose()` cannot clear a listener added later. The same listener function added twice is stored once in a `Set`, and either unsubscriber removes it.

**Verified.** `FrameContext` copies data but is not frozen. Its inherited `FrameInfo` fields are mutable (`packages/glaze/src/core/time/types.ts:3-9`, `packages/glaze/src/core/engine/types.ts:8-17`). Frame listeners share the original `FrameInfo` object and are iterated live from a `Set` (`packages/glaze/src/core/engine/Engine.ts:330-332`).

**Interpretation.** These are minor hygiene issues under normal React effect cleanup. Consumers should treat frame records as read-only and avoid duplicate/post-disposal subscriptions; stricter guards or documentation would make that contract explicit.

### F11 — Low: no Engine stop or WebGL context-loss recovery

**Verified.** Engine exposes start/dispose but not the scheduler's stop operation (`packages/glaze/src/core/engine/Engine.ts:136-141,268-283`, `packages/glaze/src/core/time/FrameScheduler.ts:66-72`). WebGL2 is acquired once during construction, and disposal deletes resources without context restore/recreation logic (`packages/glaze/src/core/engine/Engine.ts:102-105,268-283`). InputManager's canvas event list contains input events only (`packages/glaze/src/core/input/InputManager.ts:53-61`).

**Interpretation.** A consumer wanting temporary suspension must pause the clock and avoid invalidations or dispose/recreate the Engine. A lost/restored context requires owner-level recreation; no automatic recovery is promised. This may be acceptable for the lab's current experiments, but it is a lifecycle limitation rather than tested behavior.

## 6. Tests and missing coverage

### 6.1 Existing direct Engine coverage

`Engine.test.ts` currently verifies:

1. missing WebGL2 throws (`packages/glaze/src/core/engine/Engine.test.ts:77-92`);
2. DPR buffer initialization, context snapshots, all standard uniforms, callback uniforms, frame listener payload, and disposal cancellation (`packages/glaze/src/core/engine/Engine.test.ts:94-155`);
3. pointer down/move/up routing and previous-frame history (`packages/glaze/src/core/engine/Engine.test.ts:157-211`);
4. default wheel zoom, middle-button pan, release, and wheel unbind (`packages/glaze/src/core/engine/Engine.test.ts:213-283`);
5. both controls disabled (`packages/glaze/src/core/engine/Engine.test.ts:285-321`);
6. resize dimensions and no scheduling before start (`packages/glaze/src/core/engine/Engine.test.ts:323-353`);
7. frame-listener unsubscribe plus public invalidation (`packages/glaze/src/core/engine/Engine.test.ts:355-371`);
8. view-change invalidation (`packages/glaze/src/core/engine/Engine.test.ts:373-391`);
9. post-disposal no-ops and listener clearing (`packages/glaze/src/core/engine/Engine.test.ts:393-410`).

Related suites independently cover scheduler demand/continuous/manual-step behavior and invalidation during a frame (`packages/glaze/src/core/time/FrameScheduler.test.ts:36-199`), pipeline reset/upload/collision/disposal (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:143-180,261-369`), and React construction errors/resize/latest callback (`packages/glaze/src/react/GlazeCanvas.test.tsx:76-182`).

### 6.2 Missing Engine-level coverage

The following are not asserted by the direct Engine suite:

- **Active reset:** `reset()` is called only after disposal (`packages/glaze/src/core/engine/Engine.test.ts:393-410`). Init re-execution is tested at pipeline level, not through an Engine-scheduled frame.
- **Active upload:** likewise only the disposed no-op is called; no Engine-level successful delegation, invalidation, or synchronous error test exists (`packages/glaze/src/core/engine/Engine.test.ts:393-410`).
- **Running clock integration:** every direct Engine construction uses `clock: null`; nonzero simulated time, tick forwarding, speed, and pause are covered only below the Engine boundary (`packages/glaze/src/core/engine/Engine.test.ts:54-69,83-90,329-336`).
- **Error paths during frames:** no throwing `frameUniforms`, listener, duplicate environment/store uniform, scheduler recovery, later-listener behavior, or React `onError` RAF test.
- **Merge policy:** no callback override of a built-in, `undefined` callback result, or optional view/pointer uniform-absence assertion.
- **Construction/disposal integration:** no Engine test for shader-construction failure cleanup, GPU deletion, DOM detachment, controller unsubscribe, or uniform-change detachment. Lower-level components have separate disposal tests.
- **Resize edges:** no fractional rounding, zero-size clamp, default DPR, DPR-only update, or proof that a changed size invalidates an already-started Engine.
- **Input edges:** no pointer cancel/leave, multi-pointer, non-left release, custom pan button/factor, one-control-only configuration, active-pan unbind, or capture-release assertions.
- **View-control wiring:** the direct pan/zoom test constructs Engine with `view: null` and drives an external view, so it does not prove that interaction invalidates/render-updates the bound camera (`packages/glaze/src/core/engine/Engine.test.ts:213-217`).
- **Subscription/lifecycle edges:** no repeated `start()`, duplicate listener, listener-added-after-disposal, listener mutation, or disposal-from-callback test.
- **Real WebGL behavior:** tests use a mock whose shader compiler only searches source for marker strings and whose drawing-buffer dimensions are fixed mock fields (`packages/glaze/src/tests/webgl2Mock.ts:171-175,223-250`). There is no real type-error, context-loss, framebuffer-allocation, or visual resize validation in this suite.

These are coverage observations, not claims that every untested path is defective.

## 7. Exhaustive usages in other packages

### 7.1 Direct Engine method calls outside `packages/glaze`

A repository-wide identifier search found exactly two external direct Engine capabilities:

1. **Automa reset** — `engine?.reset()` in `packages/automa/src/components/Controls.tsx:46-48`; its pipeline has a seed init pass in `packages/automa/src/components/Scene.tsx:26-32`.
2. **Fracture data upload** — `activeEngine.uploadResource(...)` in `packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:97-105`; the matching `rg32f` declaration is at `packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:19-27`.

No other package directly imports `core/engine/Engine` or `core/engine/types`, constructs an Engine, or directly calls `start`, `resize`, `invalidate`, `subscribeFrame`, or `bindViewControls`. External code reaches those through React adapters instead.

### 7.2 Every external `<GlazeCanvas>` consumer and built-in dependency

There are nine external canvas call sites:

| Package / experiment              | Canvas and Engine-provided data used                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Automa                            | Canvas: `packages/automa/src/components/Scene.tsx:66`. Uses resolution/view/pointer environment in `packages/automa/src/shaders/display.glsl:5-17`, `packages/automa/src/shaders/brush.glsl:5-37`, and `packages/automa/src/shaders/grid.glsl:4-30`. Also direct reset above.                                                                                                                                                                |
| Fracture, naive Mandelbrot        | Canvas: `packages/fracture/src/experiments/mandelbroot-naive/Scene.tsx:17-18`. Uses `uResolution`, `uViewCenter`, `uViewZoom` in `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:4-13`.                                                                                                                                                                                                                                   |
| Fracture, perturbation Mandelbrot | Canvas: `packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:116`. Uses the same view/resolution convention in `packages/fracture/src/experiments/mandelbroot-pertubation/fragment.glsl:6-13,28-34`, plus direct upload above.                                                                                                                                                                                               |
| Art Canvas, Cobweb                | Canvas: `packages/art-canvas/src/experiments/cobweb/Scene.tsx:17-18`. Uses `uResolution/uTime` in `packages/art-canvas/src/experiments/cobweb/fragment.glsl:4-6,66-67,107-115`.                                                                                                                                                                                                                                                              |
| Art Canvas, Guilloché             | Canvas: `packages/art-canvas/src/experiments/guilloche/Scene.tsx:18-22`. Uses `uResolution/uTime` in `packages/art-canvas/src/experiments/guilloche/fragment.glsl:4-5,118-132`.                                                                                                                                                                                                                                                              |
| Art Canvas, Folded Space          | Canvas: `packages/art-canvas/src/experiments/folded-space/Scene.tsx:17-18`. Uses `uResolution/uTime` in `packages/art-canvas/src/experiments/folded-space/fragment.glsl:4-5,17-40`.                                                                                                                                                                                                                                                          |
| Art Canvas, Equalizer             | Canvas: `packages/art-canvas/src/experiments/equalizer/Scene.tsx:18-22`. Uses `uResolution/uTime/uPointerPosition` in `packages/art-canvas/src/experiments/equalizer/fragment.glsl:4-7,48-54`.                                                                                                                                                                                                                                               |
| Art Canvas, Shader Drawing        | Canvas: `packages/art-canvas/src/experiments/shader-drawing/Scene.tsx:18-22`. Uses `uResolution/uTime/uViewCenter/uViewZoom` in `packages/art-canvas/src/experiments/shader-drawing/fragment.glsl:4-8,25-46`.                                                                                                                                                                                                                                |
| Randomart UI                      | Canvas and adapter callback: `packages/randomart-ui/src/components/Scene.tsx:47-67`. The Shadertoy adapter consumes `FrameContext`; post-processing effects additionally consume `uResolution` in `packages/randomart-ui/src/postProcessing/smooth.ts:15-33` and `packages/randomart-ui/src/postProcessing/grain.ts:1-23`. It manually computes DPR-sized intermediate dimensions in `packages/randomart-ui/src/components/Scene.tsx:17-37`. |

Name-only `uTime`/`uResolution` matches in packages that do not import Glaze, such as independent Three.js or raw-WebGL code, are not Engine consumers and are excluded.

### 7.3 Indirect external subscriptions and view controls

`Fps` internally calls `subscribeFrame` (`packages/glaze/src/react/Fps.tsx:24-32`). Every external Fps consumer therefore depends on frame-listener delivery:

- Automa: `packages/automa/src/components/Controls.tsx:1-2,95`;
- both Fracture experiments: `packages/fracture/src/experiments/mandelbroot-naive/Controls.tsx:1-2,21` and `packages/fracture/src/experiments/mandelbroot-pertubation/Controls.tsx:1-2,21`;
- Art Canvas Cobweb, Guilloché, Folded Space, and Shader Drawing: `packages/art-canvas/src/experiments/cobweb/Controls.tsx:28-32`, `packages/art-canvas/src/experiments/guilloche/Controls.tsx:94-98`, `packages/art-canvas/src/experiments/folded-space/Controls.tsx:12-16`, and `packages/art-canvas/src/experiments/shader-drawing/Controls.tsx:85-88`.

`CameraControls` internally calls `bindViewControls` (`packages/glaze/src/react/CameraControls.tsx:46-56`). Every external camera-binding consumer is:

- Automa (`packages/automa/src/Experiment.tsx:74`);
- naive Fracture (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:27`);
- perturbation Fracture (`packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:50`);
- Art Canvas Shader Drawing (`packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:50`).

No external consumer overrides `panButton`, `zoomFactor`, or the `CameraControls.view` prop in the call sites above.

## 8. Glossary proposals

The existing glossary defines frame environment, pointer, and view but not Engine or drawing-buffer terminology (`docs/GLOSSARY.md:119-135`). Proposed additions or clarifications:

- **Engine**: Owner of one mounted canvas runtime, including input wiring, frame scheduling, per-frame snapshots, pipeline execution, and disposal; controllers remain externally owned.
- **Frame context**: The per-frame data snapshot passed to `frameUniforms`, distinct from the final shader frame environment.
- **Drawing buffer**: The physical-pixel canvas backing store whose dimensions are `canvas.width/height`, derived from CSS size and DPR.
- **Device pixel ratio (DPR)**: Ratio used to convert canvas CSS dimensions to drawing-buffer dimensions; sampled at Engine construction and explicit resize.
- **Scene coordinates**: Centered, y-up coordinates normalized by half the smaller canvas CSS side; not UV or drawing-buffer pixels.
- **Frame delta**: Nonnegative, unscaled seconds between rendered presentation frames; distinct from simulated elapsed time and tick interval.
- **Pipeline reset**: Re-arming init passes for the next rendered frame, without resetting clock, controllers, frame index, or uploaded data. This qualifier would prevent reading `Engine.reset()` as a full reset.

## 9. Author-only policy questions

1. Should a frame exception stop the scheduler deliberately, be reported and skipped, or automatically continue? Should `GlazeCanvas.onError` become a runtime as well as initialization error channel?
2. Are built-in uniform names intended to be overridable by `frameUniforms`, and should persistent-store collisions remain a render-time exception?
3. Is `Engine.reset()` intentionally just “re-run init passes,” or should the public facade offer a broader reset/resetPipeline distinction?
4. Is `uResolution` intentionally always canvas resolution? Would `uTargetResolution` or a target-aware frame context better serve arbitrary offscreen pipelines?
5. Is binding controls to a different `View` than the Engine's rendered view a supported auxiliary-state use case, or should identity be enforced/subscribed temporarily?
6. Is pointer input intentionally single-contact/mouse-oriented? What primary-pointer, pointer-ID, cancel, and capture-cleanup semantics are desired for touch?
7. Should core Engine own DPR and context-loss listeners, or are these explicitly React/consumer responsibilities?
8. Should temporary `stop()` be part of Engine's public lifecycle, and should `subscribeFrame` after disposal return a no-op unsubscriber?

## 10. Cross-domain checks for the other audits

- **React:** `onError` covers constructor failure only; latest `frameUniforms` is held in a ref without an invalidation on callback identity change (`packages/glaze/src/react/GlazeCanvas.tsx:22-27,35-54`). With a paused/null clock, a callback-only prop change therefore does not itself request a new frame.
- **Input/coordinates:** verify multi-pointer policy, pointer cancel/leave button semantics, capture release on unbind/disposal, and stale scene coordinates after resize/scroll.
- **Time:** verify desired frame-delta behavior across pause/idle and scheduler recovery after an `onFrame` exception. Simulated time, real frame delta, and ticks due are deliberately separate.
- **Pipeline:** verify uniform namespace policy, GLSL type/length error handling, target-resolution conventions, reset semantics for non-init/data resources, and upload dimension validation. Engine delegates these behaviors without adding guards.
- **EngineStore/React lifecycle:** confirm post-disposal subscriptions and active pointer capture cannot be revived or retained through stored Engine references.
