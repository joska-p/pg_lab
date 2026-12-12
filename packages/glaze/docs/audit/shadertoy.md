# Glaze Shadertoy adapter — documentary audit

**Scope.** `packages/glaze/src/core/shadertoy/**`, `packages/glaze/docs/notes/shadertoy-reference.md`, the Glaze scenario, and every repository usage found in other packages. Pipeline and Engine internals are cited only where they determine the adapter's observable contract.

**Method and evidence labels.** This is a static audit: source, tests, documentation, and Git history were read, but no test, build, browser render, or shader compilation was run. **Verified in code** means that the stated control flow, value, or text is directly present at the cited location; it does not mean that a test was executed during this audit. **Interpretation** marks inferred intent, impact, risk, or a proposed severity.

## 1. Simple-language purpose

**Verified in code.** Shadertoy shaders normally implement `mainImage(fragColor, fragCoord)` instead of WebGL's `main()`. Glaze's wrapper adds the WebGL2 boilerplate, calls that function once for each pixel, and supplies six familiar Shadertoy values: resolution, time, frame interval, frame rate, frame number, and date (`packages/glaze/src/core/shadertoy/wrap.ts:9-29`; `packages/glaze/src/core/shadertoy/adapter.ts:105-115`). The repository reference explicitly describes this as a **single source-image pass**, not a complete Shadertoy player (`packages/glaze/docs/notes/shadertoy-reference.md:53-58`).

The adapter returns two things to a Glaze canvas:

- a **pipeline description**, meaning data that says which shader passes run and where they write;
- a `frameUniforms` callback, meaning a function that computes per-frame shader parameters (`packages/glaze/src/core/shadertoy/types.ts:31-35`).

With no effects, the source shader draws directly to the screen. With effects, it draws into an internal texture named `main`; custom full-screen effects then read the preceding image through `u_source`, and the last effect draws to the screen (`packages/glaze/src/core/shadertoy/adapter.ts:36-83`).

**Interpretation.** The implementation is a deliberately small compatibility layer for simple Shadertoy Image shaders. It is sufficient for the repository's generated randomart shaders, which use only `fragCoord`, `iResolution`, and optionally `iTime`. It must not be presented as supporting arbitrary Shadertoy projects containing mouse input, texture channels, buffers, sound, or `Common`.

## 2. Public API and repository examples

### 2.1 Exported entry points

**Verified in code.** The package export map exposes every file below `@repo/glaze/core/shadertoy/*`; there is no single Shadertoy barrel export (`packages/glaze/package.json:6-15`). The public-export regression test imports both runtime functions through their package paths (`packages/glaze/src/tests/publicExports.test.ts:7-8,33-44`).

| Public item                       | Import path and contract                                                                                                             | Exact evidence                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `wrapShadertoyFragment(source)`   | `@repo/glaze/core/shadertoy/wrap`; returns a complete WebGL2 fragment shader as a string.                                            | `packages/glaze/src/core/shadertoy/wrap.ts:9-30`                                                           |
| `createShadertoyAdapter(options)` | `@repo/glaze/core/shadertoy/adapter`; returns `{ description, frameUniforms, reset }`.                                               | `packages/glaze/src/core/shadertoy/adapter.ts:33-34,124-128`                                               |
| `ShadertoyAdapterOptions`         | `fragmentShader` is required; `width`, `height`, `passId`, and `effects` are optional.                                               | `packages/glaze/src/core/shadertoy/types.ts:14-29`                                                         |
| `ShadertoyEffect`                 | An effect is `{ id, fragmentShader }`. Its shader is already a complete Glaze/WebGL fragment shader, not another `mainImage` source. | `packages/glaze/src/core/shadertoy/types.ts:5-12`; `packages/glaze/src/core/shadertoy/adapter.ts:71-77`    |
| `ShadertoyAdapter`                | Holds a `PipelineDescription`, maps a `FrameContext` to numeric/tuple uniform values, and exposes `reset()`.                         | `packages/glaze/src/core/shadertoy/types.ts:31-35`; `packages/glaze/src/core/shadertoy/adapter.ts:124-128` |

`width` and `height` are documented as canvas/intermediate-resource pixels and are required only when effects exist (`packages/glaze/src/core/shadertoy/types.ts:16-25`; `packages/glaze/src/core/shadertoy/adapter.ts:39-46`). `passId` defaults to `shadertoy-main`; effect pass IDs are `effect-${effect.id}` (`packages/glaze/src/core/shadertoy/adapter.ts:34,55-60,71-77`).

### 2.2 Glaze scenario

**Verified in code.** The registered `shadertoy` scenario lazy-loads `Scenario.tsx` (`packages/glaze/src/scenarios/registry.ts:31-38`). The scenario constructs one adapter without effects (`packages/glaze/src/scenarios/shadertoy/Scenario.tsx:9-14`). Its source is the reference-style cosine animation:

- `fragCoord / iResolution.xy` produces normalized coordinates;
- `iTime` animates the color;
- `mainImage` writes an opaque color (`packages/glaze/src/scenarios/shadertoy/Scene.tsx:6-12`).

