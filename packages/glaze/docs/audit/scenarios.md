# Glaze scenario workbench — documentary audit

**Scope.** `packages/glaze/src/scenarios/**` (registry, scenario root, the five scenarios and their shaders/controls), `packages/glaze/src/App.tsx`, `packages/glaze/src/main.ts`, and the scenario-level seams of the React facade (`GlazeProvider`, `GlazeCanvas`, `CameraControls`, `Fps`, hooks) where the scenarios determine actual usage. Core Engine, time, pipeline, input, view, pointer, and Shadertoy internals are cited only where the scenarios observe them; their full audits are [engine.md](./engine.md), [time.md](./time.md), [pipeline.md](./pipeline.md), [scene-input.md](./scene-input.md), and [shadertoy.md](./shadertoy.md).

**Method and evidence labels.** This is a static audit: source, tests, package metadata, and existing audit reports were read, but no test, build, browser session, or shader compilation was run. **Verified in code** means the stated control flow, value, or text is directly present at the cited location in the current working tree; it does not mean a program was executed. **Interpretation** marks inferred intent, impact, or risk. Defect IDs in this report use the prefix `SCN-` to stay disjoint from the other reports' series (`F*`, `R*`, `P*`, `T*`, `S*`, `ST-*`).

---

## 1. What the scenario workbench is for, in simple language

**Verified in code.** `@repo/glaze` is both a library and its own Vite application. The package's `index.html` boots `src/main.ts` (`packages/glaze/index.html:19-21`), which renders `<App />` in `StrictMode` under an `ErrorAnnouncerProvider` (`packages/glaze/src/main.ts:9-18`). `App` wraps the scenario root in the shared `ExperimentWrapper`/`ErrorBoundary` chrome (`packages/glaze/src/App.tsx:6-15`). The scenario root renders a `Select` and mounts the currently chosen scenario with that selector as a prop (`packages/glaze/src/scenarios/Scenario.tsx:7-23`).

The registry defines five scenarios, lazy-loaded one per chunk (`packages/glaze/src/scenarios/registry.ts:22-60`):

| id             | label          | What it validates (per code comments and structure)                                                                          |
| -------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `conway`       | `conway`       | "minimal Conway validating init/tick/frame cadences and ping-pong" (`packages/glaze/src/scenarios/conway/Scenario.tsx:18`)   |
| `fractal`      | `fractal`      | "Mandelbrot validating View, pan/zoom, and on-demand rendering" (`packages/glaze/src/scenarios/fractal/Scenario.tsx:12`)     |
| `shadertoy`    | `shadertoy`    | "first minimal Shadertoy validating the `<GlazeCanvas>` facade" (`packages/glaze/src/scenarios/shadertoy/Scenario.tsx:11`)   |
| `speedlab`     | `speed lab`    | "makes the tick interval and the speed observable side by side" (`packages/glaze/src/scenarios/speedlab/Scenario.tsx:14-17`) |
| `post-process` | `post process` | declarative multi-pass pipeline with offscreen resources (`packages/glaze/src/scenarios/post-process/Scene.tsx:56-93`)       |

The package README confirms the intent: "The reference experiments are Conway (a cellular automaton), Fractal (a Mandelbrot viewer), Shadertoy (an adapter smoke test) and the SpeedLab frame-uniform prototyping lab" (`packages/glaze/README.md:14-17`). The README names four; the fifth (post-process) exists only in the registry.

**Interpretation.** The workbench is the library's living documentation: each scenario is a small, complete usage example of one or two Glaze features, wired the way a consumer would wire them. Its quality therefore matters twice — as a working app and as the pattern consumers copy.

---

## 2. Example API and usage patterns

### 2.1 Scenarios are application examples, not package exports

**Verified in code.** None of the scenario code is reachable through the package surface:

- The `exports` map covers only `./react/*`, `./react/hooks`, and `./core/{engine,input,pipeline,pointer,shadertoy,time,view}/*` (`packages/glaze/package.json:6-16`). There is no `./scenarios/*` entry, so subpath imports such as `@repo/glaze/scenarios/registry` fail resolution from outside the package.
- The public-export regression test enumerates only core and React entry points (`packages/glaze/src/tests/publicExports.test.ts:1-31,33-69`).
- Scenario files import Glaze modules through **relative** paths (`../core/...`, `../react/...`), not through the package self-name — e.g. `packages/glaze/src/scenarios/conway/Scenario.tsx:5-9`. Consumers must use the `@repo/glaze/...` subpaths instead (compare `packages/automa/src/components/Scene.tsx:1-2`).

This matches the repository glossary, which defines **Scenario** as "an internal development use case used to build, inspect, or verify a library or app in isolation. It is not a user-facing Experiment" (`docs/GLOSSARY.md:20-21`). The scenario root and registry are app wiring; the per-scenario files are the closest thing Glaze has to canonical usage examples.

### 2.2 The scenario entry contract

**Verified in code.** A scenario is a React component receiving one prop:

```tsx
export interface ScenarioProps {
    selector: ReactNode;
}
```

(`packages/glaze/src/scenarios/types.ts:3-5`.) Registry entries are `{ id, label, Scenario }` where `Scenario` is a `ComponentType<ScenarioProps>` built with `lazy(() => import(...))` (`packages/glaze/src/scenarios/registry.ts:6-10,12-20`). Lookup helpers:

- `getScenarioEntry(id)` falls back to the Conway default for unknown ids (`packages/glaze/src/scenarios/registry.ts:65-71`);
- `scenarioOptions` projects `{ value: id, label }` for the `Select` (`packages/glaze/src/scenarios/registry.ts:73-75`).

The selector is created once by the scenario root (`packages/glaze/src/scenarios/Scenario.tsx:11-20`) and each scenario is responsible for rendering it inside its own control panel — every scenario does (`packages/glaze/src/scenarios/conway/Scenario.tsx:27-33`, `fractal/Scenario.tsx:16-28`, `shadertoy/Scenario.tsx:19-31`, `speedlab/Scenario.tsx:21-33`, `post-process/Scenario.tsx:14-28`).

**Interpretation.** Because `getScenarioEntry` returns a different component type, switching the select unmounts the entire previous scenario tree — provider, controllers, and Engine included — and mounts a fresh one. Controllers are never shared across scenarios.

### 2.3 The common scenario skeleton

**Verified in code.** Every scenario composes the same three layers:

1. **Stable controllers** created in `useState` initializers (one per scenario lifetime) and passed to a single `GlazeProvider`, with `null` to disable a controller explicitly (`packages/glaze/src/react/GlazeProvider.tsx:17-26`):
    - Conway: `clock`, `uniforms` provided; view/pointer default (`conway/Scenario.tsx:20-26`);
    - Fractal: `view` provided; `pointer={null}` and `clock={null}` (`fractal/Scenario.tsx:14-17`);
    - Shadertoy: `view={null}` only; clock and pointer default (`shadertoy/Scenario.tsx:20`);
    - SpeedLab: `clock` provided; `pointer={null}` and `view={null}` (`speedlab/Scenario.tsx:19-22`);
    - Post-process: `uniforms` and `pointer={null}`; clock defaults (`post-process/Scenario.tsx:12-15`).
