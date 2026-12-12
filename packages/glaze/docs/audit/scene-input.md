# Glaze scene input and coordinates audit

## Scope and evidence

This report covers:

- `packages/glaze/src/core/input/**`;
- `packages/glaze/src/core/pointer/**`;
- `packages/glaze/src/core/view/**`;
- the input-routing and `bindViewControls` parts of `packages/glaze/src/core/engine/Engine.ts`;
- `packages/glaze/src/react/CameraControls.tsx` as an integration seam.

Frame scheduling, pipeline internals, React lifecycle, and time are read only where needed to complete the pointer → uniform path. They are audited separately.

This is a **static documentary audit**: source, tests, and call sites were read, but no build, test, browser, GPU, or coverage command was run. Line citations refer to the current working tree.

- **Verified in code** means the statement is directly established by the cited source, test, or repository call site.
- **Interpretation** means an inferred consequence, impact, design intent, or severity judgment; it is not a claim that the author intended that behavior.

Terminology used below:

- **DOM** is the browser document tree. A DOM event such as `pointerdown` carries input from the browser to an element.
- **CSS pixel** is a layout pixel from `getBoundingClientRect()`. It is not a physical screen pixel.
- **Device pixel ratio (DPR)** is the browser value mapping CSS size to physical size.
- **Drawing-buffer pixel** is a physical canvas pixel in `canvas.width`/`canvas.height`.
- **Scene coordinates** are Glaze's centered, y-up coordinates normalized by half the smaller CSS side.
- **UV coordinates** are `0..1` texture/canvas coordinates.
- **Uniform** is a per-draw shader value uploaded from JavaScript.
- **Frame** is one rendered presentation output.

---

## 1. What it is for, in simple language

**Verified in code.** This domain turns raw canvas input into stable, rendering-ready values:

1. `InputManager` attaches one set of DOM listeners to a canvas and distributes wheel/pointer events to named subscribers (`packages/glaze/src/core/input/InputManager.ts:1-61`).
2. The Engine converts pointer and wheel positions from browser client coordinates to Glaze scene coordinates and moves a shared `Pointer`/`View` controller (`packages/glaze/src/core/engine/Engine.ts:34-36`, `packages/glaze/src/core/view/coordinates.ts:8-45`).
3. `Pointer` stores current position, previous rendered-frame position, and left-button state (`packages/glaze/src/core/pointer/Pointer.ts:10-18`).
4. `View` stores a 2D center-and-zoom camera state (`packages/glaze/src/core/view/View.ts:6-30`).
5. Each rendered frame copies those controllers into standard uniforms such as `uPointerPosition`, `uPointerPreviousPosition`, `uPointerPressed`, `uViewCenter`, and `uViewZoom` (`packages/glaze/src/core/engine/Engine.ts:335-357`, `packages/glaze/src/core/engine/Engine.ts:53-76`).

**Interpretation.** The design separates "what the user did" (`InputManager`), "the current logical camera/pointer state" (`View`/`Pointer`), and "what a shader sees this frame" (Engine uniforms). This makes input inspectable and reusable outside WebGL, but also means shaders must perform the scene-to-UV or scene-to-world conversion themselves.

---

## 2. Public API and actual repository usage

### 2.1 Package surface

**Verified in code.** The package exposes the relevant modules through subpath wildcards: `./core/input/*`, `./core/pointer/*`, and `./core/view/*` (`packages/glaze/package.json:10-15`). The public-export smoke test resolves `InputManager`, `Pointer`, `View`, `screenToScene`, `clientToCanvasPoint`, `clientToScenePoint`, `clientDeltaToSceneDelta`, and `CameraControls` through package paths (`packages/glaze/src/tests/publicExports.test.ts:3-18`, `packages/glaze/src/tests/publicExports.test.ts:33-53`).

| Public object                                                                           | Contract                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `InputManager`                                                                          | Attaches DOM listeners in its constructor, distributes events to subscribers, and removes everything on `dispose()` (`packages/glaze/src/core/input/InputManager.ts:48-61`, `packages/glaze/src/core/input/InputManager.ts:108-115`).               |
| `WheelHandler`, `PointerHandler`                                                        | Callback types for wheel and pointer events (`packages/glaze/src/core/input/InputManager.ts:13-14`).                                                                                                                                                |
| `subscribeWheel`, `subscribePointerDown`, `subscribePointerMove`, `subscribePointerUp`  | Add a handler to a `Set` and return an unsubscriber; the up subscription receives `pointerup`, `pointercancel`, and `pointerleave` (`packages/glaze/src/core/input/InputManager.ts:73-106`, `packages/glaze/src/core/input/InputManager.ts:53-60`). |
| `Pointer`                                                                               | Stores current position, previous rendered-frame position, and left-button pressed state; `move`, `press`, `release`, `endFrame`, and `subscribe` are the mutation/observation API (`packages/glaze/src/core/pointer/Pointer.ts:15-78`).            |
| `PointerChangeListener`                                                                 | A no-argument change callback (`packages/glaze/src/core/pointer/types.ts:1`).                                                                                                                                                                       |
| `View`                                                                                  | Stores center, zoom, and optional `maxZoom`; offers `setCenter`, `panBy`, `zoomAt`, `reset`, and `subscribe` (`packages/glaze/src/core/view/View.ts:18-88`).                                                                                        |
| `Point2D`, `ViewportSize`, `ViewOptions`, `ViewChangeListener`                          | Shared view input/output types (`packages/glaze/src/core/view/types.ts:1-17`).                                                                                                                                                                      |
| `screenToScene`, `clientToCanvasPoint`, `clientToScenePoint`, `clientDeltaToSceneDelta` | Pure coordinate conversions (`packages/glaze/src/core/view/coordinates.ts:8-65`).                                                                                                                                                                   |
| `Engine.bindViewControls(view, options?)`                                               | Installs wheel zoom and/or pointer-drag pan on the Engine's `InputManager` and returns an unbind function (`packages/glaze/src/core/engine/Engine.ts:180-266`).                                                                                     |
| `ViewControlsOptions`                                                                   | Optional `enablePan`, `enableZoom`, `panButton`, and `zoomFactor` (`packages/glaze/src/core/engine/Engine.ts:17-22`).                                                                                                                               |
| `CameraControls`                                                                        | React component that binds `engine.bindViewControls` when both an Engine and a non-null view are available (`packages/glaze/src/react/CameraControls.tsx:42-56`).                                                                                   |

### 2.2 Actual call sites

**Verified in code.** Outside `packages/glaze`, the only direct core-import consumers of this domain are the two Fracture experiments, which construct `View` through `@repo/glaze/core/view/View` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:1`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:2`). No external package was found importing `InputManager`, `Pointer`, or `coordinates` directly; those reach experiments through `GlazeProvider`, hooks, and `CameraControls` (`packages/glaze/src/react/GlazeProvider.tsx:17-27`, `packages/glaze/src/react/hooks.ts:40-47`, `packages/glaze/src/react/CameraControls.tsx:42-56`).