`Scene` passes `adapter.description` and `adapter.frameUniforms` directly to `GlazeCanvas`, and displays a caught initialization error in an alert (`packages/glaze/src/scenarios/shadertoy/Scene.tsx:18-28,29-46`). The reset control calls both `clock.reset()` and `adapter.reset()`, then explicitly invalidates the Engine so a paused canvas redraws (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`).

### 2.3 Consumer example: randomart

**Verified in code.** `randomart-ui` creates an adapter from the compiled source, physical dimensions, and sorted active effects (`packages/randomart-ui/src/components/Scene.tsx:39-59`), then gives the same two adapter properties to `GlazeCanvas` (`packages/randomart-ui/src/components/Scene.tsx:61-68`). Its offscreen PNG path independently calls `wrapShadertoyFragment` rather than creating an adapter (`packages/randomart-ui/src/renderer/renderOffscreen.ts:87-92`). Section 6 gives the complete integration and all other package references.

## 3. Internal operation and full data flow

### 3.1 `wrapShadertoyFragment`: source text to WebGL2 entry point

**Verified in code.** The wrapper is a pure string operation. It does not parse or validate GLSL. It emits, in order (`packages/glaze/src/core/shadertoy/wrap.ts:9-29`):

1. `#version 300 es` and `precision highp float`;
2. declarations for `iResolution`, `iTime`, `iTimeDelta`, `iFrameRate`, `iFrame`, and `iDate`;
3. one output, `out vec4 glazeFragColor`;
4. the caller's source verbatim;
5. `main()`, which initializes a local color to zero, calls `mainImage` with `gl_FragCoord.xy`, and writes RGB with alpha forced to 1.

The essential coordinate/color contract is:

```glsl
mainImage(fragColor, gl_FragCoord.xy);
glazeFragColor = vec4(fragColor.rgb, 1.0);
```

That matches the repository reference: `fragCoord` is in pixels and runs from `0.5` to `resolution - 0.5`, and the client ignores source alpha (`packages/glaze/docs/notes/shadertoy-reference.md:37-47`). The wrapper unit test checks the version, all six declarations, insertion of the original source, the `mainImage` call, the output declaration, and alpha replacement (`packages/glaze/src/core/shadertoy/wrap.test.ts:5-27`).

**Source assumptions and failure mode — verified in code.** The input must provide a compatible `mainImage` and must not provide its own `main`, `#version`, output with a conflicting role, or redeclarations of the six injected uniforms. Those constructs are inserted into the same GLSL translation unit, so invalid or duplicate GLSL reaches WebGL unchanged. Pipeline compilation throws `Shader compilation failed (<passId>): <driver log>` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:355-371`); linking failures are also thrown with the pass ID (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:377-396`). The offscreen renderer has its own compilation error, `Shader compilation failed: <log>` (`packages/randomart-ui/src/renderer/renderOffscreen.ts:28-40`).

**Interpretation.** These are reasonable constraints for a minimal source-only wrapper, but they should be explicit consumer documentation. In particular, a complete standalone WebGL fragment shader is not a valid substitute for the expected Shadertoy Image source.

### 3.2 `createShadertoyAdapter`: PipelineDescription generation

**Verified in code.** Construction is synchronous and captures `fragmentShader`, optional dimensions, `passId`, and the effects array (`packages/glaze/src/core/shadertoy/adapter.ts:33-36`). It builds all descriptions immediately; rendering does not mutate the pass list.

Without effects:

```text
resources = undefined

pass 0:
  id             = passId (default "shadertoy-main")
  cadence        = "frame"
  fragmentShader = wrapShadertoyFragment(fragmentShader)
  reads          = absent
  target         = "screen"
```

This is constructed at `packages/glaze/src/core/shadertoy/adapter.ts:48-60,80-83` and asserted at `packages/glaze/src/core/shadertoy/adapter.test.ts:26-41`.

With one or more effects, both dimensions must be present or construction throws the explicit `width and height are required` error (`packages/glaze/src/core/shadertoy/adapter.ts:39-44`; test at `packages/glaze/src/core/shadertoy/adapter.test.ts:43-50`). The generated graph is:

```text
resources = [
  { id: "main", width, height, wrap: "clamp" }
]

source:
  wrapped mainImage -> main

for each input effect, in array order:
  id      = "effect-" + effect.id
  cadence = "frame"
  shader  = effect.fragmentShader verbatim
  read    = u_source from main
  target  = main for every effect except the last
            screen for the last effect
```

The construction is at `packages/glaze/src/core/shadertoy/adapter.ts:45-46,52-78`; the two-effect description is asserted exactly at `packages/glaze/src/core/shadertoy/adapter.test.ts:52-87`.

The generic runtime allocates every ordinary resource as two RGBA8 textures/framebuffers with nearest filtering and the requested edge wrap (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:175-199,246-292`). A pass that reads and writes `main` reads `front`, writes `back`, then swaps; a final screen pass only reads `front` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:719-726,743-767`). Thus a three-pass chain behaves as follows:

```text
source             writes main.front
intermediate effect reads main.front, writes main.back, then swaps
final effect       reads the new main.front, writes screen
```

The generic alternation is covered by `PipelineRuntime.behavior.test.ts` (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:182-210`). This confirms the mechanism described in the randomart README (`packages/randomart-ui/README.md:61-65`), but no adapter-specific pixel test exercises the whole chain.

### 3.3 Frame data flow and `frameUniforms` mapping

**Verified in code.** The complete path is:

```text
requestAnimationFrame timestamp
  -> FrameScheduler advances the Clock and computes render delta/frameIndex
  -> Engine builds FrameContext with canvas.width/canvas.height
  -> adapter.frameUniforms(context)
  -> Engine merges the returned i* values over its standard u* environment
  -> PipelineRuntime uploads values to active uniforms for every pass
  -> all cadence="frame" passes execute in description order
```

Evidence for each edge:

- scheduler values: `packages/glaze/src/core/time/FrameScheduler.ts:97-109,117-148`;
- physical canvas dimensions and context: `packages/glaze/src/core/engine/Engine.ts:335-356`;
- environment merge and render: `packages/glaze/src/core/engine/Engine.ts:319-326`;
- active-uniform upload: `packages/glaze/src/core/pipeline/PipelineRuntime.ts:517-545`;
- ordered frame-pass execution: `packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-716`.

The exact adapter mapping is (`packages/glaze/src/core/shadertoy/adapter.ts:105-115`):

| Uniform       | JavaScript source                 | Type/value convention                                                          |
| ------------- | --------------------------------- | ------------------------------------------------------------------------------ |
| `iResolution` | `context.width`, `context.height` | `[width, height, 1]`; physical drawing-buffer pixels, fixed third component 1. |
| `iTime`       | `context.elapsedSeconds`          | Seconds of Clock-controlled playback time.                                     |
| `iTimeDelta`  | `context.deltaSeconds`            | Seconds between rendered animation-frame timestamps.                           |
| `iFrameRate`  | adapter-local window calculation  | Frames per second; initially 60.                                               |
| `iFrame`      | `context.frameIndex`              | Zero-based rendered-frame index.                                               |
| `iDate`       | `computeDateVector(new Date())`   | Local wall-clock `[year, zeroBasedMonth, day, secondsOfDay]`.                  |

The mapping test checks `[800,600,1]`, `iTime = 12.5`, `iTimeDelta = 1/30`, `iFrameRate = 60`, `iFrame = 7`, and a millisecond-precision local date (`packages/glaze/src/core/shadertoy/adapter.test.ts:89-110`).

The same returned environment is offered to all active uniforms in all passes, but only a declared/active uniform receives a value (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:531-536`). Effect shaders therefore may declare an `i*` uniform themselves, although the wrapper injects those declarations only into the source pass. Separately, Engine provides `uResolution` as a two-component physical size (`packages/glaze/src/core/engine/Engine.ts:53-59`). A consumer must not put an `i*` name in both the mutable `Uniforms` store and this frame environment; the runtime rejects that collision (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:615-620`).

### 3.4 Time origins, pause, speed, and frame intervals

**Verified in code.** `iTime` is not derived from `new Date()` or directly from the RAF timestamp. Clock starts with `elapsedSecondsValue = 0`, adds `deltaSeconds * speed`, and leaves that value unchanged while paused or at speed zero (`packages/glaze/src/core/time/Clock.ts:43-60,167-181`). `clock.reset()` sets elapsed playback time to zero (`packages/glaze/src/core/time/Clock.ts:157-164`). A null Clock supplies a frozen elapsed time of zero (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,97-106`).