2. **`ExperimentLayout`** from `@repo/ui`, which renders the stage (children wrapped in an `ErrorBoundary`) beside a collapsible panel holding the selector and the scenario's `Controls` (`packages/ui/src/components/ExperimentLayout.tsx:221-279`).
3. **A `Scene` component** rendering one `GlazeCanvas` with the scenario pipeline, optional `frameUniforms`, an `onError` handler, and an explicit full-size style; several scenarios overlay a `role="alert"` error box fed by `onError` (`conway/Scene.tsx:63-89`, `shadertoy/Scene.tsx:18-48`, `speedlab/Scene.tsx:143-170`, `post-process/Scene.tsx:95-124`). Fractal's Scene has the same shape (`fractal/Scene.tsx:55-84`).

Camera interaction is added declaratively where a `View` exists: Conway and Fractal render `<CameraControls enablePan enableZoom />` as a sibling of the layout (`conway/Scenario.tsx:37`, `fractal/Scenario.tsx:28`). `CameraControls` binds `engine.bindViewControls` once an Engine appears; pan uses the middle button by default and zoom the wheel, centered on the cursor (`packages/glaze/src/react/CameraControls.tsx:22-33,46-56`; `packages/glaze/src/core/engine/Engine.ts:180-215`).

### 2.4 Actual usage summary

| Scenario     | Pipeline source                                               | `frameUniforms`                         | Clock                              | Pointer / View                        | Controls mutate                                                              |
| ------------ | ------------------------------------------------------------- | --------------------------------------- | ---------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------- |
| Conway       | static `CONWAY_PIPELINE` (`conway/Scene.tsx:13-58`)           | none                                    | provided, 8 ticks/s, starts paused | both default (present)                | pause/step/reset, `uBrushRadius`, `uShowGrid` (`conway/Controls.tsx:17-33`)  |
| Fractal      | static single pass, inline shader (`fractal/Scene.tsx:44-53`) | none                                    | `null` (frozen)                    | `pointer=null`, view provided         | `view.reset()` only (`fractal/Controls.tsx:10-12`)                           |
| Shadertoy    | `adapter.description` (`shadertoy/Scene.tsx:23-28`)           | `adapter.frameUniforms`                 | default                            | pointer default, `view=null`          | pause; reset = clock + adapter + invalidate (`shadertoy/Controls.tsx:15-25`) |
| SpeedLab     | static 1×1-counter pipeline (`speedlab/Scene.tsx:88-119`)     | callback (`speedlab/Scene.tsx:132-141`) | provided, 8 ticks/s                | both `null`                           | pause/step, tick interval, speed (`speedlab/Controls.tsx:33-43,50-52`)       |
| Post-process | static 512² pipeline (`post-process/Scene.tsx:56-93`)         | none                                    | default                            | `pointer=null`, view default (unused) | pause/step, `uIntensity` (`post-process/Controls.tsx:13-29`)                 |

---

## 3. Internal operation and data flow, per scenario

Shared runtime recap (details owned by the other reports): `GlazeCanvas` constructs one `Engine` per mounted canvas, publishes it to the provider's store, observes resizes, and starts the scheduler; controllers come from the provider (`packages/glaze/src/react/GlazeCanvas.tsx:29-70`). Each rendered frame, the Engine snapshots the controllers into a `FrameContext`, merges the standard environment (`uResolution`, `uTime`, `uFrameDelta`, `uFrame`, optional `uView*` and `uPointer*`) with the `frameUniforms` callback result — callback values win on name collision — and calls `PipelineRuntime.render(ticksDue, environment)` (`packages/glaze/src/core/engine/Engine.ts:53-76,319-333`). The runtime executes passes in declaration order: `init` passes only after construction or `reset()`, `frame` passes once, `tick` passes `ticksDue` times (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:610-636,696-717`). A pass that reads the resource it targets runs on a ping-pong pair and swaps after drawing (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:50-56,719-727,763-768`).

### 3.1 Conway