Representative Fracture usage:

```tsx
const [view] = useState(() => new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 }));

<GlazeProvider view={view} pointer={null} clock={null}>
    {/* ... */}
    <CameraControls enablePan={true} enableZoom={true} />
</GlazeProvider>;
```

Source: `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13-27`.

Representative pointer readout usage:

```tsx
const pointer = usePointer();
const pointerPosition = useSyncExternalStore(pointer.subscribe, () => pointer.position);
```

Source: `packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20`.

The Engine itself is the production consumer of `InputManager` and the coordinate helpers:

```ts
this.inputManager = new InputManager(canvas);
```

Source: `packages/glaze/src/core/engine/Engine.ts:107-111`.

```ts
return clientToScenePoint(event.clientX, event.clientY, canvas.getBoundingClientRect());
```

Source: `packages/glaze/src/core/engine/Engine.ts:34-36`.

---

## 3. Internal operation and complete data flow

### 3.1 Listener attachment and detachment

**Verified in code.** `new InputManager(canvas)` immediately calls `attach()`, which adds six canvas listeners: `wheel` with `{ passive: false }`, `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, and `pointerleave` (`packages/glaze/src/core/input/InputManager.ts:48-61`). The same handler set is removed by `detach()`; `dispose()` detaches and clears all four subscriber sets (`packages/glaze/src/core/input/InputManager.ts:63-71`, `packages/glaze/src/core/input/InputManager.ts:108-115`).

**Verified in code.** The Engine constructs `InputManager` before `PipelineRuntime` and `FrameScheduler` (`packages/glaze/src/core/engine/Engine.ts:107-126`). If runtime or scheduler construction throws, Engine disposes the partially built runtime and input manager before rethrowing (`packages/glaze/src/core/engine/Engine.ts:127-131`). A normal `Engine.dispose()` unsubscribes constructor-bound controller listeners, clears frame listeners, disposes input, stops the scheduler, and releases pipeline resources (`packages/glaze/src/core/engine/Engine.ts:268-283`).

**Verified in code.** There is no `lostpointercapture`, `pointerout`, `pointerover`, or gesture listener in the attachment list, and no pinch/multi-touch behavior is implemented (`packages/glaze/src/core/input/InputManager.ts:53-60`). The class comment describes multi-touch support as future preparation, not current behavior (`packages/glaze/src/core/input/InputManager.ts:4-11`).

### 3.2 Pointer and view-control event routing

**Verified in code.** Engine installs two independent consumer groups on the same `InputManager`:

1. The constructor's controller binding, when `pointer` is non-null:
    - `pointerdown` with `event.button === 0` calls `pointer.press(readPointerPosition(...))` (`packages/glaze/src/core/engine/Engine.ts:294-305`);
    - every `pointermove` calls `pointer.move(readPointerPosition(...))`, regardless of button or pointer ID (`packages/glaze/src/core/engine/Engine.ts:306-308`);
    - the merged up/cancel/leave subscription calls `pointer.release()` only when `event.button === 0` (`packages/glaze/src/core/engine/Engine.ts:309-314`).
2. `bindViewControls`, when pan and/or zoom are enabled (`packages/glaze/src/core/engine/Engine.ts:180-259`).

**Verified in code.** For zoom, each wheel event with nonzero `deltaY` is prevented and converted to one multiplicative step based only on its sign (`packages/glaze/src/core/engine/Engine.ts:198-214`). For pan, a matching-button down records `pointerId` and last client position, calls `preventDefault()`, and sets pointer capture (`packages/glaze/src/core/engine/Engine.ts:217-232`). A move with the active pointer ID converts the client delta, updates the stored last position even if conversion returns `null`, and pans the view (`packages/glaze/src/core/engine/Engine.ts:233-248`). A merged up/cancel/leave event with the active ID clears the active ID and releases capture if present (`packages/glaze/src/core/engine/Engine.ts:249-257`).

**Verified in code.** Defaults are pan enabled, zoom enabled, pan button `1` (middle), and zoom factor `1.1` (`packages/glaze/src/core/engine/Engine.ts:14-15`, `packages/glaze/src/core/engine/Engine.ts:185-194`). If both controls are disabled, `bindViewControls` installs no input subscriptions and returns an empty cleanup (`packages/glaze/src/core/engine/Engine.ts:192-194`).

**Verified in code.** The returned unbind closure removes only the subscriptions created by that call (`packages/glaze/src/core/engine/Engine.ts:196-265`). It does not explicitly release an active pan capture. Likewise, `InputManager.dispose()` removes DOM listeners and clears handlers but has no capture-specific operation (`packages/glaze/src/core/input/InputManager.ts:108-115`).

**Interpretation.** There is deliberately no arbitration between two subscribers on the same physical input: the class comment states that conflict avoidance is the consumer's responsibility (`packages/glaze/src/core/input/InputManager.ts:9-11`). Consequently, a left-button pointer can drive both drawing and pan if pan is configured with button `0`.

### 3.3 Coordinate conversion

**Verified in code.** Given a canvas rectangle with CSS width `W` and height `H`, `clientToCanvasPoint` subtracts `rect.left`/`rect.top`, and `screenToScene` normalizes by half the smaller side (`packages/glaze/src/core/view/coordinates.ts:20-30`, `packages/glaze/src/core/view/coordinates.ts:8-18`). For positive `W`, `H`, and `m = min(W, H)`:

```text
localX    = clientX - rect.left
localY    = clientY - rect.top
halfScale = m / 2
sceneX    = (localX - W / 2) / halfScale
sceneY    = (H / 2 - localY) / halfScale
```

Source: `packages/glaze/src/core/view/coordinates.ts:8-18`, `packages/glaze/src/core/view/coordinates.ts:36-45`.

**Verified in code.** If the smaller side is zero or negative, `screenToScene` returns `{ x: 0, y: 0 }` (`packages/glaze/src/core/view/coordinates.ts:9-12`). `clientDeltaToSceneDelta` returns `null` under the same condition (`packages/glaze/src/core/view/coordinates.ts:51-65`). A client delta conversion is:

```text
sceneDeltaX =  deltaX / halfScale
sceneDeltaY = -deltaY / halfScale
```

Source: `packages/glaze/src/core/view/coordinates.ts:51-65`.

**Verified in code.** Every pointer/wheel conversion re-reads `canvas.getBoundingClientRect()` at event time (`packages/glaze/src/core/engine/Engine.ts:34-36`, `packages/glaze/src/core/engine/Engine.ts:206-210`, `packages/glaze/src/core/engine/Engine.ts:237-241`). There is no caching of the rectangle inside this path.

### 3.4 Pan, zoom, and view mutation

**Verified in code.** `View.panBy(deltaX, deltaY)` moves center by `delta / zoom` and is a no-op for an exact `(0, 0)` delta (`packages/glaze/src/core/view/View.ts:45-55`). Combining Engine's negated scene delta with `panBy` gives:

```text
view.center.x -= sceneDeltaX / view.zoom
view.center.y -= sceneDeltaY / view.zoom
```

Source: `packages/glaze/src/core/engine/Engine.ts:237-248`, `packages/glaze/src/core/view/View.ts:45-55`.

**Verified in code.** `View.zoomAt(factor, cursorScenePoint)` rejects nonpositive, non-finite, or exactly `1` factors; clamps `nextZoom` to `maxZoom`; and keeps the world point under the cursor fixed (`packages/glaze/src/core/view/View.ts:57-75`). With a positive finite factor and a positive finite result:

```text
factor     = deltaY < 0 ? zoomFactor : 1 / zoomFactor
nextZoom   = min(currentZoom * factor, maxZoom)
scaleOffset = 1 / currentZoom - 1 / nextZoom
centerNext = center + cursorScenePoint * scaleOffset
```

Source: `packages/glaze/src/core/engine/Engine.ts:211-213`, `packages/glaze/src/core/view/View.ts:57-75`.

**Verified in code.** `View` notifies subscribers after `setCenter`, a nonzero `panBy`, an accepted `zoomAt`, and `reset` (`packages/glaze/src/core/view/View.ts:40-81`). It does not notify for the exact no-op conditions listed above (`packages/glaze/src/core/view/View.test.ts:44-57`).

**Verified in code.** The constructor's non-null `View` subscription invalidates the scheduler on every notification (`packages/glaze/src/core/engine/Engine.ts:285-292`). Therefore camera interaction through the constructor view produces a frame on demand, even with a null or paused clock. A view passed only to `bindViewControls` receives no such subscription unless it is also the constructor view.

### 3.5 Pointer state and previous-position lifecycle

**Verified in code.** A new `Pointer` starts at current `(0, 0)`, previous `(0, 0)`, and not pressed (`packages/glaze/src/core/pointer/Pointer.ts:4`, `packages/glaze/src/core/pointer/Pointer.ts:15-19`).

- `move(position)` copies the point and notifies only when coordinates changed (`packages/glaze/src/core/pointer/Pointer.ts:33-39`).
- `press(position)` sets current and previous to the press point, sets `pressed = true`, and always notifies (`packages/glaze/src/core/pointer/Pointer.ts:41-48`).
- `release()` clears `pressed` only if currently pressed, then notifies (`packages/glaze/src/core/pointer/Pointer.ts:50-56`).
- `endFrame()` assigns `previousPosition = currentPosition` without notifying (`packages/glaze/src/core/pointer/Pointer.ts:58-64`).

The press behavior is explicitly documented as preventing a stroke from starting at an older point (`packages/glaze/src/core/pointer/Pointer.ts:42-45`).

**Verified in code.** During a rendered frame, Engine first snapshots the controller (`packages/glaze/src/core/engine/Engine.ts:335-357`), then renders the pipeline (`packages/glaze/src/core/engine/Engine.ts:326`), and only after a successful render calls `pointer.endFrame()` (`packages/glaze/src/core/engine/Engine.ts:327-328`). Thus `uPointerPreviousPosition` is the position at the previous **successfully rendered frame**, not necessarily the previous DOM event. A comment states that the reset happens after the render pass reads the current stroke (`packages/glaze/src/core/engine/Engine.ts:327-328`).

**Verified in code.** Pointer notifications invalidate the scheduler through the constructor subscription (`packages/glaze/src/core/engine/Engine.ts:294-300`). The scheduler keeps only one animation-frame handle, so several input mutations before the next animation frame coalesce into one render (`packages/glaze/src/core/time/FrameScheduler.ts:90-115`).

**Verified in code.** There is no smoothing, interpolation, or event history between frames. The previous frame's stroke is represented by exactly one segment from `previousPosition` to `position` (`packages/glaze/src/core/pointer/Pointer.ts:58-64`, `packages/glaze/src/scenarios/conway/brush.glsl:35-40`).

### 3.6 Frame uniforms

**Verified in code.** `buildFrameContext()` copies canvas dimensions and every leaf of the current view/pointer into a fresh `FrameContext` (`packages/glaze/src/core/engine/Engine.ts:335-357`). `createFrameEnvironment()` then creates:

```text
uResolution               = [canvas.width, canvas.height]
uTime                     = context.elapsedSeconds
uFrameDelta               = context.deltaSeconds
uFrame                    = context.frameIndex
uViewCenter               = [view.center.x, view.center.y]   // non-null view
uViewZoom                 = view.zoom                         // non-null view
uPointerPosition          = [pointer.position.x, pointer.position.y]
uPointerPreviousPosition  = [pointer.previousPosition.x, pointer.previousPosition.y]
uPointerPressed           = pointer.pressed ? 1 : 0
```

Source: `packages/glaze/src/core/engine/Engine.ts:53-76`, `packages/glaze/src/core/engine/Engine.ts:335-357`.

**Verified in code.** The callback result of `frameUniforms`, if any, is spread over this standard environment (`packages/glaze/src/core/engine/Engine.ts:319-324`). No later input-specific aspect multiplication occurs: vector environment values are uploaded directly with `gl.uniform2f` when the shader declares a floating vector (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:437-461`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:531-535`).

**Verified in code.** Screen passes use the drawing-buffer viewport, while an offscreen pass uses the target resource's fixed dimensions (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:743-753`). `uResolution` itself always comes from the canvas, not the active target (`packages/glaze/src/core/engine/Engine.ts:335-340`).