`iTimeDelta` comes from the scheduler's own `lastRenderTimestampMilliseconds`, not from Clock's scaled delta. It is zero for the scheduler's first render and otherwise:

```text
iTimeDelta = max(0, currentRenderedRafTimestamp - previousRenderedRafTimestamp) / 1000
```

Source: `packages/glaze/src/core/time/FrameScheduler.ts:122-148`.

`iFrame` is the scheduler's private `frameIndex`, initialized to zero at Engine/scheduler construction, passed to the current frame, and incremented only after that render (`packages/glaze/src/core/time/FrameScheduler.ts:24-27,127-135`). Pausing stops routine rendering, but invalidation can still render and increment it (`packages/glaze/src/core/time/FrameScheduler.ts:51-55,100-110`).

**Interpretation.** The different time bases are coherent: `iTime` is controllable playback time, whereas `iTimeDelta` and `iFrameRate` describe presentation. Consequently, `iTimeDelta` is not generally the difference between successive `iTime` values when speed is not 1, and it need not be zero merely because playback is paused.

### 3.5 Local frame-rate windows

**Verified in code.** Each adapter instance owns three mutable values: accumulated seconds, frames in the current window, and the last published rate (`packages/glaze/src/core/shadertoy/adapter.ts:85-87`). The algorithm is (`packages/glaze/src/core/shadertoy/adapter.ts:89-103`):

```text
initial rate = 60
windowSeconds = 0
windowFrames = 0

on frameUniforms(deltaSeconds):
  if deltaSeconds <= 0:
    return current rate without counting a frame

  windowSeconds += deltaSeconds
  windowFrames += 1

  if windowSeconds >= 0.5:
    current rate = windowFrames / windowSeconds
    windowSeconds = 0
    windowFrames = 0

  return current rate
```

Windows are non-overlapping, close on the first frame that reaches or exceeds 0.5 seconds, and discard any overshoot rather than carrying it into the next window. The first completed window and every subsequent closed window use:

```text
iFrameRate = framesCountedInWindow / accumulatedPositiveRenderDeltas
```

The test sends two deltas of 0.25 seconds: the first returns the initial 60 and the second returns `2 / 0.5 = 4`; after `adapter.reset()`, the next 0.25-second frame returns 60 again (`packages/glaze/src/core/shadertoy/adapter.test.ts:112-126`). This implements the repository note's “about half a second,” initial 60, and distinction from `1 / iTimeDelta` (`packages/glaze/docs/notes/shadertoy-reference.md:49-51`).

### 3.6 Local wall-clock date

**Verified in code.** Every `frameUniforms` call constructs one fresh `Date`, so all passes in that render receive the same tuple (`packages/glaze/src/core/shadertoy/adapter.ts:105-115`). Local getters, not UTC getters and not `context.timestampMilliseconds`, produce (`packages/glaze/src/core/shadertoy/adapter.ts:14-22`):

```text
secondsOfDay = localHours * 3600
             + localMinutes * 60
             + localSeconds
             + localMilliseconds / 1000

iDate = [localFullYear, localZeroBasedMonth, localDayOfMonth, secondsOfDay]
```

For local 2 January 2024 at 03:04:05.678, the test locks `[2024, 0, 2, 11045.678]` (`packages/glaze/src/core/shadertoy/adapter.test.ts:89-109`). Playback reset and pause do not reset or freeze this wall-clock value.

### 3.7 Reset, disposal, and adapter recreation