**Pipeline** (`packages/glaze/src/scenarios/conway/Scene.tsx:13-58`): one resource `state`, 128×128, `wrap: 'repeat'`, hence RGBA8 with `NEAREST` filtering (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:175-201`). Five passes:

| Pass      | Cadence | Reads    | Target   | Blend   |
| --------- | ------- | -------- | -------- | ------- |
| `seed`    | `init`  | —        | `state`  | —       |
| `brush`   | `frame` | `uState` | `state`  | —       |
| `step`    | `tick`  | `uState` | `state`  | —       |
| `display` | `frame` | `uState` | `screen` | —       |
| `grid`    | `frame` | —        | `screen` | `alpha` |

`brush` and `step` both read and target `state`, so each execution ping-pongs: read the front texture, write the back, swap (`PipelineRuntime.ts:719-727,763-768`). Per rendered frame the sequence is: brush once, then `step` repeated `ticksDue` times (each repetition advances one generation), then display and grid (`PipelineRuntime.ts:704-717`; declaration order `conway/Scene.tsx:29-42`). Store uniforms: `uGridSize = [128, 128]`, `uBrushRadius = 1.5`, `uShowGrid = 0` (`conway/Scenario.tsx:21-23`).

**seed** — writes the initial pattern (`conway/seed.glsl:8-28`). Cell coordinates are relative to the texture center:

```glsl
vec2 origin = floor(0.5 * uGridSize);
vec2 cell = floor(gl_FragCoord.xy) - origin;
```

Five offsets — `(0,0), (1,0), (-1,1), (0,1), (0,2)` — are marked alive; everything else is dead. **Verified in code**: shifted to a common origin these cells are `.X. / XX. / .XX`, which is the R-pentomino mirrored across a horizontal axis (flipped upside down). The Game of Life is reflection-symmetric, so the dynamics are identical to the canonical shape (**Interpretation**: equivalence by symmetry; the shape itself is not the canonical orientation).

**brush** — injects pointer input (`conway/brush.glsl:23-42`). The texel's world position and the brush radius are:

```glsl
vec2 world = 2.0 * gl_FragCoord.xy / uGridSize - 1.0;
float brushRadius = uBrushRadius * 2.0 / uGridSize.x;
```

The pointer is converted with the same transform the display pass applies to fragments:

```glsl
vec2 pointer = uViewCenter + uPointerPosition / uViewZoom;
vec2 previousPointer = uViewCenter + uPointerPreviousPosition / uViewZoom;
```

(`conway/brush.glsl:35-36`.) A cell is painted when the left button is held and the texel's world point lies within `brushRadius` of the segment swept between the two pointer positions:

```glsl
bool paints =
    uPointerPressed > 0.5 &&
        distanceToSegment(world, previousPointer, pointer) < brushRadius;
```

(`conway/brush.glsl:38-40`; segment distance at `:15-21`.) `uPointerPressed` is the left button only — the Engine gates `press`/`release` on `event.button === 0` (`Engine.ts:300-315`) — so middle-button panning never paints. The previous position is aligned to the press point (`packages/glaze/src/core/pointer/Pointer.ts:41-48`) and advanced only after a rendered frame reads it (`Engine.ts:326-328`; `Pointer.ts:58-64`), which makes the stroke continuous across frames.

**step** — one Game of Life generation (`conway/step.glsl:9-25`). Neighbors are sampled with normalized coordinates plus wrap:

```glsl
vec2 coordinates = (gl_FragCoord.xy + offset) / uGridSize;
return texture(uState, coordinates).r;
```

Because `state` uses `wrap: 'repeat'`, the grid is a 128×128 torus. Life rules are evaluated with tolerance comparisons (`abs(neighbours - 2.0) < 0.5` etc., `conway/step.glsl:20-23`), which is exact for the 0/1 values produced by the RGBA8 state.

**display** — draws the board (`conway/display.glsl:11-31`). Scene and world coordinates follow the shared convention (Section 4.1), then:

```glsl
vec2 gridCoordinates = 0.5 * world + 0.5;
```

maps the world square `[-1, 1]²` onto the texture. Cells outside `[0, 1]` render as dead background; inside, the texel is fetched with a clamped `texelFetch` (`conway/display.glsl:19-25`). The board is therefore a fixed square initially filling the smaller canvas side at the default zoom, scaled by zoom and moved by pan — the texture size is read via `textureSize`, so display itself does not depend on `uGridSize` (`conway/display.glsl:23`; `packages/glaze/src/core/view/View.ts:3-4`).

**grid** — optional 1 px overlay (`conway/grid.glsl:12-49`). Apparent cell size in pixels and its fade:

```glsl
vec2 cellSizePx = min(uResolution.x, uResolution.y) * uViewZoom / uGridSize;
float fade = smoothstep(1.5, 3.0, min(cellSizePx.x, cellSizePx.y));
```

(`conway/grid.glsl:18-19`.) Both components of `cellSizePx` are equal because `uGridSize` is square, so the `min` is defensive. Lines are drawn where a texel center is within half a pixel of a cell boundary (`conway/grid.glsl:41-47`), bounds are expanded by half a pixel so the perimeter renders at full width (`:31-35`), and the pass composites with straight alpha — `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, …)` (`PipelineRuntime.ts:729-741`) — writing `vec4(0.22, 0.34, 0.42, fade)` (`conway/grid.glsl:49`). When `uShowGrid <= 0.5` the pass still draws, writing transparent black (`conway/grid.glsl:13-16`).

**Controls and lifecycle** (`conway/Controls.tsx`):

- The scenario **starts paused**: a mount effect calls `clock.pause()` (`conway/Controls.tsx:35-37`). While paused, pointer movement still invalidates and renders (`Pointer.subscribe → scheduler.invalidate`, `Engine.ts:296-299`; frozen-clock render decision `packages/glaze/src/core/time/FrameScheduler.ts:105-110`), so the frame passes (`brush`, `display`, `grid`) run and painting works before and during a pause; `step` simply does not run because `ticksDue` is 0.
- Pause/Step use `clock.togglePause()` / `clock.step()`; Step queues one manual tick delivered even while paused (`packages/glaze/src/core/time/Clock.ts:147-155,167-172`; `packages/glaze/src/core/time/FrameScheduler.ts:39-44,84-88`).
- Reset calls `engine.reset()` only (`conway/Controls.tsx:31-33`), which re-arms the `seed` pass and invalidates (`Engine.ts:159-164`; `PipelineRuntime.ts:601-608`). The clock keeps counting.
- The brush slider writes `uBrushRadius` and the checkbox writes `uShowGrid` through the shared `Uniforms` store; every store change notifies the runtime and invalidates the scheduler (`packages/glaze/src/core/pipeline/Uniforms.ts:29-34`; `PipelineRuntime.ts:592-594`).

### 3.2 Fractal

**Verified in code.** The pipeline is one `frame` pass with an inline Mandelbrot shader targeting the screen — no resources, no reads (`fractal/Scene.tsx:44-53`). The provider supplies a `View` seeded with `center = (-0.5, 0)`, `zoom = 0.75`, and disables pointer and clock (`fractal/Scenario.tsx:14-17`). With a frozen clock the scheduler renders only on invalidation (`FrameScheduler.ts:6,100-110`); the invalidation sources are view mutations from pan/zoom, resize, and the reset button (`View.subscribe → Engine`, `Engine.ts:286-292`; `GlazeCanvas.tsx:58-61`; `view.reset()`, `fractal/Controls.tsx:10-12`).

The fragment shader computes the standard escape-time iteration (`fractal/Scene.tsx:15-30`):

```glsl
float halfScale = 0.5 * min(uResolution.x, uResolution.y);
vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
vec2 c = uViewCenter + scene / uViewZoom;
```

Escape condition and update:

```glsl
if (dot(z, z) > 4.0) break;
z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
```

Points that never escape within `MAX_ITERATIONS = 160` get the dark background (`fractal/Scene.tsx:32-35`). Escaped points get a smooth color:

```glsl
float smoothCount = float(iteration) - log2(log2(dot(z, z))) + 4.0;
float t = smoothCount * 0.08;
vec3 color = 0.5 + 0.5 * cos(t + vec3(0.0, 0.7, 1.4));
```

(`fractal/Scene.tsx:37-39`.) **Interpretation**: the constant `+ 4.0` is a palette phase offset; the cosine palette repeats every `2π / 0.08 ≈ 78.5` iterations of `smoothCount`.

Controls are minimal: a view-reset button, a static hint ("Molette : zoom · Bouton du milieu : déplacer" — matching the actual defaults: wheel zoom, middle-button pan, `fractal/Controls.tsx:19`; `CameraControls.tsx:27-30`; `Engine.ts:14`), and an `Fps` readout (`fractal/Controls.tsx:16-21`). Because rendering is on-demand, `Fps` shows a value only right after interaction and drops to 0 after one second of idleness (`packages/glaze/src/react/Fps.tsx:16-22,71-78`); see react-facade.md R7.

### 3.3 Shadertoy

**Verified in code.** The scenario builds one adapter at mount, without effects and without dimensions (`shadertoy/Scenario.tsx:13-17`), and hands its two runtime pieces straight to the canvas (`shadertoy/Scene.tsx:23-28`):

```tsx
<GlazeCanvas
    pipeline={adapter.description}
    frameUniforms={adapter.frameUniforms}
    onError={(error) => setErrorMessage(error.message)}
    ...