---

## 4. Conventions

### 4.1 Coordinate reference frames

**Verified in code.**

| Frame          | Origin                                                    | Axis direction                                  | Unit/reference                                                                                                                                              |
| -------------- | --------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client         | Browser viewport                                          | x right, y down                                 | CSS pixels (`packages/glaze/src/core/view/coordinates.ts:20-30`)                                                                                            |
| Canvas-local   | Canvas rectangle top-left                                 | x right, y down                                 | CSS pixels (`packages/glaze/src/core/view/coordinates.ts:20-30`)                                                                                            |
| Scene          | Center of the canvas CSS rectangle                        | x right, y up                                   | `[-1, 1]` on the smaller CSS side (`packages/glaze/src/core/view/coordinates.ts:3-18`)                                                                      |
| Drawing buffer | Bottom-left for `gl_FragCoord` (standard WebGL semantics) | x right, y up (standard WebGL semantics)        | Physical pixels (`packages/glaze/src/core/engine/Engine.ts:335-340`; y-up scene reconstruction at `packages/glaze/src/scenarios/conway/display.glsl:14-16`) |
| World          | Experiment-defined                                        | Same orientation as scene for the shaders below | Experiment units (`packages/glaze/src/scenarios/conway/display.glsl:12-17`)                                                                                 |