**Verified in code.** `adapter.reset()` resets **only** the three frame-rate-window variables (`packages/glaze/src/core/shadertoy/adapter.ts:118-122`). It does not reset the Clock, scheduler frame index, scheduler render timestamp, date, GPU resource, or pipeline description, and it does not itself request a frame; rendering still requires Clock activity or explicit invalidation. `Engine.reset()` is unrelated: it re-arms generic pipeline `init` passes and invalidates (`packages/glaze/src/core/engine/Engine.ts:159-164`; `packages/glaze/src/core/pipeline/PipelineRuntime.ts:601-608`). The Shadertoy scenario composes Clock reset, adapter reset, and Engine invalidation explicitly (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`).

When a React consumer supplies a new pipeline, `GlazeCanvas` destroys the old Engine and creates a new one because `pipeline` is an effect dependency (`packages/glaze/src/react/GlazeCanvas.tsx:29-45,63-70`). That creates new GPU resources and a new scheduler, whose frame index and previous render timestamp start fresh (`packages/glaze/src/core/time/FrameScheduler.ts:24-27`). A newly created adapter also restarts its frame-rate history. Controllers such as Clock come from the provider and need not be recreated, so elapsed `iTime` can continue across this reconstruction (`packages/glaze/src/react/GlazeCanvas.tsx:17-19,37-45`).

`randomart-ui` recreates its adapter whenever source, effects, or captured dimensions change (`packages/randomart-ui/src/components/Scene.tsx:47-59`). Therefore those changes recreate the pipeline/Engine and restart `iFrame`, `iTimeDelta`, and `iFrameRate`, while the scoped Clock persists (`packages/randomart-ui/src/Experiment.tsx:9-18`).

**Interpretation.** “Adapter reset” means “reset frame-rate averaging,” not “reset Shadertoy playback.” Adapter recreation has broader accidental timeline effects than `adapter.reset()`. Neither behavior is documented in the public types.

## 4. Conventions and compatibility contract

### 4.1 Comparison with the repository Shadertoy reference

**Verified in code.** The reference's default-uniform list is at `packages/glaze/docs/notes/shadertoy-reference.md:3-17`; its deliberately supported scope is at lines 53-58.

| Shadertoy feature              | Status in Glaze                        | Exact contract/evidence                                                                                                                                                                                                                                               |
| ------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mainImage`, pixel `fragCoord` | **Supported**                          | Called with `gl_FragCoord.xy`; wrapper at `packages/glaze/src/core/shadertoy/wrap.ts:22-27`; reference range at `packages/glaze/docs/notes/shadertoy-reference.md:37-45`.                                                                                             |
| Source alpha                   | **Intentionally ignored**              | RGB copied, alpha forced to 1 at `packages/glaze/src/core/shadertoy/wrap.ts:24-27`; reference at `packages/glaze/docs/notes/shadertoy-reference.md:47`.                                                                                                               |
| `iResolution`                  | **Supported, with target-size caveat** | `[context.width, context.height, 1]` at `packages/glaze/src/core/shadertoy/adapter.ts:108-110`. On an effects source pass, `gl_FragCoord` instead follows the fixed `main` viewport; see ST-D3.                                                                       |
| `iTime`                        | **Supported**                          | Clock-controlled elapsed seconds at `packages/glaze/src/core/shadertoy/adapter.ts:110`; origin/pause/speed at `packages/glaze/src/core/time/Clock.ts:157-181`.                                                                                                        |
| `iTimeDelta`                   | **Supported**                          | Unscaled interval between rendered RAF timestamps at `packages/glaze/src/core/shadertoy/adapter.ts:111` and `packages/glaze/src/core/time/FrameScheduler.ts:138-148`.                                                                                                 |
| `iFrameRate`                   | **Supported**                          | Initial 60 and non-overlapping >=0.5-second windows at `packages/glaze/src/core/shadertoy/adapter.ts:85-103`.                                                                                                                                                         |
| `iFrame`                       | **Supported, with reset caveat**       | Zero-based scheduler render count at `packages/glaze/src/core/shadertoy/adapter.ts:113` and `packages/glaze/src/core/time/FrameScheduler.ts:127-135`; Clock/adapter reset does not reset it.                                                                          |
| `iDate`                        | **Supported**                          | Local year, zero-based month, day, fractional seconds since local midnight at `packages/glaze/src/core/shadertoy/adapter.ts:14-22,114`.                                                                                                                               |
| `iMouse`                       | **Unsupported compatibility gap**      | Not declared by `packages/glaze/src/core/shadertoy/wrap.ts:13-18`, not mapped by `packages/glaze/src/core/shadertoy/adapter.ts:108-115`, and explicitly excluded by `packages/glaze/docs/notes/shadertoy-reference.md:57-58`. Generic pointer state is not converted. |
| `iChannel0..3`                 | **Unsupported compatibility gap**      | No sampler declarations or adapter channel options; explicitly excluded by `packages/glaze/docs/notes/shadertoy-reference.md:57-58`.                                                                                                                                  |
| `iChannelTime[4]`              | **Unsupported compatibility gap**      | Listed in `packages/glaze/docs/notes/shadertoy-reference.md:11`, absent from `packages/glaze/src/core/shadertoy/wrap.ts:13-18` and `packages/glaze/src/core/shadertoy/adapter.ts:108-115`.                                                                            |
| `iChannelResolution[4]`        | **Unsupported compatibility gap**      | Listed in `packages/glaze/docs/notes/shadertoy-reference.md:12`, absent from `packages/glaze/src/core/shadertoy/wrap.ts:13-18` and `packages/glaze/src/core/shadertoy/adapter.ts:108-115`.                                                                            |
| `iSampleRate` / sound          | **Unsupported compatibility gap**      | Listed in `packages/glaze/docs/notes/shadertoy-reference.md:16`, absent from `packages/glaze/src/core/shadertoy/wrap.ts:13-18` and `packages/glaze/src/core/shadertoy/adapter.ts:108-115`. The “Current glaze scope” paragraph does not name sound explicitly.        |
| Buffers A–D                    | **Unsupported compatibility gap**      | Explicitly excluded at reference lines 57-58. The custom `main` post-processing resource is not Shadertoy buffer semantics.                                                                                                                                           |
| `Common`                       | **Unsupported compatibility gap**      | Explicitly excluded at reference lines 57-58. Shared text can only be manually included in each source string.                                                                                                                                                        |

**Interpretation.** A reference to an undeclared unsupported name fails GLSL compilation. A pasted source can instead declare that name itself (for example `uniform vec4 iMouse;` or `uniform sampler2D iChannel0;`) and compile, but the adapter supplies no supported Shadertoy value or channel content for it (`packages/glaze/src/core/shadertoy/wrap.ts:13-18`; `packages/glaze/src/core/pipeline/PipelineRuntime.ts:524-543`). The public API documentation should list both the unsupported features and this declaration-versus-reference behavior as clearly as the internal note lists the scope.

### 4.2 Pixel, resolution, source, and effect conventions

**Verified in code.**

- Source `fragCoord` uses physical pixel coordinates with bottom-left WebGL origin through `gl_FragCoord.xy` (`packages/glaze/src/core/shadertoy/wrap.ts:24-26`). Normalized source coordinates are conventionally `fragCoord / iResolution.xy`, as in the scenario (`packages/glaze/src/scenarios/shadertoy/Scene.tsx:7-10`).
- On a direct screen pass, Engine sets both the drawing buffer and `iResolution` from the same `canvas.width`/`canvas.height` (`packages/glaze/src/core/engine/Engine.ts:38-50,335-339`; `packages/glaze/src/core/shadertoy/adapter.ts:109`). The buffer is `round(cssSize * devicePixelRatio)`, clamped to at least 1 (`packages/glaze/src/core/engine/Engine.ts:38-49`).
- With effects, `main` has the constructor-captured `width`/`height`, clamp-to-edge sampling, nearest filtering, RGBA8 storage, and two ping-pong textures (`packages/glaze/src/core/shadertoy/adapter.ts:39-46`; `packages/glaze/src/core/pipeline/PipelineRuntime.ts:175-199,259-292`). These are fixed until pipeline recreation.
- `u_source` is the sampler name for the previous effect result; `main` is the resource ID (`packages/glaze/src/core/shadertoy/adapter.ts:62-77`). Effects are not wrapped and must provide their own `#version`, precision, output, `main()`, and declarations. The repository effects demonstrate the required shape (`packages/randomart-ui/src/postProcessing/grain.ts:1-24`).
- Generic `uResolution` is a `vec2`, not Shadertoy's `vec3 iResolution` (`packages/glaze/src/core/engine/Engine.ts:53-59`). Randomart effects use `gl_FragCoord.xy / uResolution.xy` to sample `u_source` (`packages/randomart-ui/src/postProcessing/grain.ts:18-23`; `packages/randomart-ui/src/postProcessing/smooth.ts:27-33`).

**Interpretation.** Effects are a Glaze extension, not Shadertoy buffers. The clean current convention is: source shaders use pixel `fragCoord` plus `iResolution`; effect shaders use full WebGL entry points, `u_source`, and `uResolution`.

### 4.3 Dimensions and lifecycle in the actual randomart integration

**Verified in code.** Randomart computes resource dimensions as:

```text
drawingWidth  = max(1, round(container.clientWidth  * (devicePixelRatio || 1)))
drawingHeight = max(1, round(container.clientHeight * (devicePixelRatio || 1)))
```

Source: `packages/randomart-ui/src/components/Scene.tsx:17-37`. It observes container resize and recreates the adapter on dimension changes (`packages/randomart-ui/src/components/Scene.tsx:32-37,47-59`). The canvas fills that container (`packages/randomart-ui/src/components/Scene.tsx:64-68`), and Glaze applies the equivalent rounding to the canvas DOM rectangle (`packages/glaze/src/core/engine/Engine.ts:38-50`). Thus, when the two measurements agree, `main`, `iResolution`, and `gl_FragCoord` all use the same physical dimensions.

**Interpretation.** This consumer-managed recreation is currently necessary because the adapter has no resize method. It also means resize is not merely a resource operation: it restarts the scheduler/adapter state described in section 3.7.

## 5. Pitfalls, limitations, defects, and missing coverage

### Severity scale

**Interpretation.** **High** would mean a common crash, security problem, or broadly corrupted output; **Medium** means an observable wrong result or broken supported workflow; **Low** means a narrow edge case, misleading documentation, or weak diagnostic/test fidelity. No High-severity defect was established by this static audit.

### 5.1 Defects and compatibility-policy gaps

#### ST-D1 — Low: the Shadertoy scenario's reset is a Clock/adapter-rate reset, not a full playback reset (policy gap)

**Verified in code.** The reset button resets Clock and adapter rate history (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`). Clock resets elapsed time, while adapter resets only frame-rate state (`packages/glaze/src/core/time/Clock.ts:157-164`; `packages/glaze/src/core/shadertoy/adapter.ts:118-122`). Neither can reset `FrameScheduler.frameIndex` or `lastRenderTimestampMilliseconds`; those fields are initialized at scheduler construction and thereafter only used to produce increasing frame indices and render deltas (`packages/glaze/src/core/time/FrameScheduler.ts:24-27,127-148`). Therefore, immediately after the scenario's reset:

```text
iTime      = 0
iFrameRate = reset history (initially 60, subject to the next positive-delta update)
iFrame     = previous rendered-frame count, not 0
iTimeDelta = interval since the previous rendered frame, not necessarily 0
iDate      = current local wall time
```

The repository reference calls `iFrame` the “shader playback frame” (`packages/glaze/docs/notes/shadertoy-reference.md:9-10`).

**Interpretation.** A shader driven by both `iTime` and `iFrame` does not return to its initial output when the user presses the scenario's Reset button. The current cosine scenario uses only `iTime`, so its visible demo hides the distinction. The code establishes the behavior, but not that a full playback reset was intended; this is therefore a Low compatibility-policy gap rather than an established Medium implementation defect. A full playback reset would need an explicit scheduler reset/restart contract, or the UI/documentation must say that only time and frame-rate history are reset.

#### ST-D2 — Medium: randomart Reset can leave a paused animated image unchanged

**Verified in code.** Randomart starts with a paused scoped Clock (`packages/randomart-ui/src/Experiment.tsx:9-18`). Its Reset button only calls `clock.reset()` (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:24-29`). The scheduler's Clock subscription schedules work only if polling is already justified; it does not mark the canvas dirty (`packages/glaze/src/core/time/FrameScheduler.ts:39-44,84-95`). With a paused Clock, no pending manual steps, and a clean scheduler, resetting elapsed time therefore does not request a new render (`packages/glaze/src/core/time/FrameScheduler.ts:100-114`). The Glaze Shadertoy scenario contains the missing extra step and even documents why paused reset needs `engine.invalidate()` (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-24`).

**Interpretation.** After pausing an animated randomart and pressing Reset, the stored `iTime` becomes zero but the last rendered phase can remain on screen until Play or another invalidation. This is an integration defect, not a fault in `computeDateVector` or the adapter mapping. The existing scenario provides the correct compositional pattern.

#### ST-D3 — Medium: legal effect dimensions can violate the source shader's `fragCoord`/`iResolution` invariant

**Verified in code.** With effects, the source pass's viewport is `main.width × main.height` (`packages/glaze/src/core/shadertoy/adapter.ts:45,52-60`; `packages/glaze/src/core/pipeline/PipelineRuntime.ts:743-752`). Its `iResolution`, however, is always the canvas context size (`packages/glaze/src/core/shadertoy/adapter.ts:105-110`). The public options require dimensions to be present but do not require them to equal the canvas (`packages/glaze/src/core/shadertoy/types.ts:14-28`). For unequal legal values, the usual source calculation no longer covers the unit square:

```text
fragCoord.x range = [0.5, mainWidth - 0.5]
fragCoord.y range = [0.5, mainHeight - 0.5]
iResolution.xy    = [canvasWidth, canvasHeight]

uv = fragCoord / iResolution.xy
```

Only when `mainWidth == canvasWidth` and `mainHeight == canvasHeight` does this reproduce the reference's normalized pixel coordinates (`packages/glaze/docs/notes/shadertoy-reference.md:22-25,44-45`).

**Interpretation.** This is a definite contract defect for an allowed adapter configuration, although current randomart intentionally keeps the sizes synchronized (`packages/randomart-ui/src/components/Scene.tsx:23-30,49-58`). Either equality must be enforced/documented, or source-pass uniforms must be able to describe the actual offscreen target independently of the final canvas.

#### ST-D4 — Medium: randomart PNG export omits active effects despite claiming to match the live image

**Verified in code.** The live path adds active effects to the adapter (`packages/randomart-ui/src/components/Scene.tsx:39-58`). PNG export passes only `compiledShader.source` and time to `renderToBlob` (`packages/randomart-ui/src/commands/exportPng.ts:31-34`; caller at `packages/randomart-ui/src/components/controls/ArtworkActions.tsx:31-40`). `renderToBlob` wraps and draws that source once and has no effects/resource chain (`packages/randomart-ui/src/renderer/renderOffscreen.ts:87-121`). The README nevertheless says the PNG “matches the live image” (`packages/randomart-ui/README.md:118-123`).

**Interpretation.** Grain, `smin`, and `smax` can change the displayed image but cannot appear in the exported PNG. Either export must replay the active effects or the UI/documentation must explicitly call this a source-only export. The defect is the behavior/documentation mismatch; the desired product choice is an author decision.

#### ST-D5 — Low: randomart GLSL validation duplicates a stale, different wrapper

**Verified in code.** `randomart-core` says its test preamble mirrors `@repo/surface` (`packages/randomart-core/src/glslang.test.ts:47-49`), a package/import path that no longer occurs elsewhere in the repository. The test preamble declares `iMouse`, an input `fragCoord`, and an output named `fragColor`, while omitting `iFrameRate` and `iDate` (`packages/randomart-core/src/glslang.test.ts:49-69`). The real Glaze wrapper declares `iFrameRate`/`iDate`, does not declare `iMouse`, reads `gl_FragCoord`, and writes `glazeFragColor` with forced alpha (`packages/glaze/src/core/shadertoy/wrap.ts:10-28`). The validator tests use the duplicate preamble for default, registry, and randomly drawn grammars (`packages/randomart-core/src/glslang.test.ts:73-90,94-120`).

**Interpretation.** These tests remain useful for generated GLSL syntax, but they do not prove that the exact production wrapper compiles and can drift independently. Importing or sharing the actual wrapper in a validation seam would close the gap. No current randomart incompatibility was established: its emitted source follows the required subset.

### 5.2 Compatibility gaps that are explicit limitations, not defects

**Verified in code.** The following are absent by declared scope rather than accidental regressions (`packages/glaze/docs/notes/shadertoy-reference.md:53-58`):

- `iMouse`, including click coordinates and button-sign conventions;
- all texture/cube channels and their time/resolution arrays;
- multi-pass Shadertoy buffers A–D and feedback semantics compatible with Shadertoy inputs;
- automatic `Common` insertion;
- sound and `iSampleRate`.

The wrapper also does not accept a full Shadertoy project description, channel sampler configuration, or per-pass Shadertoy outputs; its options contain only one source string plus custom effects (`packages/glaze/src/core/shadertoy/types.ts:9-29`).

**Interpretation.** Pasting an arbitrary Shadertoy shader is expected to fail when it uses these features. This should be framed as a minimal Image-shader adapter. `iSampleRate`/sound should be named explicitly in the internal scope paragraph too, since the current unsupported sentence does not mention them.

### 5.3 Risks and sharp edges

#### ST-R1 — Medium risk: recreation silently restarts render-frame continuity

**Verified in code.** Source, effect, and dimension changes recreate randomart's adapter (`packages/randomart-ui/src/components/Scene.tsx:47-59`), and a new pipeline recreates Engine/scheduler (`packages/glaze/src/react/GlazeCanvas.tsx:29-45,63-70`). This resets `iFrame`, first-render `iTimeDelta`, and frame-rate history while preserving the provider Clock's `iTime` (`packages/glaze/src/core/time/FrameScheduler.ts:24-27,138-148`; `packages/randomart-ui/src/Experiment.tsx:9-18`).

**Interpretation.** A shader using `iFrame` can change appearance when the user merely toggles a post-process or resizes. Current randomart source uses only `iResolution` and `iTime`, so it is insulated. The intended continuity policy should be decided before broader adoption.

#### ST-R2 — Low risk: pause gaps and reset can produce surprising rate/delta values

**Verified in code.** A render after a long non-rendered interval receives the whole RAF timestamp gap (`packages/glaze/src/core/time/FrameScheduler.ts:138-148`). A positive delta >=0.5 immediately closes the adapter's frame-rate window, and overshoot is discarded (`packages/glaze/src/core/shadertoy/adapter.ts:89-103`).

**Interpretation.** A manually invalidated frame after a long pause can produce a very large `iTimeDelta` and a very low `iFrameRate`, even if subsequent rendering returns to 60 Hz. This follows the chosen render-interval definition, but consumers should not treat either value as instantaneous GPU performance. Zero-delta frames are not counted.

#### ST-R3 — Low risk: validation is split between adapter construction and runtime creation

**Verified in code.** Missing effect dimensions throw in the adapter (`packages/glaze/src/core/shadertoy/adapter.ts:39-44`), but zero, fractional, or negative dimensions are rejected later by `PipelineRuntime` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:58-70`). Empty/duplicate pass IDs are also runtime validations (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:89-103`). Duplicate effect IDs, or a custom `passId` colliding with `effect-${id}`, therefore construct an adapter successfully and fail when the canvas initializes.