/>
```

The generated pipeline is a single `frame` pass — the wrapped `mainImage` source drawing directly to the screen (`packages/glaze/src/core/shadertoy/adapter.ts:48-60,80-83`). The demo shader is the reference-style cosine animation over `fragCoord / iResolution.xy` (`shadertoy/Scene.tsx:6-12`).

Per frame, the adapter's `frameUniforms` maps the `FrameContext` to the six Shadertoy uniforms — `iResolution`, `iTime`, `iTimeDelta`, `iFrameRate`, `iFrame`, `iDate` — and maintains a local 0.5 s frame-rate window (`adapter.ts:89-116`). Because the provider does not pass a clock, a default 60 ticks/s clock keeps the scheduler polling and `iTime` advancing (`GlazeProvider.tsx:22`; `FrameScheduler.ts:100-110`). The pointer controller also defaults to present, so pointer movement invalidates frames, but the wrapper declares no pointer uniforms and the demo shader never reads one (`packages/glaze/src/core/shadertoy/wrap.ts:9-30`).

Controls (`shadertoy/Controls.tsx:15-25`):

- Pause/Resume toggles the clock.
- Reset performs the composition the scenario documents inline:

```tsx
function handleReset(): void {
    clock.reset();
    resetAdapter();
    // En pause, le scheduler ne rend que sur invalidation : sans cela, le reset reste invisible
    // jusqu'à la reprise de la lecture.
    engine?.invalidate();
}
```

`clock.reset()` zeroes elapsed time, tick count, and backlog (`Clock.ts:157-164`); `adapter.reset()` clears only the frame-rate history (`adapter.ts:118-122`); `engine?.invalidate()` makes a paused canvas redraw (`FrameScheduler.ts:52-55,105-110`). What reset does **not** restore — `iFrame`, render delta — is defect ST-D1 of [shadertoy.md](./shadertoy.md) and is not re-audited here. This scenario is also the repository's positive example of the paused-reset pattern that randomart-ui lacks (ST-D2).

### 3.4 SpeedLab

**Verified in code.** The scenario is built around a 1×1 RGBA8 `counter` resource with `wrap: 'clamp'` and three passes (`speedlab/Scene.tsx:88-119`):

| Pass           | Cadence | Reads      | Target    |
| -------------- | ------- | ---------- | --------- |
| `counter-init` | `init`  | —          | `counter` |
| `counter-tick` | `tick`  | `uCounter` | `counter` |
| `display`      | `frame` | `uCounter` | `screen`  |

`counter-tick` is a feedback pass (reads its own target), so each tick ping-pongs the counter texel (`PipelineRuntime.ts:719-727`). The counter math (`speedlab/Scene.tsx:25-30`):

```glsl
float count = floor(texelFetch(uCounter, ivec2(0), 0).r * 255.0 + 0.5);
count = mod(count + 1.0, 256.0);
fragColor = vec4(count / 255.0, 0.0, 0.0, 1.0);
```

The readback adds `+ 0.5` before flooring, so the RGBA8 quantization (`count / 255.0` stored in 8 bits) is exactly reversible; the counter wraps every 256 ticks.

The display pass draws four instruments in scene coordinates (`speedlab/Scene.tsx:46-85`; scene conversion at `:47`):

- **Tick tape** — 64 cells at the bottom, lit cells = `mod(count, 64)` (`:52-64`).
- **Clock disk** — a filled disk whose radius follows simulated time (`:67-70`):

```glsl
float clockRadius = 0.28 + 0.16 * sin(TAU * uTime / 2.0);
```

- **Real-time ring** — the same pulse driven by wall clock (`:73-76`):

```glsl
float realRadius = 0.28 + 0.16 * sin(TAU * uRealElapsed / 2.0);
```

At speed 1 the two coincide; changing the speed (or pausing) separates them, while changing the tick interval changes only the tape's cadence — the disk and ring stay in phase (`packages/glaze/src/core/time/Clock.ts:174-182,201-215`; `packages/glaze/src/scenarios/speedlab/Controls.tsx:94-110`).

- **Tick flash** — a white spark when at least one tick ran in the current frame (`:79-82`).

The extra uniforms come from the `frameUniforms` callback (`speedlab/Scene.tsx:132-141`):

```tsx
const frameUniforms = useCallback((context: FrameContext) => {
    const origin = realTimeOriginRef.current ?? context.timestampMilliseconds;
    realTimeOriginRef.current = origin;
    return {
        uRealElapsed: (context.timestampMilliseconds - origin) / 1000,
        uTickFlash: context.ticksDue > 0 ? 1.0 : 0.0,
    };
}, []);
```

The wall-clock origin is captured on the first rendered frame, mirroring when the clock's elapsed time starts; the ref survives Engine recreation caused by React StrictMode's development-only double effect invocation, because component state is preserved, so the ring stays continuous. A genuine component unmount resets it. **Verified in code**: `frameUniforms` runs inside `renderFrame` before the draw (`Engine.ts:321-324`), and callback values would override same-named standard uniforms.

**Controls** (`speedlab/Controls.tsx`): Pause, Step, an `Fps` badge, two sliders, a numeric `Readout`, and a static legend explaining the four instruments (`:75-112`). Speed slider maps directly to `clock.setSpeed` (`:41-43,64-71`). The tick-interval slider has a unit defect — SCN-1 in Section 5.

**Readout** (`speedlab/Readout.tsx`): subscribes to `engine.subscribeFrame` (`Engine.ts:166-171`) and refreshes React state at most every 100 ms (`speedlab/Readout.tsx:8,48-51`). It displays `clock.tickCount`, the frame's `frameIndex`/`elapsedSeconds`/`deltaSeconds`, and a wall-clock value computed from the same frame timestamp with the same first-frame origin rule (`speedlab/Readout.tsx:44-58`) — deliberately "never invents a second source of truth" (`:22-25`). Because it samples only on rendered frames, a paused SpeedLab freezes the readout except for single-frame renders caused by Step or a resizing invalidation.

### 3.5 Post-process

**Verified in code.** Two fixed 512×512 RGBA8 `clamp` resources and three `frame` passes (`post-process/Scene.tsx:56-93`):

| Pass             | Reads       | Target     |
| ---------------- | ----------- | ---------- |
| `render-source`  | —           | `source`   |
| `apply-vignette` | `uSource`   | `vignette` |
| `display`        | `uVignette` | `screen`   |

- `render-source` regenerates the animated cosine image every frame into `source`, with the resource size baked into the shader text via the `SIZE` template constant (`post-process/Scene.tsx:6,16`):

```glsl
vec2 uv = gl_FragCoord.xy / vec2(${SIZE}.0);
```

- `apply-vignette` samples `uSource` at the same fixed-size UV and darkens edges (`:30-39`):

```glsl
float dist = distance(uv, vec2(0.5));
float vignetteAmount = smoothstep(0.3, 0.8, dist) * uIntensity;
fragColor = mix(color, vec4(0.0, 0.0, 0.0, 1.0), vignetteAmount);
```

- `display` maps the canvas pixel to a UV and samples the vignette texture (`:50-53`):

```glsl
vec2 uv = gl_FragCoord.xy / uResolution.xy;
fragColor = texture(uVignette, uv);
```

None of the passes is a feedback pass and there is no `init` or `tick` pass; everything re-renders every frame. The provider supplies a `Uniforms` store holding `uIntensity = 1` and disables the pointer; the clock defaults to running, which is what animates `uTime` (`post-process/Scenario.tsx:12-15`; `GlazeProvider.tsx:20-23`). The slider writes `uIntensity` through the store (`post-process/Controls.tsx:17-20`), invalidating and re-rendering even while paused.

Two pass-ordering facts worth noting: `uResolution` is used only by the pass that targets the screen, so the engine's "uResolution is the canvas size, not the active target's size" behavior (engine.md F5) does not bite here; and because both offscreen passes hardcode `SIZE`, changing the constant automatically keeps shader text and resource dimensions in sync — the one fixed-size scenario that cannot desynchronize (contrast SCN-2).

---

## 4. Conventions

### 4.1 Scene, world, and grid coordinates

**Verified in code.** All screen-space scenario shaders reproduce the shared scene formula — centered, y-up, `[-1, 1]` on the smaller side (scene-input.md §4.1-4.5):

```glsl
float halfScale = 0.5 * min(uResolution.x, uResolution.y);
vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
vec2 world = uViewCenter + scene / uViewZoom;
```

(conway/display.glsl:14-16, conway/grid.glsl:25-27, fractal/Scene.tsx:16-18, speedlab/Scene.tsx:47 without the view terms.) `uResolution` is the canvas drawing-buffer size in physical pixels (`Engine.ts:55,338-339`), and DPR never changes the pointer's scene value (uPointerPosition.md §2). Conway then extends the chain once more, from world to the 128×128 board:

```glsl
vec2 gridCoordinates = 0.5 * world + 0.5;   // display/grid: world [-1,1] -> [0,1]
vec2 world = 2.0 * gl_FragCoord.xy / uGridSize - 1.0;  // brush: texel -> world (inverse)
```

(conway/display.glsl:17, conway/grid.glsl:28-29, conway/brush.glsl:30.) The board is exactly the world square `[-1, 1]²`; painting and display agree because both sides use the same transform pair. The pointer itself stays view-independent; the shader applies the view transform to it (scene-input.md §4.5).

### 4.2 GLSL units, ranges, and quantization

- **Pixels**: `uResolution`, `gl_FragCoord`, `iResolution`, and `textureSize` are physical pixels; fixed resources (128², 512², 1×1) are declared in texels (`conway/Scene.tsx:16-21`, `post-process/Scene.tsx:56-70`, `speedlab/Scene.tsx:89-96`).
- **Angles/phases**: radians (`2.0 * PI` in equalizer-style code; `TAU = 6.28318530718` in SpeedLab, `speedlab/Scene.tsx:44`).
- **Normalized storage**: RGBA8 channels are `[0, 1]` floats over 8-bit values. The two scenarios that store data in resources encode booleans as `0.0/1.0`: Conway recovers bits with `> 0.5` thresholds (`conway/step.glsl:20-23`, `conway/brush.glsl:38-40`), exact for 0/1 values; SpeedLab recovers the exact 8-bit integer with the `floor(x * 255.0 + 0.5)` round-trip (`speedlab/Scene.tsx:27,52`). Fractal, Shadertoy, and Post-process write no booleans or integers into resources.
- **Time**: seconds everywhere in GLSL (`uTime`, `uRealElapsed`, `iTime`); the tape, disk, and ring periods are expressed in those seconds (`speedlab/Scene.tsx:54-76`).
- **Filtering**: every resource is `NEAREST` (`PipelineRuntime.ts:193-194`), which the scenarios rely on for exact texel fetches; only `post-process`'s display pass samples at non-native scale, where `NEAREST` shows blockiness (pipeline.md P7).

### 4.3 Time and ticks

- Conway and SpeedLab both use `tickIntervalSeconds = 1/8` (8 ticks/s) (`conway/Scenario.tsx:15-16`, `speedlab/Scenario.tsx:11-12`); the provider default is `1/60` (`Clock.ts:23`).
- Delivered ticks per rendered frame are capped at `MAX_TICKS_PER_FRAME = 8` (`Clock.ts:21,167-182`); at 8 ticks/s and a 60 Hz display the cap is never approached.
- The Shadertoy scenario's adapter consumes `elapsedSeconds`/`deltaSeconds`/`frameIndex` from the scheduler — the same `FrameInfo` fields time.md documents (`packages/glaze/src/core/time/types.ts:3-9`).
- The `uTickFlash` value marks "one or more ticks this frame" and cannot distinguish 1 tick from a capped burst of 8 (`speedlab/Scene.tsx:139`).

### 4.4 Resource formats and fixed sizes

**Verified in code.** All scenario resources are RGBA8 ping-pong resources; none uses `rg32f` data resources (`ResourceDescription.format` is never set in `packages/glaze/src/scenarios/**`). Fixed sizes are deliberate: the Conway board is resolution-independent by design (a square in world space), the post-process chain is a fixed 512² demo, and the SpeedLab counter is a single texel. Variable-size pipelines exist only in consumers: automa rebuilds its pipeline from store-driven `cols`/`rows` (`packages/automa/src/components/Scene.tsx:16-64`), and randomart-ui sizes its adapter resources from the container at DPR and recreates it on resize (`packages/randomart-ui/src/components/Scene.tsx:16-36,46-58`); fracture resizes an `rg32f` data resource through `uploadResource` (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:19-28,97-105`).

### 4.5 Interaction and reset lifecycle

- **Painting**: left-drag paints along the segment between the previous and current frame's pointer positions; press snaps the previous position so no stroke is drawn from stale state (`Pointer.ts:41-48,58-64`). Painting works while paused (Section 3.1).
- **Camera**: middle-drag pans, wheel zooms around the cursor, both through `bindViewControls` (`Engine.ts:180-266`); the Wheel listener `preventDefault`s only when zoom is enabled (`Engine.ts:200-204`).
- **Reset**:
    - Conway: `engine.reset()` → re-runs `seed` on the next rendered frame (`Engine.ts:159-164`). Clock state survives.
    - Shadertoy: `clock.reset()` + `adapter.reset()` + `engine.invalidate()` (`shadertoy/Controls.tsx:19-25`). Simulation state (init passes) does not exist.
    - Fractal: `view.reset()` only (`fractal/Controls.tsx:10-12`).
    - SpeedLab and post-process expose no reset at all.
- **Invalidation sources per scenario**: Conway — pointer, uniforms, clock, reset, resize; Fractal — view and resize; Shadertoy — clock polling, reset, resize; SpeedLab — clock polling, step, resize; Post-process — clock polling, uniforms, resize (`packages/glaze/src/react/GlazeCanvas.tsx:58-61`; `packages/glaze/src/core/engine/Engine.ts:143-150`).
- **Error surface**: each Scene displays initialization errors from `onError` in a `role="alert"` overlay (`conway/Scene.tsx:65-87` and equivalents). Per react-facade.md R1, `onError` covers Engine construction only; a frame-time failure (shader exception, `frameUniforms` throw) escapes both `onError` and these overlays and is caught — if at all — by the stage's `ErrorBoundary`, which does not catch rAF callbacks (`packages/ui/src/components/ExperimentLayout.tsx:226-228`).

---

## 5. Pitfalls, limitations, and defects

Severity follows the scale used by the other reports: **High** = common crash or broadly corrupted output; **Medium** = observable wrong result or broken supported workflow; **Low** = narrow edge case, misleading documentation, or weak test fidelity. All findings below live in example code or example documentation; none is a defect in the Glaze library contract itself (**Interpretation** for the severity judgments).

### SCN-1 — Medium: SpeedLab's tick-interval slider mixes units and can never display its true value

**Verified in code.** The slider is declared with a domain of 1–30 and a value in milliseconds (`speedlab/Controls.tsx:55-62`):

```tsx
<Slider
    label="Tick interval ms"
    min={MIN_TICK_RATE} // 1
    max={MAX_TICK_RATE} // 30
    step={1}
    value={Math.round(1000 / tickRate)}
    onValueChange={handleTickRateChange}
/>
```

with `tickRate = Math.round(1 / tickIntervalSeconds)` in hertz (`:31`) and the change handler treating its argument as hertz (`:37-39`):

```tsx
function handleTickRateChange(rate: number): void {
    clock.setTickInterval(1 / rate);
}
```

The `Slider` clamps its displayed value into `[min, max]` (`packages/ui/src/components/Slider.tsx:8,88`). Consequently:

- at the default interval of 1/8 s, the displayed value is `round(1000/8) = 125`, clamped to `30`;
- after any drag to a slider value `v ∈ [1, 30]`, the interval becomes `1/v` seconds and the next displayed value is `round(1000/v) ∈ [33, 1000]` — always outside the slider domain, so the thumb is pegged at 30 from the first interaction onward.

**Verified in code.** The label and the callback disagree: the display unit is milliseconds, the applied unit is hertz. The mapping remains monotonic (right = faster), so the control "works" as a rate picker, but its number never represents the interval it sets.

**Interpretation.** Medium because the scenario's stated purpose is to make the tick interval observable ("makes the tick interval and the speed observable side by side", `speedlab/Scenario.tsx:14-17`), and this control misrepresents the quantity it teaches. A fix is one line either way: `value={tickRate}` with a "Tick rate (Hz)" label, or `onValueChange={(ms) => clock.setTickInterval(ms / 1000)}` with a millisecond domain that includes 125.

### SCN-2 — Low: Conway's `GRID_SIZE` exists twice and must be synchronized by hand (latent, edit-triggered)

**Verified in code.** `const GRID_SIZE = 128;` is declared in `conway/Scenario.tsx:13` (feeding the `uGridSize` uniform via the `Uniforms` store, `:21-23`) and again in `conway/Scene.tsx:11` (feeding the resource dimensions, `:14-21`). The two modules do not share the constant.

If they diverge, `display` still samples correctly (it reads `textureSize`, `conway/display.glsl:23`), but the brush's world mapping (`conway/brush.glsl:30-31`), the step's normalized neighbor sampling (`conway/step.glsl:10`), and the grid overlay (`conway/grid.glsl:18,29`) all follow `uGridSize` — the painted cells, generations, and grid lines would silently disagree with the displayed board. No test locks the two constants together (Section 7).

**Interpretation.** Low because the shipped values agree and divergence is latent and edit-triggered; the impact appears only when a future edit changes one declaration without the other. The scenario is the template consumers copy, so the manual-sync hazard still deserves a regression test. Moving the constant to a shared module (or deriving `uGridSize` from `textureSize` in the shaders, as `display` already does) removes it.

### SCN-3 — Low: the post-process scenario's explanatory text describes a pipeline that does not exist

**Verified in code.** The control panel says (`post-process/Controls.tsx:41-48`):

> **Pipeline déclaratif** : init → vignette → display.
> Chaque passe lit la ressource précédente via `reads` et écrit dans la suivante via `target: { resource }`.

The actual pipeline (`post-process/Scene.tsx:71-93`) is `render-source → apply-vignette → display`; there is **no `init` pass**, the first pass declares **no reads**, and all three passes are `frame` cadence. The same panel also offers a Step button (`:27-29`) that can have no visible effect because the pipeline declares no `tick` pass.

**Interpretation.** Low severity but high doc cost: this is the one scenario meant to teach the declarative pipeline, and its on-screen summary names a cadence that does not occur and a read that does not exist.

### SCN-4 — Low: fixed 512² post-process resources stretch to the canvas aspect

**Verified in code.** Both offscreen resources are 512×512 (`post-process/Scene.tsx:56-70`), and the display pass samples them with canvas-relative UVs (`:50-53`), so the square image is stretched to whatever aspect the canvas has. The vignette's distance is computed in the square's UV space (`:35-36`), so on a non-square canvas the vignette renders as an ellipse; `NEAREST` filtering (`PipelineRuntime.ts:193-194`) additionally blocks the image whenever the canvas is larger than 512 px.

**Interpretation.** Low: fixed-size post-processing is the scenario's point (it demonstrates resources whose size is decoupled from the canvas), but nothing on screen or in the panel says the output is aspect-stretched. Cross-references: pipeline.md P7 (NEAREST-only) and engine.md F5 (the display pass here is the correct counter-example — it uses `uResolution` precisely because it targets the screen).

### SCN-5 — Low: the Conway brush can only paint, never erase

**Verified in code.** The brush writes `paints ? 1.0 : alive` (`conway/brush.glsl:42`) — a paint stroke can only set cells alive. There is no erase control, no clear button, and the only reseeding path is Reset (`conway/Controls.tsx:31-33`).

**Interpretation.** Deliberate-simplification territory (the same limitation exists in automa's brush, `packages/automa/src/shaders/brush.glsl:36-40`), listed because the scenario presents itself as the pointer-input reference.

### SCN-6 — Low: Conway's Reset does not reset the Clock, unlike the Shadertoy scenario's Reset

**Verified in code.** `handleReset` calls only `engine?.reset()` (`conway/Controls.tsx:31-33`); the clock's `tickCount`/`elapsedSeconds` keep accumulating across reseeds (`Engine.ts:159-164` resets nothing but init re-arm). The Shadertoy scenario resets its clock as part of Reset (`shadertoy/Controls.tsx:19-25`). SpeedLab has no reset button even though the public `Clock.reset()` API is available through its controller (`packages/glaze/src/core/time/Clock.ts:157-164`).

**Interpretation.** Low: no current readout displays the discrepancy, but the two examples teach different reset compositions for the same word. Related: engine.md §3.6/F6 (reset is intentionally narrow) and the author question in Section 9.

### SCN-7 — Low: the Conway seed comment promises the classical R-pentomino history on a torus that changes it

**Verified in code.** The seed comment reads "R-pentomino : motif classique de Conway qui évolue longtemps avant de se stabiliser" (`conway/seed.glsl:9`), while the state resource is `wrap: 'repeat'` (`conway/Scene.tsx:15-21`) and the step pass samples toroidally (`conway/step.glsl:9-12`). On a 128×128 torus the R-pentomino's long-lived gliders wrap around and re-enter the pattern, so the evolution diverges from the infinite-grid history the comment evokes. Additionally, the written pattern is the canonical R-pentomino mirrored across a horizontal axis (flipped upside down) (Section 3.1) — equivalent by symmetry, but not the canonical orientation.

**Interpretation.** Low: comment accuracy in the reference example; the simulation itself is correct for a torus.

### SCN-8 — Low: `brush.glsl` mislabels `uPointerPosition` as screen coordinates

**Verified in code.** The comment says "Le pointeur est fourni en coordonnees ecran, independantes de la view" (`conway/brush.glsl:33-34`). The uniform is in **scene** coordinates — centered, y-up, normalized on the smaller side — as the code right below it implicitly confirms by dividing by `uViewZoom` exactly like the display pass. The earlier pointer investigation concluded the scene convention was "voulu et cohérent, mais insuffisamment documenté" (uPointerPosition.md §5); the scenario comment repeats the misnomer. The mirrored comment in automa states it correctly: "Le pointeur est dans le repère scène" (`packages/automa/src/shaders/brush.glsl:29`).

### SCN-9 — Low: lazy scenario imports have no Suspense boundary

**Verified in code.** Every registry entry is a `React.lazy` component (`registry.ts:15-20,27-32,36-41,45-50,54-59`), and no `Suspense` boundary exists anywhere in the scenario tree (`App.tsx`, `Scenario.tsx`, the five scenario shells, and `ExperimentWrapper`/`ExperimentLayout` — a repository-wide grep over `packages/glaze/src` and `packages/ui/src` finds none).

**Interpretation.** React's `lazy` contract suspends the component until the chunk resolves; without a boundary the fallback propagates to the root. The likely observable effect (not verified — no browser session in this audit) is a blank window on the first activation of each scenario instead of a localized loading state. Low-severity example-app polish; wrapping the lazy component in `<Suspense>` would localize it.

### SCN-10 — Low (gap): the Shadertoy scenario never exercises the adapter's effects path

**Verified in code.** The scenario creates its adapter without `effects` (`shadertoy/Scenario.tsx:13-17`), so the `u_source` chaining, the `main` resource, and the width/height requirements (`adapter.ts:36-83`) are exercised only by randomart-ui (Section 6.4). The scenario also never changes its shader at runtime, so adapter **recreation** (new `description` identity → Engine recreation via `GlazeCanvas`'s effect dependencies, `GlazeCanvas.tsx:29-70`) is observed only in consumers.

### Design limitations and non-defect observations

- **Conway starts paused** (`conway/Controls.tsx:35-37`) — a deliberate affordance to paint before starting; it also means the initial view is static until the user resumes.
- **Mixed-language copy**: Conway's controls are French ("pinceau", "grille", "Reprendre"), SpeedLab's are English with a French legend ("flash blanc = un tick a eu lieu cette frame", `speedlab/Controls.tsx:90-91`), and post-process's explanation is French — while the repository convention asks for English code and docs (`AGENTS.md`). Cosmetic, listed for consistency tracking.
- **Grid overlay cost**: with the grid hidden, the `grid` pass still runs a full-screen draw that outputs transparent black (`conway/grid.glsl:13-16`); a cadence or uniform cannot skip a pass in the current pipeline description.
- **`uTickFlash` cannot distinguish burst sizes** (Section 4.3) — inherent to the `ticksDue > 0` encoding, fine for its purpose.
- **Duplicated Mandelbrot**: the Fractal scenario's shader text is byte-identical to `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl` (verified by diff). That is consumer-side duplication, not a scenario defect; see Section 6.2.

---

## 6. Related usages in other packages

No package imports `@repo/glaze/scenarios/*` (the subpath does not exist, Section 2.1). The relationships below are **pattern duplication by consumers**, stated per the audit instructions without claiming direct imports.

### 6.1 automa — the scaled-up Conway

**Verified in code.** Automa's pipeline is the same five-pass architecture with the same pass ids and cadences — `seed` (init), `brush` (frame), `step` (tick), `display` (frame), `grid` (frame, alpha) — over a `state` resource with `wrap: 'repeat'` (`packages/automa/src/components/Scene.tsx:16-64`). Differences are the generalizations the scenario lacks:

- grid dimensions are dynamic (`cols`/`rows` from a store), so the pipeline object is rebuilt in a `useMemo` on resize, and a new pipeline identity recreates the Engine through `GlazeCanvas` (`packages/automa/src/components/Scene.tsx:16-64,66`; `GlazeCanvas.tsx:29-70`);
- cell geometry is physical-pixel based (`uGridDims`, `uCellSize`), letting display/grid/brush handle non-square grids (`packages/automa/src/shaders/display.glsl:19-28`, `grid.glsl:19-38`, `brush.glsl:29-38`);
- the brush comment uses the correct scene-coordinate wording (`packages/automa/src/shaders/brush.glsl:29`);
- the same 8 ticks/s interval and even the same French comment text appear (`packages/automa/src/Experiment.tsx:19-24` vs `conway/Scenario.tsx:15-16`).

Automa is effectively the productionized Conway scenario. SCN-5 applies verbatim and should be fixed in both places; SCN-2 and SCN-8 are already avoided by automa's single store-driven dimension source and correct scene-coordinate comment, so future edits should not reintroduce them (`packages/automa/src/components/Scene.tsx:21-22`; `packages/automa/src/shaders/brush.glsl:29`).

### 6.2 fracture — the Fractal scenario, extended

**Verified in code.** `mandelbroot-naive` renders a fragment shader byte-identical to the Fractal scenario's inline shader through the same single-pass screen pipeline (`packages/fracture/src/experiments/mandelbroot-naive/Scene.tsx:6-18`; `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:1-36`). The `mandelbroot-pertubation` experiment goes beyond anything the scenarios show: an `rg32f` data resource, `engine.uploadResource` fed from a view subscription, and imperative uniforms (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:19-38,49-114`). Both use `CameraControls` for pan/zoom (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:12-16,27`; `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:50`).

### 6.3 art-canvas — single-pass screen shaders and pointer consumption

**Verified in code.** All five art-canvas experiments consume Glaze. Cobweb, folded-space, and guilloché use the same single-pass screen-pipeline family (`packages/art-canvas/src/experiments/cobweb/Scene.tsx:1-13`, `packages/art-canvas/src/experiments/folded-space/Scene.tsx:1-12`, `packages/art-canvas/src/experiments/guilloche/Scene.tsx:1-11`). `shader-drawing` is the same one-pass screen pattern as Fractal (`packages/art-canvas/src/experiments/shader-drawing/Scene.tsx:7-16`) and applies the identical scene→world transform plus view uniforms in its shader (`packages/art-canvas/src/experiments/shader-drawing/fragment.glsl:27-32`). The equalizer consumes `uPointerPosition` directly and performs the landscape-only scene→UV conversion documented as consumer defect S6 in scene-input.md (`packages/art-canvas/src/experiments/equalizer/fragment.glsl:52-54`).

### 6.4 randomart-ui — the Shadertoy scenario in production

**Verified in code.** Randomart creates an adapter from the compiled source, physical container dimensions, and ordered active effects, recreating it whenever source, effect set, or dimensions change (`packages/randomart-ui/src/components/Scene.tsx:16-58`), and feeds the same two adapter properties to `GlazeCanvas` (`:60-65`). Its effect list is an ordered catalog (`packages/randomart-ui/src/postProcessing/effects.ts:13-35`) matching the adapter's declaration-order effect execution (`adapter.ts:64-78`). Its independent PNG-export path also imports `wrapShadertoyFragment` directly (`packages/randomart-ui/src/renderer/renderOffscreen.ts:7,87-92`), the surface involved in ST-D4. Known integration defects in that composition — paused reset (ST-D2), effect/source size mismatch (ST-D3), PNG export without effects (ST-D4) — are owned by shadertoy.md; the glaze scenario contains the correct paused-reset pattern (Section 3.3).

### 6.5 Parallel structures that are **not** consumers

- `packages/ui/src/scenarios/**` is an unrelated registry with the same naming (`Scenario`, `DEFAULT_SCENARIO_ENTRY`, `scenarioOptions`) for UI-package demos (`packages/ui/src/scenarios/registry.ts:12-71`); it imports nothing from `@repo/glaze`.
- The Workbench's experiment registry (`apps/playground/src/registry.ts:34-150`) does not include glaze itself — the scenario app runs standalone via the package's own `dev` script (`packages/glaze/package.json:17-20`).
- `packages/mol-demo` imports `@repo/glaze3d`, a different package.

---

## 7. Tests and missing coverage

**Verified in code — existing coverage.** The repository test inventory (`packages/glaze/src/**/*.test.ts*`) contains **no scenario-level test**: nothing imports from `src/scenarios/**`. The scenarios are covered only indirectly:

- Core behaviors the scenarios rely on are tested at their own seams: pipeline cadences/reset/ping-pong (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts`), uniform transmission (`packages/glaze/src/core/engine/Engine.test.ts:157-195`), coordinates (`packages/glaze/src/core/view/coordinates.test.ts`), clock/scheduler (`packages/glaze/src/core/time/*.test.ts`), adapter mapping (`packages/glaze/src/core/shadertoy/adapter.test.ts`), and the facade (`packages/glaze/src/react/*.test.tsx`).
- `publicExports.test.ts` pins the public surface but does not (and need not) assert the absence of scenario exports (`packages/glaze/src/tests/publicExports.test.ts:33-69`).

**Verified in code — no direct test found for the following.** Coverage observations from the test inventory, not claims that rendering is broken:

1. Registry behavior: `getScenarioEntry` fallback to Conway, option projection, and the `ScenarioProps` selector contract.
2. Scenario-level React smoke tests: mount each scenario against the existing WebGL2 mock (`packages/glaze/src/tests/webgl2Mock.ts`) and assert pipeline construction, error overlay behavior, and unmount disposal.
3. Control wiring: the Conway pause-on-mount effect, uniform writes, reset composition; the SpeedLab slider defect (SCN-1) would have been caught by a value-round-trip test.
4. Shader-level invariants that are pure math and testable without a GPU: the brush world mapping vs the display mapping (SCN-2's coupling), the RGBA8 counter round-trip, the Conway neighbor wrap at edges.
5. The adapter `effects` path at the scenario level (SCN-10) — currently covered only by `adapter.test.ts` unit tests and randomart usage.

---

## 8. Glossary proposals

`docs/GLOSSARY.md` already defines **Scenario**, **Experiment**, **Stage**, **Pass**, **Cadence**, **Target**, **Resource**, **Pipeline**, **Brush pass**, **Uniform**, and **Frame environment** (`docs/GLOSSARY.md:9-26,98-135`), and `packages/glaze/docs/GLOSSARY.md` defines **Wrap**, **Ping-pong**, **Adapter**, and **Facade**. Terms used above that are not yet defined anywhere, kept implementation-independent:

- **Scenario workbench**: the standalone application inside the Glaze package that hosts the scenarios behind a selector; not a package export.
- **Scenario registry**: the id/label/component table that lazy-loads each scenario and falls back to the default entry.
- **Reference experiment**: one of the scenarios the package README names as the canonical feature demonstrations (Conway, Fractal, Shadertoy, SpeedLab).
- **Board**: an experiment's world-space region of interest (Conway: the world square `[-1, 1]²` mapped onto a fixed-size toroidal state texture); broader than "resource" and narrower than "world".
- **Counter resource**: a minimal ping-pong resource holding a scalar simulation value in a texture channel (SpeedLab's 1×1 red channel).
- **Instrument overlay**: scenario graphics whose sole purpose is to make an invisible quantity (ticks, simulated time, wall time) visible; not part of the library's contract.

---

## 9. Author-only questions

1. Is there an intended canonical **reset composition** the scenarios should teach — should Conway's Reset also reset the Clock (SCN-6), or should the Shadertoy scenario stop resetting it?
2. Should `GRID_SIZE` live in one shared module (or should scenario shaders derive sizes from `textureSize`) to remove the SCN-2 sync hazard — and should the same go for automa's dimension plumbing?
3. Should the SpeedLab tick-interval slider be expressed in **Hz or ms** (SCN-1), and should its range include the default 125 ms value?
4. Should the glaze Shadertoy scenario gain a second variant (or on-screen pointer) demonstrating the **effects path** (`u_source` chaining, required dimensions), given that only randomart exercises it (SCN-10)?
5. Is the paint-only brush intended, or should the reference example demonstrate erasing (right-button or modifier), matching how the pointer report discusses brush semantics (SCN-5)?
6. Are scenarios deliberately **untested** application code, or should they gain mock-WebGL smoke tests so that example rot (SCN-1/SCN-3) fails CI?
7. Is the missing **Suspense** boundary around lazy scenarios intentional (accepting a blank window on first activation), or should a boundary be added (SCN-9)?
8. Should the post-process scenario keep fixed 512² resources and document the aspect stretch (SCN-4), or resize resources with the canvas as randomart does?

---

## 10. Cross-domain checks for the other audits

- **engine.md F1 / react-facade.md R1 / time.md T1** (frame exception escapes `onError` and stops rescheduling): the scenario side is confirmed — every scenario's error UI is fed exclusively by construction-time `onError` (`conway/Scene.tsx:65-69` and equivalents), while `frameUniforms` callbacks (`speedlab/Scene.tsx:132-141`, `adapter.ts:105-116`) and shader draws run inside `renderFrame` (`Engine.ts:319-333`), outside both `onError` and the stage `ErrorBoundary`'s reach.
- **engine.md F5** (`uResolution` is the canvas size, not the target's): the post-process scenario is the live proof by avoidance — its offscreen passes hardcode `SIZE` and only the screen-targeting `display` uses `uResolution` (`post-process/Scene.tsx:16,31,51`).
- **engine.md F6 / §3.6** (reset is narrow): confirmed from the scenario side — Conway's reset re-seeds while its clock keeps counting (SCN-6), and the Shadertoy scenario must compose clock + adapter + invalidate by hand (`shadertoy/Controls.tsx:19-25`).
- **pipeline.md P7** (NEAREST-only filtering): observable in the post-process display pass when the canvas exceeds 512 px (SCN-4); all other scenario sampling is texel-exact.
- **pipeline.md** (no scenario uses `rg32f`/`uploadResource`): confirmed by static search over `src/scenarios/**`; the only repository user is fracture's perturbation experiment (Section 6.2).
- **time.md T2/T4** (tick cap discards): scenarios cannot observe the cap — SpeedLab's `uTickFlash` collapses any burst to a single frame flag (`speedlab/Scene.tsx:139`), and neither scenario's tick rate (8/s) approaches 8 per frame.
- **scene-input.md S1/S2** (left-button gate, shared pointer state): the Conway brush inherits both — only button-0 presses paint (`Engine.ts:300-305`), and two simultaneous pointers would collapse into one segment because `Pointer` holds a single position pair (`Pointer.ts:16-18`).
- **scene-input.md S3** (stale pointer after layout movement): relevant to Conway only while paused mid-stroke; the brush keeps using the last stored scene coordinates until a new pointer event, so a resize during a paused drag keeps painting at the same world position, which after the resize no longer lies under the cursor (**Interpretation**: follows from S3 + the brush transform; not separately reproduced).
- **react-facade.md R3/R5/R9**: the scenarios avoid the recreation hazards by passing stable `useState` controllers; their explicit `style={{ display: 'block', width: '100%', height: '100%' }}` duplicates the GlazeCanvas default exactly (`GlazeCanvas.tsx:72-77`), so R9's custom-style hazard is not triggered.
- **shadertoy.md ST-D1/ST-D2**: ST-D1 (reset leaves `iFrame`/delta) applies verbatim to this scenario; ST-D2 cites this scenario as the correct paused-reset pattern (`shadertoy/Controls.tsx:19-25`) — both are consistent with Section 3.3.
- **uPointerPosition.md**: its consumer table lists the Conway brush as behavior-coupled to the scene convention (`uPointerPosition.md` §5); verified here at `conway/brush.glsl:35-40` — the brush mirrors `display.glsl`'s world transform, so any change to the pointer scale would move strokes on non-square canvases.
- **react-facade.md §2.1** now cites `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13,15-29` for the provider and `:27` for `CameraControls`; the equivalent perturbation citation is `:50`. These ranges match the current files.

---

## Completion statement

This report is complete: all five scenarios (Conway, Fractal, Shadertoy, SpeedLab, Post-process) are covered individually, including every shader file (`seed/brush/step/display/grid`), every inline shader, the registry, the app shell, and every control path; formulas are fenced; every `path:line` citation was checked against the current working tree; and only this file was written. **Principal verified defects**: SCN-1 (SpeedLab tick-interval slider mixes ms display with Hz application and is permanently clamped — Medium), SCN-2 (Conway's duplicated `GRID_SIZE` desyncs brush/grid from the texture if edited — Low, latent and edit-triggered), plus eight Low-severity documentation/robustness findings (SCN-3 to SCN-10). No defect touches the Glaze library contract itself; the workbench's main structural risk is that its examples are untested (Section 7).