**Interpretation.** Scene coordinates are intentionally isotropic: one scene unit is the same number of CSS pixels in x and y. This is consistent with the square-grid, brush-distance, pan, and zoom code, but the code proves the convention rather than a written design decision.

### 4.2 Scene ranges

**Verified in code.** With CSS dimensions `W` and `H`, a point inside the canvas obeys the ranges below. They follow algebraically from the formula in section 3.3 and are locked for landscape by tests (`packages/glaze/src/core/view/coordinates.test.ts:11-17`).

| Orientation          | Scene x range | Scene y range |
| -------------------- | ------------- | ------------- |
| Square (`W === H`)   | `[-1, 1]`     | `[-1, 1]`     |
| Landscape (`W >= H`) | `[-W/H, W/H]` | `[-1, 1]`     |
| Portrait (`H >= W`)  | `[-1, 1]`     | `[-H/W, H/W]` |

**Verified in code.** The tested landscape example maps the top-left corner of a `400 × 200` canvas to `(-2, 1)` (`packages/glaze/src/core/view/coordinates.test.ts:11-17`). The Engine test maps client `(150, 25)` on a `200 × 100` canvas to uniform `[1, 0.5]` (`packages/glaze/src/core/engine/Engine.test.ts:157-195`).

**Verified in code.** `screenToScene` does not clamp. It also maps a zero-sized viewport to the origin instead of signalling an invalid position (`packages/glaze/src/core/view/coordinates.ts:8-18`, `packages/glaze/src/core/view/coordinates.test.ts:19-24`). A value supplied directly to `Pointer.move()` can exceed the in-canvas range (`packages/glaze/src/core/pointer/Pointer.ts:33-39`).

### 4.3 Scene-to-UV conversion

**Verified in code.** Glaze shaders commonly reconstruct the same scene coordinates from `gl_FragCoord` and the physical `uResolution`:

```glsl
float halfScale = 0.5 * min(uResolution.x, uResolution.y);
vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
```

Sources: `packages/glaze/src/scenarios/conway/display.glsl:12-17`, `packages/automa/src/shaders/display.glsl:13-17`, `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:10-13`.

For a bottom-left-origin UV value such as `gl_FragCoord.xy / uResolution`, the matching pointer conversion is:

```glsl
float m = min(uResolution.x, uResolution.y);
vec2 pointerUvBottom = 0.5 + 0.5 * uPointerPosition * (m / uResolution);
```

**Verified in code.** Expanded for landscape, where `aspect = uResolution.x / uResolution.y >= 1`:

```glsl
pointerUvBottom.x = 0.5 + 0.5 * uPointerPosition.x / aspect;
pointerUvBottom.y = 0.5 + 0.5 * uPointerPosition.y;
```

For portrait:

```glsl
pointerUvBottom.x = 0.5 + 0.5 * uPointerPosition.x;
pointerUvBottom.y = 0.5 + 0.5 * uPointerPosition.y * aspect;
```

**Interpretation.** A top-left CSS UV needs the opposite sign for the y term. Because `uResolution` is the rounded DPR-scaled buffer while the pointer is computed from unrounded CSS size, this conversion can differ by sub-pixel rounding, not by an aspect error.

### 4.4 DPR, resize, and scroll

**Verified in code.** The pointer conversion uses CSS pixels and contains no DPR factor (`packages/glaze/src/core/view/coordinates.ts:8-45`). The drawing buffer uses:

```text
dpr          = globalThis.devicePixelRatio || 1
bufferWidth  = max(1, round(cssWidth  * dpr))
bufferHeight = max(1, round(cssHeight * dpr))
```

Source: `packages/glaze/src/core/engine/Engine.ts:38-50`.

**Verified in code.** DPR is sampled during Engine construction and `resize()`, not subscribed to independently (`packages/glaze/src/core/engine/Engine.ts:97-100`, `packages/glaze/src/core/engine/Engine.ts:143-150`). The Engine test verifies a CSS `200 × 100` rectangle at DPR 2 produces `uResolution = [400, 200]` (`packages/glaze/src/core/engine/Engine.test.ts:94-150`).

**Verified in code.** `resize()` rewrites the buffer and invalidates only when the rounded physical dimensions change (`packages/glaze/src/core/engine/Engine.ts:143-150`). Core Engine installs no resize observer. In production React, `GlazeCanvas` owns a `ResizeObserver` and calls `engine.resize()` (`packages/glaze/src/react/GlazeCanvas.tsx:58-62`).

**Verified in code.** Stored pointer coordinates are not recomputed by `resize()`, and no scroll listener exists in the input event list (`packages/glaze/src/core/engine/Engine.ts:143-150`, `packages/glaze/src/core/input/InputManager.ts:53-60`). A subsequent pointer event re-reads the current rectangle, so scrolling followed by movement computes the correct new local position.

### 4.5 Scene-to-world and view ranges

**Verified in code.** The repository's shaders use this common camera convention:

```glsl
world = uViewCenter + scene / uViewZoom;
```

Sources: `packages/glaze/src/scenarios/conway/display.glsl:12-17`, `packages/automa/src/shaders/display.glsl:14-17`, `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:10-13`, `packages/art-canvas/src/experiments/shader-drawing/fragment.glsl:27-32`.

**Verified in code.** `View` defaults to center `(0, 0)`, zoom `1`, and unbounded `maxZoom` (`packages/glaze/src/core/view/View.ts:3-4`, `packages/glaze/src/core/view/View.ts:18-30`). The initial zoom must be finite and greater than zero (`packages/glaze/src/core/view/View.ts:21-23`). There is no minimum-zoom option and no general finite/NaN validation of later center values or `maxZoom`.

**Verified in code.** `View.reset()` restores defensive copies of the initial center and zoom (`packages/glaze/src/core/view/View.ts:77-81`). External consumers use this through `useView`; for example, naive Fracture resets its view (`packages/fracture/src/experiments/mandelbroot-naive/Controls.tsx:7-13`).

### 4.6 Pointer defaults and lifecycle summary

**Verified in code.** The practical lifecycle is:

```text
new Pointer()
    current = (0, 0); previous = (0, 0); pressed = false
    -> pointermove: current = last event position
    -> pointerdown(button 0): current = previous = down position; pressed = true
    -> rendered frame: shaders see current/previous; then previous = current
    -> pointerup/cancel/leave with button 0: pressed = false
```