**Interpretation.** Errors are not silently ignored, which is good. Earlier adapter-level validation would give a more local diagnostic, but this is not evidence of corrupted rendering.

#### ST-R4 — Low risk: the offscreen wrapper is only a partial host

**Verified in code.** Offscreen rendering queries and sets only `iResolution` and `iTime` (`packages/randomart-ui/src/renderer/renderOffscreen.ts:105-118`). It does not create an adapter or set `iTimeDelta`, `iFrameRate`, `iFrame`, or `iDate`, even though the shared wrapper declares them.

**Interpretation.** This is safe for the documented input—randomart-core output, which uses only resolution and optional time (`packages/randomart-core/src/emit.ts:146-180`; `packages/randomart-core/src/glsl.ts:23-26`). Reusing `renderToBlob` for arbitrary Image shaders would not reproduce adapter time/date semantics. Its public options should continue to state the narrower randomart-source assumption (`packages/randomart-ui/src/renderer/renderOffscreen.ts:9-16`).

#### ST-R5 — Low risk: source/effect sizing relies on two observers agreeing

**Verified in code.** Randomart observes a container to recreate fixed resources (`packages/randomart-ui/src/components/Scene.tsx:17-37`), while Glaze separately observes the canvas to resize its drawing buffer (`packages/glaze/src/react/GlazeCanvas.tsx:58-63`). No adapter method dynamically updates `main`.

**Interpretation.** Normal layout changes are handled by recreation, but transient disagreement can produce ST-D3's mismatch. A device-pixel-ratio change with unchanged CSS geometry also deserves an Engine-level check because neither code path has a dedicated DPR listener. That last point is a cross-domain question, not a defect proven by this audit.

### 5.4 Tests and missing coverage

**Verified in code — existing direct coverage.**

- Wrapper string shape, six uniforms, `mainImage` call, and alpha override: `packages/glaze/src/core/shadertoy/wrap.test.ts:5-27`.
- Single screen pass and custom `passId`: `packages/glaze/src/core/shadertoy/adapter.test.ts:26-41`.
- Required effect dimensions: `packages/glaze/src/core/shadertoy/adapter.test.ts:43-50`.
- Two-effect resource/read/target graph: `packages/glaze/src/core/shadertoy/adapter.test.ts:52-87`.
- All six frame values and local date: `packages/glaze/src/core/shadertoy/adapter.test.ts:89-110`.
- Initial/half-second frame rate and adapter rate reset: `packages/glaze/src/core/shadertoy/adapter.test.ts:112-126`.
- Package-path exports: `packages/glaze/src/tests/publicExports.test.ts:33-44,66-69`.
- Generic ping-pong read/write alternation: `packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:182-210`.
- Randomart effect GLSL syntax, when `glslangValidator` is available, plus `uResolution` declaration type: `packages/randomart-ui/src/postProcessing/effects.test.ts:7-19,22-58`.
- Randomart emitted source shape and absence of its own version/uniforms/main: `packages/randomart-core/src/emit.test.ts:42-83`.
- Offscreen tests cover only export-size clamping: `packages/randomart-ui/src/renderer/renderOffscreen.test.ts:5-22`; export-command tests cover only filename sanitization: `packages/randomart-ui/src/commands/exportPng.test.ts:5-22`.