Sources: `packages/glaze/src/core/pointer/Pointer.ts:15-64`, `packages/glaze/src/core/engine/Engine.ts:294-315`, `packages/glaze/src/core/engine/Engine.ts:319-328`.

**Interpretation.** There is no "pointer is present/hovering" state. After the cursor leaves the canvas, the last position remains the uniform value, and the initial `(0, 0)` is indistinguishable from a genuine hover at the center.

---

## 5. Pitfalls, limitations, and defects

Severity is a proposed interpretation of consumer impact, not a statement of author intent.

### S1 — Medium: terminal pointer events use a left-button gate and no pointer identity

**Verified in code.** `pointercancel` and `pointerleave` are routed to the same handler set as `pointerup` (`packages/glaze/src/core/input/InputManager.ts:53-60`). The pointer release handler rejects any event whose `button` is not `0` and takes no pointer ID (`packages/glaze/src/core/engine/Engine.ts:309-314`). Drawing has no pointer capture, unlike pan (`packages/glaze/src/core/engine/Engine.ts:217-232`, `packages/glaze/src/core/engine/Engine.ts:294-315`).

**Verified in code.** The stored `Pointer` object is external to the Engine. Disposal detaches listeners but does not reset `pressed`, position, or previous position (`packages/glaze/src/core/engine/Engine.ts:268-283`, `packages/glaze/src/core/pointer/Pointer.ts:15-18`).

**Interpretation — definite release-policy defect.** Browser non-button-change events conventionally carry `button = -1`, so a drag cancelled or ended by leaving the canvas can leave `uPointerPressed = 1` and continue painting at the stale segment. Even when a release does occur, moving outside the canvas without capture can miss further moves/up events. A persistent pointer passed to a replacement Engine can therefore start already pressed. This is most damaging for touch/stylus cancellation.

**Verified in code.** The default canvas style has no `touch-action` declaration (`packages/glaze/src/react/GlazeCanvas.tsx:72-77`). The scenario stage is scrollable and likewise declares none; its `touchAction: 'none'` rule belongs only to the panel resize handle (`packages/ui/src/components/ExperimentLayout.tsx:40-56,112-141`). Pan's `preventDefault()` on pointer down does not establish a CSS touch-action policy (`packages/glaze/src/core/engine/Engine.ts:217-232`).

**Interpretation — touch amplifier, not browser-validated.** On touch browsers that interpret a canvas drag as scrolling or pinch zoom, the gesture can end in `pointercancel`; combined with the button gate above, this makes the stuck-pressed path more likely and can prevent drawing or panning. The audit did not run a touch browser, so gesture frequency and exact cancellation behavior require platform validation.

### S2 — Medium: shared pointer state is not pointer-ID or primary-pointer scoped

**Verified in code.** Every `pointermove` updates the same shared position, and every `pointerdown` with button `0` calls `press`, with no `pointerId` or `isPrimary` check (`packages/glaze/src/core/engine/Engine.ts:294-315`). Pan tracks one pointer ID, but another matching-button down replaces it and sets new capture without releasing the old one (`packages/glaze/src/core/engine/Engine.ts:217-232`). There is no arbitration between a drawing press and a pan press on the same button (`packages/glaze/src/core/input/InputManager.ts:9-11`).

**Interpretation — defect for multi-pointer use, limitation if mouse-only is intended.** A second touch or pointing device can move a stroke, release another contact's press, or steal pan capture. If single-pointer/mouse-only is the current contract, it should be documented; otherwise primary-pointer/active-ID policy is missing.

### S3 — Medium: stored scene coordinates become stale after layout changes without a new pointer event

**Verified in code.** Scene coordinates are written only on pointer down/move (`packages/glaze/src/core/engine/Engine.ts:294-315`). `resize()` changes only the drawing buffer and does not recompute stored pointer coordinates (`packages/glaze/src/core/engine/Engine.ts:143-150`). There is no scroll listener (`packages/glaze/src/core/input/InputManager.ts:53-60`).

**Verified in code.** The next event uses the fresh rectangle, so ordinary scroll-then-move is correct (`packages/glaze/src/core/engine/Engine.ts:34-36`).

**Interpretation — definite state-synchronization defect for hover-driven rendering.** After the canvas resizes or moves under a stationary cursor, later frames can combine the new `uResolution`/world mapping with an old scene position until another pointer event arrives. This is not a DPR conversion error; it is missing invalidation/reprojection of stored pointer state.

### S4 — Medium: view controls can mutate a different view from the rendered one

**Verified in code.** Engine snapshots and subscribes only its constructor `view` (`packages/glaze/src/core/engine/Engine.ts:107-110`, `packages/glaze/src/core/engine/Engine.ts:285-292`, `packages/glaze/src/core/engine/Engine.ts:335-357`). `bindViewControls(view)` mutates the view argument supplied to it (`packages/glaze/src/core/engine/Engine.ts:180-266`). `CameraControls` prefers an explicit `view` prop over the provider view (`packages/glaze/src/react/CameraControls.tsx:42-56`), and its test proves the provider view remains unchanged in that case (`packages/glaze/src/react/CameraControls.test.tsx:83-106`).

**Interpretation.** With a differing override and no other subscription, interaction changes neither `uViewCenter`/`uViewZoom` nor scheduling. This can look like a live camera control while the rendered scene stays static. No current external production call site uses the override.

### S5 — Medium: `View` validates initial zoom but not `maxZoom`

**Verified in code.** The constructor rejects a nonpositive or non-finite initial zoom (`packages/glaze/src/core/view/View.ts:21-23`). `maxZoom` is stored directly and defaults to positive infinity, with no finite/positive validation (`packages/glaze/src/core/view/View.ts:29`). `zoomAt` computes:

```text
nextZoom = min(currentZoom * factor, maxZoom)
```

and assigns it whenever it differs from `currentZoom` (`packages/glaze/src/core/view/View.ts:57-75`).

**Interpretation — definite invariant defect.** A `maxZoom` of `0`, a negative number, or `NaN` can turn a valid zoom/center pair into zero, negative, or NaN values on the first zoom. This violates the otherwise positive-zoom camera convention and can propagate invalid `uViewZoom`/`uViewCenter` uniforms. No test covers an invalid `maxZoom`.

### S6 — Medium: Equalizer's scene-to-UV conversion is landscape-only

**Verified in code.** The Equalizer shader computes:

```glsl
float aspect = uResolution.x / uResolution.y;
vec2 pointer = (uPointerPosition / aspect) * 0.5 + 0.5;
```

and uses `pointer.x` for both the highlighted column and the vertical line (`packages/art-canvas/src/experiments/equalizer/fragment.glsl:49-57`, `packages/art-canvas/src/experiments/equalizer/fragment.glsl:71-74`).

**Verified in code.** The correct bottom-origin conversion divides only the larger-axis scene coordinate by aspect in landscape; in portrait the x term must not be divided (section 4.3).

**Interpretation — definite consumer defect.** In landscape, `pointer.x` is correct but `pointer.y` would be wrong; it is unused. In portrait, the displayed pointer column and line are horizontally wrong. The `clamp` on the column hides some out-of-range cases but does not fix the line. This is a defect in the Equalizer consumer, not evidence that `uPointerPosition` has the wrong core convention.

### S7 — Low: unbinding or disposal does not release active pan capture

**Verified in code.** Pan capture is set on down and released only by a later merged up/cancel/leave event with the active pointer ID (`packages/glaze/src/core/engine/Engine.ts:217-257`). The unbind closure and `InputManager.dispose()` remove subscriptions/listeners without a capture-release step (`packages/glaze/src/core/engine/Engine.ts:261-265`, `packages/glaze/src/core/input/InputManager.ts:108-115`).

**Verified in code.** There is also no `lostpointercapture` listener (`packages/glaze/src/core/input/InputManager.ts:53-60`).

**Interpretation.** Unmounting controls or the Engine during an active drag can leave browser capture until the platform releases it, and a lost capture can leave the internal active pointer ID armed. Frequency is low, but it is a lifecycle cleanup gap rather than intended behavior.

### S8 — Low: zoom-factor and wheel-granularity edge cases

**Verified in code.** `CameraControls` documents `zoomFactor > 1`, but no code validates it (`packages/glaze/src/react/CameraControls.tsx:29-32`, `packages/glaze/src/core/engine/Engine.ts:185-213`). `View.zoomAt` silently rejects factors that are `<= 0`, non-finite, or exactly `1` (`packages/glaze/src/core/view/View.ts:57-64`). A factor in `(0, 1)` is accepted and reverses wheel direction.

**Verified in code.** Each nonzero wheel event contributes one sign-based step; `deltaY` magnitude and `deltaMode` are ignored (`packages/glaze/src/core/engine/Engine.ts:198-213`).

**Interpretation.** Invalid configuration fails silently rather than loudly, and high-resolution/two-dimensional wheel devices produce one step per event regardless of physical distance. This is a validation/config limitation and input-feel limitation, not a coordinate-correctness defect.

### S9 — Medium: DPR-only changes have no dedicated input/rerender trigger

**Verified in code.** DPR is read only in construction and `resize()`; core installs no DPR/media-query listener, and React observes element size (`packages/glaze/src/core/engine/Engine.ts:38-50`, `packages/glaze/src/react/GlazeCanvas.tsx:58-62`).

**Interpretation — Engine-level limitation relevant here.** Moving a window between displays can leave `uResolution` stale if the browser fires no size observer. A public `resize()` call repairs it. Pointer scene coordinates are DPR-independent, so this does not corrupt their meaning directly; it affects the physical scale used by scene/UV shader conversions.

### S10 — Medium: provider recreation can reset default pointer/camera state in real consumers

**Verified in code.** `GlazeProvider` creates all unspecified default controllers inside one memo whose dependencies include every override (`packages/glaze/src/react/GlazeProvider.tsx:17-27`). `GlazeCanvas` recreates the Engine whenever a controller identity changes (`packages/glaze/src/react/GlazeCanvas.tsx:65-70`).

**Verified in code.** Equalizer constructs a new `Uniforms` on every parameter render and leaves view/pointer defaulted (`packages/art-canvas/src/experiments/equalizer/Experiment.tsx:11-19`); Shader Drawing constructs a new `Uniforms` and leaves view defaulted (`packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:29-42`).

**Interpretation — integration defect owned by the React facade.** A slider update in those consumers can create a fresh default `Pointer`/`View`, reset previous-position history and camera state, and recreate the Engine. This is cross-domain evidence, not a defect in `Pointer` or `View` itself.

### Design limitations and non-defects

**Verified in code.** The following are deliberate or currently documented behaviors, not established defects:

- `uPointerPosition` is scene coordinates, not UV or Shadertoy pixel coordinates (`packages/glaze/src/core/view/coordinates.ts:3-18`, `packages/glaze/src/core/engine/Engine.ts:66-73`).
- The Shadertoy adapter does not implement `iMouse`; its wrapper declares only time/resolution/frame uniforms and its scope note says `iMouse` is not implemented (`packages/glaze/src/core/shadertoy/wrap.ts:10-28`, `packages/glaze/docs/notes/shadertoy-reference.md:53-58`).
- Multiple pointer events before one frame coalesce; intermediate path points are not retained (`packages/glaze/src/core/time/FrameScheduler.ts:90-115`, `packages/glaze/src/core/pointer/Pointer.ts:58-64`).
- A zero-sized canvas maps a pointer position to the scene origin rather than reporting an error (`packages/glaze/src/core/view/coordinates.ts:8-18`).
- The initial `(0,0)` pointer is a neutral center, not an absent-pointer marker (`packages/glaze/src/core/pointer/Pointer.ts:4`, `packages/glaze/src/core/pointer/Pointer.ts:15-19`).

**Interpretation.** The original `uPointerPosition` column-offset investigation reflects a missing scene-to-UV conversion in a shader, not an aspect multiplication hidden inside the uniform path. Keeping the scene convention and fixing shader conversions is consistent with the current code and tests.

---

## 6. Exhaustive usages in other packages

### 6.1 Direct external core imports

**Verified in code.** A repository-wide import search found exactly two direct imports of this domain outside `packages/glaze`:

1. Naive Fracture imports `View` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:1`) and supplies it to the provider (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13-27`).
2. Perturbation Fracture imports `View` (`packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:2`), configures `maxZoom` for float32 safety (`packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:18-30`), resets it (`packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:33-36`), and subscribes to it for orbit re-anchoring (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:60-114`).

No external direct import of `InputManager`, `Pointer`, or `coordinates` was found. `InputManager` and the coordinate helpers are consumed by Engine internally and by public-export/tests (`packages/glaze/src/core/engine/Engine.ts:1-12`, `packages/glaze/src/tests/publicExports.test.ts:3-17`).

### 6.2 Every external canvas composition

**Verified in code.** An omitted provider controller prop produces a fresh default object; an explicit instance is shared, and `null` disables view/pointer (`packages/glaze/src/react/GlazeProvider.tsx:17-27`). The nine external `GlazeProvider`/`GlazeCanvas` compositions and their dependence on this domain are:

| Package / experiment               | Pointer/view involvement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Automa                             | Default view and pointer, plus `CameraControls` (`packages/automa/src/Experiment.tsx:68-75`). Brush converts pointer/previous-pointer to world/cell coordinates (`packages/automa/src/shaders/brush.glsl:9-13`, `packages/automa/src/shaders/brush.glsl:29-38`). Display and grid reconstruct scene/world from `uResolution`, `uViewCenter`, and `uViewZoom` (`packages/automa/src/shaders/display.glsl:13-17`, `packages/automa/src/shaders/grid.glsl:27-32`).                                         |
| Fracture — naive Mandelbrot        | Custom `View`, pointer and clock disabled, `CameraControls` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13-27`). Shader maps scene to Mandelbrot `c` with `uViewCenter + scene / uViewZoom` (`packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:10-13`).                                                                                                                                                                                                       |
| Fracture — perturbation Mandelbrot | Custom bounded `View`, pointer and clock disabled, `CameraControls` (`packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:22-50`). Shader uses the same scene/world mapping (`packages/fracture/src/experiments/mandelbroot-pertubation/fragment.glsl:28-34`).                                                                                                                                                                                                                     |
| Art Canvas — Cobweb                | Pointer and view explicitly disabled (`packages/art-canvas/src/experiments/cobweb/Experiment.tsx:16`); no CameraControls.                                                                                                                                                                                                                                                                                                                                                                               |
| Art Canvas — Guilloché             | Pointer and view explicitly disabled (`packages/art-canvas/src/experiments/guilloche/Experiment.tsx:44`); no CameraControls.                                                                                                                                                                                                                                                                                                                                                                            |
| Art Canvas — Folded Space          | Pointer and view explicitly disabled (`packages/art-canvas/src/experiments/folded-space/Experiment.tsx:15`); no CameraControls.                                                                                                                                                                                                                                                                                                                                                                         |
| Art Canvas — Equalizer             | Default pointer, null clock, no explicit view (`packages/art-canvas/src/experiments/equalizer/Experiment.tsx:18`). Shader is the only external direct `uPointerPosition` consumer (`packages/art-canvas/src/experiments/equalizer/fragment.glsl:7`, `packages/art-canvas/src/experiments/equalizer/fragment.glsl:49-57`). UI subscribes to `Pointer.position` (`packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20`, `packages/art-canvas/src/experiments/equalizer/Controls.tsx:48-50`). |
| Art Canvas — Shader Drawing        | Default view, pointer disabled, `CameraControls` (`packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:40-50`). Shader maps screen scene to world (`packages/art-canvas/src/experiments/shader-drawing/fragment.glsl:27-32`).                                                                                                                                                                                                                                                             |
| Randomart UI                       | Default view/pointer are created by the provider, but no `CameraControls` is installed and the Shadertoy adapter consumes only time/resolution/frame values (`packages/randomart-ui/src/Experiment.tsx:11-18`, `packages/randomart-ui/src/components/Scene.tsx:46-65`, `packages/glaze/src/core/shadertoy/adapter.ts:105-116`).                                                                                                                                                                         |

### 6.3 Shaders whose behavior depends on these semantics

**Verified in code.** These shaders reproduce the scene convention from physical resolution and therefore depend on `uResolution`, `uViewCenter`, `uViewZoom`, and/or pointer uniforms:

- Conway display: `packages/glaze/src/scenarios/conway/display.glsl:12-17`.
- Conway grid: `packages/glaze/src/scenarios/conway/grid.glsl:25-28`.
- Conway brush: pointer and previous pointer are transformed with the current view (`packages/glaze/src/scenarios/conway/brush.glsl:33-40`).
- Fractal scenario: `packages/glaze/src/scenarios/fractal/Scene.tsx:15-18`.
- Automa display/grid/brush: `packages/automa/src/shaders/display.glsl:13-17`, `packages/automa/src/shaders/grid.glsl:27-32`, `packages/automa/src/shaders/brush.glsl:29-38`.
- Fracture naive and perturbation: `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:10-13`, `packages/fracture/src/experiments/mandelbroot-pertubation/fragment.glsl:28-34`.
- Shader Drawing: `packages/art-canvas/src/experiments/shader-drawing/fragment.glsl:27-32`.
- SpeedLab reconstructs scene but intentionally disables pointer/view controllers (`packages/glaze/src/scenarios/speedlab/Scene.tsx:46-48`, `packages/glaze/src/scenarios/speedlab/Scenario.tsx:18-23`).

**Interpretation.** Changing the scene normalization, pointer y direction, or view mapping would require coordinated changes across these shaders and their tests. The Equalizer additionally depends on its own landscape-only conversion.

---

## 7. Tests and missing coverage

### 7.1 Existing direct coverage

**Verified in code.**

- `InputManager` dispatches all six DOM event kinds, stops after wheel unsubscribe, and detaches on dispose (`packages/glaze/src/core/input/InputManager.test.ts:13-58`).
- `Pointer` tests cover neutral initial state, defensive copying, previous-position retention through `endFrame`, press alignment, idempotent release, move deduplication, and unsubscribe (`packages/glaze/src/core/pointer/Pointer.test.ts:6-62`).
- Coordinate tests cover landscape centering/y direction, zero-size viewport, rectangle offsets, and delta conversion including the null case (`packages/glaze/src/core/view/coordinates.test.ts:10-38`).
- `View` tests cover initial-zoom validation, pan scaling, zoom-at-point, `maxZoom` clamping, reset copying, no-op suppression, and subscriptions (`packages/glaze/src/core/view/View.test.ts:6-73`).
- Engine tests cover DPR snapshot uniforms, pointer routing/history, default wheel/pan, disabled controls, resize, frame-listener unsubscribe and public invalidation, view invalidation, and post-disposal no-ops (`packages/glaze/src/core/engine/Engine.test.ts:94-155`, `packages/glaze/src/core/engine/Engine.test.ts:157-211`, `packages/glaze/src/core/engine/Engine.test.ts:213-283`, `packages/glaze/src/core/engine/Engine.test.ts:285-321`, `packages/glaze/src/core/engine/Engine.test.ts:323-391`, `packages/glaze/src/core/engine/Engine.test.ts:393-410`).
- `CameraControls` tests cover provider-view interaction, explicit-view precedence, and both controls disabled (`packages/glaze/src/react/CameraControls.test.tsx:38-147`).

### 7.2 Missing coverage

The following paths are not directly asserted. These are coverage observations, not claims that every untested path is defective.