**Verified in code — no direct test found for the following.** These are coverage observations from the repository test inventory, not claims that rendering is broken:

1. Compilation of the exact `wrapShadertoyFragment` output in Glaze's own tests; the current wrapper test checks strings only, and randomart's validator uses ST-D5's different preamble.
2. Unsupported `iMouse`/channels/buffers/`Common` failure behavior or an explicit supported-subset compatibility fixture.
3. Adapter-driven end-to-end effect pixels, ordering over multiple frames, or source/effect dimension mismatch.
4. Full reset behavior for `iFrame` and `iTimeDelta`, or randomart's paused Reset redraw.
5. Frame-rate behavior for zero deltas, a delta above 0.5, window overshoot, long pause/resume, or adapter recreation.
6. UTC/timezone/DST variation of `iDate`; one locally constructed fake Date is covered.
7. Duplicate effect IDs/pass-ID collisions and invalid positive-integer dimensions at the adapter seam.
8. Actual `renderToBlob` compilation, uniform values, pixels, alpha, or agreement/disagreement with the live effects pipeline.
9. Preservation of `iFrame`/Clock continuity across source, effects, and resize changes in `randomart-ui`.

**Interpretation.** The pure description/mapping logic has good focused unit coverage. The highest-value additions are integration tests for reset semantics, target resolution, actual wrapped GLSL compilation, and source-only versus post-processed PNG behavior.

### 5.5 Open questions for the author

These require product intent rather than more code reading:

1. Should a Shadertoy “reset” restore the complete render timeline (`iTime`, `iFrame`, first-frame `iTimeDelta`, and `iFrameRate`), or is frame continuity intentional?
2. Must `main` always match the physical canvas, or is lower-resolution offscreen rendering a desired feature? If the latter, which resolution should the source and each effect see?
3. Should randomart PNG export include active effects, or should it be labeled explicitly as source-only?
4. Should editing source, toggling effects, or resizing preserve `iFrame` and frame-rate history while preserving `iTime`?
5. Is the offscreen renderer permanently randomart-only, or should it become a second complete Shadertoy host with all six uniforms?
6. Should unsupported but user-declared Shadertoy uniforms fail fast, be ignored, or be documented as zero/default compatibility behavior?

## 6. Exhaustive usages in other packages

### 6.1 Runtime consumers and producers

**Verified in code.** A repository-wide search for the adapter/wrapper symbols, Shadertoy names, `mainImage`, and `i*` uniforms found only the following packages outside Glaze. There are no other runtime imports of `createShadertoyAdapter` or `wrapShadertoyFragment`.

#### `packages/randomart-core`: produces the compatible source subset

- `compile()` emits a self-contained Shadertoy Image source with `mainImage`, normalizes `fragCoord / iResolution.xy * 2 - 1`, and writes opaque color (`packages/randomart-core/src/emit.ts:146-184`).
- Animated shaders alone receive `ra_phase()`, which computes `iTime / 60` (`packages/randomart-core/src/glsl.ts:1,18-26`; selection at `packages/randomart-core/src/emit.ts:155-172`). No other Shadertoy uniform is consumed by the emitter.
- Emission tests explicitly require `mainImage` and the resolution formula and forbid `#version`, uniform declarations, standalone output, and `main()` in generated source (`packages/randomart-core/src/emit.test.ts:42-63`). This exactly matches the wrapper's source assumptions.
- The golden snapshot repeats the same `mainImage`/resolution pattern in its generated examples; representative first occurrence is `packages/randomart-core/src/__snapshots__/emit.golden.test.ts.snap:63-64`, with further occurrences at lines 90-91, 111-112, 177-178, 206-207, 240-241, 306-307, 374-375, and 399-400. Snapshots are data, not additional runtime consumers.
- `glslang.test.ts` validates generated sources with its own preamble (`packages/randomart-core/src/glslang.test.ts:47-69,73-120`), subject to ST-D5.

#### `packages/randomart-ui`: live adapter consumer