- **Pointer terminal events:** no Engine test dispatches `pointercancel` or `pointerleave`, uses a non-zero `button` value for those events, checks pointer identity, or verifies state after an active press and disposal.
- **Pointer presence/identity:** no multi-pointer, `isPrimary`, non-left release, second-contact press, or captureless left-drag-outside test.
- **Coordinate edges:** no portrait or square range test, no out-of-canvas event, no both-dimensions-zero case, and no landscape/portrait pointer-to-UV equivalence test.
- **Stale state:** no test that resize or scroll leaves a stored scene coordinate unchanged, and no test showing the next event repairs it.
- **DPR/layout:** no DPR-only change with unchanged CSS rectangle and no transformed/offset rectangle update between two events.
- **View validation:** no invalid `maxZoom`, `maxZoom` below current zoom, non-finite `setCenter`, cursor/delta, or overflow/underflow edge test.
- **Camera lifecycle:** no test for cancel/leave release of pan, active-drag unbind/dispose capture release, custom `panButton`, one-control-only configuration, invalid `zoomFactor`, wheel `deltaMode`/magnitude, or invalidation when the bound view differs from the constructor view.
- **Frame history:** no test with multiple moves between frames, no movement between frames, a failed render before `endFrame`, or programmatic `Pointer.move()` outside `[-1, 1]` after manual normalization.
- **Real platform behavior:** pointer capture, browser cancellation `button` values, touch gestures and CSS `touch-action`, and visual alignment after resize/scroll require browser validation; the current suites use jsdom and mocks (`packages/glaze/src/core/input/InputManager.test.ts:1`, `packages/glaze/src/core/engine/Engine.test.ts:30-52`).

---

## 8. Glossary proposals

The root glossary already defines Pointer, Previous position, View, and Frame environment (`docs/GLOSSARY.md:119-135`). The following additions or clarifications would remove ambiguity found here:

- **Scene coordinates**: centered, y-up coordinates normalized so `[-1, 1]` spans the smaller canvas CSS side; not UV or drawing-buffer pixels.
- **Canvas-local coordinates**: position relative to the canvas rectangle's top-left in CSS pixels.
- **Client coordinates**: browser-viewport coordinates carried by DOM pointer/wheel events.
- **Drawing-buffer resolution**: physical `canvas.width`/`canvas.height` after DPR rounding; the meaning of `uResolution`.
- **Scene-to-UV conversion**: the shader-side conversion from scene coordinates to bottom-origin UV using `min(uResolution.x, uResolution.y)`.
- **World coordinates**: experiment units obtained by `uViewCenter + scene / uViewZoom`; not produced automatically by `View`.
- **Pointer frame history**: the one-segment pair `(previousPosition, position)` reset after each successful rendered frame.
- **Pointer capture**: the browser binding that keeps pan events targeted at the canvas; currently used for pan but not drawing.
- **Render-on-demand camera**: the contract that a constructor-view mutation invalidates the scheduler while a view bound only to controls may not.

---

## 9. Author-only questions

1. Is this domain intentionally mouse/single-pointer only? If not, what are the desired primary-pointer, pointer-ID, and multi-touch policies?
2. Should `pointercancel`/`pointerleave` release the left button regardless of `event.button`, and should drawing use pointer capture like pan?
3. Should a resize or scroll reproject the stored pointer position, or is "last event until the next event" the intended hover contract?
4. Is there meant to be an absent/hovering pointer state, or is the neutral `(0, 0)` center intentional before and after pointer presence?
5. Should `View` validate `maxZoom` and later numeric mutations as strictly as initial zoom, and should `zoomFactor` be validated at the binding boundary?
6. Is a `CameraControls` view override that differs from the rendered provider view a supported auxiliary-state feature?
7. Should wheel input consider magnitude/`deltaMode`, or is one step per nonzero event the desired interaction?
8. Is the Equalizer's landscape-only conversion scheduled for correction, and would a shared GLSL scene-to-UV helper or `uPointerUv` be preferable?
9. Should engine disposal release pointer pressed state and active capture, or are controllers entirely the external owner's responsibility?
10. Should the canvas or stage set `touch-action: none` (or a narrower gesture policy) so touch drawing and panning can work, or is touch explicitly out of scope?

---

## 10. Cross-domain checks

- **`uPointerPosition.md` reconciliation:** its full DOM → scene → uniform path, centered/y-up scene convention, landscape ranges, DPR independence, lack of smoothing, and "previous rendered frame" timing are confirmed by the current sources cited above. Its statement that no aspect multiplication is added later is confirmed by the direct `uniform2f` upload path. Its Equalizer portrait warning is confirmed as a real consumer defect. Its conclusion that the core uniform is a deliberate, coherent convention is supported by explicit JSDoc and tests; whether the isotropic motivation was an explicit design decision remains an author-only interpretation.
- **Engine:** an exception during `buildFrameContext`/`frameUniforms` or `runtime.render` skips `pointer.endFrame()` for that frame because it is called only after `runtime.render()` returns (`packages/glaze/src/core/engine/Engine.ts:320-328`). An exception in a frame listener runs after `endFrame()` and therefore does not affect pointer history, although it still skips scheduler rescheduling (`packages/glaze/src/core/engine/Engine.ts:326-332`).
- **React:** provider/controller identity replacement can recreate default View/Pointer objects, as described in S10. That React-facing issue should be reconciled with the React facade audit rather than fixed as a `Pointer`/`View` bug.
- **Pipeline:** offscreen target dimensions differ from `uResolution` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:743-753`). Automa's brush deliberately uses canvas-derived physical scale to map pointer world coordinates into state cells (`packages/automa/src/shaders/brush.glsl:29-34`); generic offscreen shaders must not assume `uResolution` is the active target size.
- **Shadertoy:** there is currently no `iMouse` compatibility path to preserve (`packages/glaze/src/core/shadertoy/wrap.ts:10-28`, `packages/glaze/docs/notes/shadertoy-reference.md:53-58`).
- **Time:** pointer changes invalidate a sleeping scheduler; multiple changes before one animation frame coalesce, and a running clock keeps rendering even without input (`packages/glaze/src/core/time/FrameScheduler.ts:90-115`).

---

## 11. Completion statement and principal verified defects

This report is complete and self-contained for the assigned domain. All cited files and line ranges were checked against the current working tree; no test, build, browser, or GPU command was run, and `uPointerPosition.md` was not modified.

The principal verified findings are:

1. **Medium — S1:** cancel/leave release is gated on `button === 0`, drawing has no capture, and disposal does not reset external pointer state.
2. **Medium — S2:** shared pointer/pan state has no pointer-ID or primary-pointer policy.
3. **Medium — S3:** stored scene coordinates are not repaired after resize or scroll without a new pointer event.
4. **Medium — S4:** view controls can mutate a view other than the Engine-rendered view.
5. **Medium — S5:** `View.maxZoom` is not validated and can corrupt zoom/center state.
6. **Medium — S6:** the Equalizer's pointer-to-UV conversion is incorrect in portrait.
7. **Low — S7:** unbind/disposal can leave active pan capture.
8. **Low — S8:** invalid zoom-factor configuration is silently accepted or neutralized, and wheel granularity is sign-only.
9. **Medium — S9/S10:** DPR-only changes and React provider recreation can leave resolution/input camera state stale; both are cross-domain lifecycle limitations.