- `Scene` filters active effects and sorts by their explicit `order` (`packages/randomart-ui/src/components/Scene.tsx:39-45`). The registry order is grain 10, `smin` 20, `smax` 30 (`packages/randomart-ui/src/postProcessing/effects.ts:13-35`).
- Grain is a complete WebGL2 effect that samples `u_source` and adds deterministic pixel noise (`packages/randomart-ui/src/postProcessing/grain.ts:1-24`). Smooth min/max effects similarly sample `u_source` and apply a luminance-derived gain (`packages/randomart-ui/src/postProcessing/smooth.ts:14-39`).
- All effects default to inactive (`packages/randomart-ui/src/postProcessing/effects.ts:13-35`; initial store construction at `packages/randomart-ui/src/stores/postProcessingStore.ts:10-22`), so the default live pipeline is the single screen source pass.
- The Clock starts paused (`packages/randomart-ui/src/Experiment.tsx:9-18`), and Playback Reset has the paused-redraw issue ST-D2 (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:24-29`).
- The Shader Source popover copies `compiledShader.source` verbatim for Shadertoy's Image tab (`packages/randomart-ui/src/components/controls/ShaderSource.tsx:97-104,119-141`). This is compatible for generated source; it does not include the optional Glaze effect chain.

#### `packages/randomart-ui`: independent offscreen wrapper consumer

- `ArtworkActions` exports at the current Clock elapsed time for animated work and time zero for static work (`packages/randomart-ui/src/components/controls/ArtworkActions.tsx:31-40`).
- `exportPng` requests a 2048-pixel square and calls `renderToBlob` with only source/time/size (`packages/randomart-ui/src/commands/exportPng.ts:5-6,24-34`).
- `renderToBlob` creates a one-shot `OffscreenCanvas` WebGL2 context (`packages/randomart-ui/src/renderer/renderOffscreen.ts:58-80`), compiles the shared wrapper output (`packages/randomart-ui/src/renderer/renderOffscreen.ts:87-92`), sets a square viewport and `iResolution = [side,side,1]`, sets `iTime`, and draws one full-screen triangle (`packages/randomart-ui/src/renderer/renderOffscreen.ts:105-121`). There is no DPR scaling because `side` is already the requested physical output size.
- It shares the wrapper's source assumptions and forced opaque alpha, but not the adapter's frame/date/effects behavior. Active post-processing is omitted (ST-D4), and the other four uniforms are not set (ST-R4).

### 6.2 Non-runtime references in other packages

**Verified in code.**

- A current static search found no `@repo/glaze` import or adapter/wrapper invocation under `packages/ui`; unrelated scenario registries and display-only shader prose are not runtime consumers.
- `packages/notebook/src/notes/captains-logs/logs/stardate-2026-321.tsx:12-19` is historical prose about randomart emitting Shadertoy GLSL, continuous `iTime`, and post-processing. It has no rendering role.
- `packages/randomart-ui/README.md:59-77,112-123` documents live uniforms/effects, source copying, and PNG export. Its frame/effect description matches the graph, but its PNG match claim is ST-D4.

**Interpretation.** The compatibility burden is currently narrow: randomart-core is the sole source generator, randomart-ui is the sole external adapter consumer and sole external wrapper consumer, and the notebook occurrence is documentary. Changes to wrapper syntax, resolution, or `iTime` would nevertheless affect both live rendering and PNG export; changes to effect `main`/`u_source` conventions would affect all three randomart effects and their README.

## 7. Glossary proposals

**Interpretation.** The existing Glaze glossary already defines Adapter, `iMouse`, channels, buffers, and `Common` (`packages/glaze/docs/GLOSSARY.md:17-24`). The following additions or refinements would remove ambiguities found in this audit:

- **Shadertoy Image source** — A fragment source implementing `mainImage(out vec4, in vec2)`, without its own WebGL `main()` or injected host declarations.
- **Source pass** — The wrapped Shadertoy Image pass that produces the original artwork before optional Glaze effects.
- **Main resource** — The adapter-owned, fixed-size RGBA8 ping-pong resource used only when post-processing effects exist; not a Shadertoy Buffer A–D implementation.
- **Shadertoy post-processing effect** — A complete Glaze fragment pass that reads the previous image through `u_source`; ordered custom processing, not a Shadertoy channel or buffer.
- **Adapter reset** — Reset of adapter-local frame-rate averaging only; it does not reset Clock, scheduler frame state, date, or GPU resources.
- **Frame-rate window** — A non-overlapping accumulation of positive render deltas, closed at the first total of at least 0.5 seconds.
- **Target resolution** — The physical dimensions of the pass's actual screen or offscreen viewport; distinct from final canvas resolution when those differ.

## 8. Cross-domain checks requested from the owning areas

**Interpretation.** These checks cross the boundaries of this audit and should be coordinated with their owners rather than changed here:

1. **Engine / FrameScheduler:** define a full playback-reset contract for `frameIndex` and `lastRenderTimestampMilliseconds`, and decide whether a paused `clock.reset()` should itself invalidate. ST-D1 and ST-D2 depend on that policy.
2. **Pipeline / adapter boundary:** decide whether frame uniforms can be target-specific, or whether Shadertoy effects must enforce `main == canvas` dimensions. ST-D3 cannot be resolved cleanly by documentation alone if unequal sizes are intended.
3. **React facade:** confirm that recreating Engine on every pipeline identity change is the intended timeline policy, because it resets render-frame state while provider Clock time persists (ST-R1).
4. **Randomart UI:** choose source-only versus post-processed PNG export, add paused-reset invalidation, and state the chosen export behavior in the README (ST-D2/ST-D4).
5. **Randomart core tests:** validate against the real current Glaze wrapper or a single shared preamble rather than the stale `@repo/surface` approximation (ST-D5).
6. **Engine resize/DPR:** verify behavior when device pixel ratio changes without a CSS resize; neither the consumer container observer nor the canvas observer is an explicit DPR subscription (ST-R5).
7. **Shadertoy reference documentation:** explicitly add sound/`iSampleRate` to the unsupported scope and document the six-value offscreen exception if it remains intentional.

---

**Audit conclusion — Interpretation.** The adapter is compact, deterministic in its descriptions, and faithful to the repository's stated minimal Image-shader scope. Its six-uniform mapping and custom effect graph are clear, and current randomart source stays well inside that subset. The main work is not broad Shadertoy feature implementation; it is to specify lifecycle and target-resolution semantics, fix the two reset/export integration mismatches, and test the actual wrapper rather than only its strings or a stale substitute.
