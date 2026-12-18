# glaze

A small WebGL2 rendering toolkit for creative coding, built for the PG_LAB personal lab.

**Status: functional library, under active development.** glaze powers the Workbench experiments
and has automated regression coverage across its core public seams, but its API is not frozen.
Expect the shape to evolve as new experiments teach us what the toolkit should be.

## Context

PG_LAB is a personal creative-coding lab. The author explores generative art, data visualization,
simulations and visual tools. There is no external audience or public deployment.

glaze is the GPU rendering layer for that lab. Success means the environment disappears: experiments
load fast, switching ideas is instant, and the code stays understandable. The scenario workbench
contains five focused cases:

- **Conway** — cellular automaton with init/tick/frame cadences, ping-pong, drawing, and erasing.
- **Fractal** — Mandelbrot rendering with View pan/zoom and render-on-demand.
- **Shadertoy** — wrapper-based Image source with a consumer-owned, canvas-matched effect chain.
- **SpeedLab** — tick-rate, simulation-speed, and presentation-time instrumentation.
- **Post-process** — fixed-size offscreen resources, per-pass target resolution, and vignetting.

## React facade

A `GlazeProvider` owns the shared controllers and supports at most one `GlazeCanvas`. The canvas
owns one stable Engine for its lifetime: it is recreated only when the canvas remounts, the
`pipeline` identity changes, or an active controller identity changes. A WebGL context loss pauses
frame production and notifies `onContextLost`/`onContextRestored`; restoration rebuilds GPU state
in place and keeps the same Engine published.

Write uniforms declaratively from React with `useSyncUniforms(values)`, imperatively with
`useUniforms().set(name, value)`, or read numeric values reactively with `useNumberUniform(name)`.
`useSyncUniforms` pushes every key after each render; `Uniforms.set` compares numbers with `===`
and tuples element-wise (different lengths and `NaN` count as changed), keeps the old reference for
equal values, and skips storage and notification. Keys absent from `values` are never removed, and
uniform updates never fault or affect context restoration.

Every canvas-owned fault is observed exactly once: through `onError` when provided, otherwise
parked and rethrown at render to the nearest error boundary. A DEV build also logs the fault chain
(phase and errors). Cleanup faults are delivered to `onError` when provided and never throw. Errors
from non-canvas subscriptions (input, uniforms, pointer, view, clock) are consumer subscription
bugs reported to their caller, outside the fault contract; only frame listeners owned by the
canvas join a fault episode.

A supplied `GlazeCanvas` `style` replaces the default style entirely; it is not merged. The
default style is full-size block with `touch-action: none`, so a supplied style that wants touch
drawing must carry its own `touchAction: 'none'`. Shared provider/canvas/context prop types
intentionally have no public package subpath: infer them with
`React.ComponentProps<typeof GlazeProvider>` or `React.ComponentProps<typeof GlazeCanvas>` when
needed.

### Idiomatic state & uniform synchronization

- **React UI controls (`useState` / store + `useSyncUniforms`)**: Keep control state in React
  (`useState` inside `Controls` when local, or a shared store when `Scene` also reads it to build
  the pipeline) and sync declaratively with `useSyncUniforms({ ... })`. This avoids duplicating
  initial values in `Experiment`, manual `useEffect` syncs, and dual `setState` + `uniforms.set`
  writes in event handlers, while keeping UI-to-GLSL conversions (booleans to `0 | 1`, enums to
  indices) in one place. `<GlazeProvider>` creates a default `Uniforms` instance when omitted.
- **Imperative / non-React updates (`useUniforms().set`)**: Use `uniforms.set(name, value)` directly
  for DOM observers (`ResizeObserver`), orbit/pointer sync, or other external drivers. Because
  `useSyncUniforms` never removes keys absent from its object, declarative and imperative writes
  coexist cleanly on disjoint uniform names.
- **Per-frame values (`frameUniforms`)**: Pass `frameUniforms` to `<GlazeCanvas>` for uniforms
  derived from `FrameContext` on every rendered frame.
- **Store-less numeric controls (`useNumberUniform`)**: Use `useNumberUniform(name)` to subscribe
  a readout or a purely numeric control directly to `Uniforms` without duplicating it in React
  state.

## Input and coordinates

One active pointer at a time: the first primary contact (left button for drawing, `panButton`
for pan) opens the stroke and records its pointer ID; only that ID's events move or release it,
and pan and drawing share the rule. Every terminal event (`pointerup`, `pointercancel`,
`pointerleave`, `lostpointercapture`) ends the stroke with no gate on the button value. Drawing
acquires pointer capture like pan; unbinding and disposal release capture and clear only
canvas-created state (the pressed flag and active ID), never the `Pointer`'s own position,
history, or presence.

The `Pointer` controller stores **client** coordinates. At frame time the Engine converts the
whole current/previous history to scene coordinates with the current canvas rectangle, so a
resize, scroll, or layout movement reprojects both positions together and invalidates. Scene
coordinates are the only core convention (origin at the center, y up, `[-1, 1]` on the smallest
side); see `src/core/view/coordinates.ts` for the canonical scene-to-UV GLSL formula — there is
no `uPointerUv` built-in. While no pointer is present, `uPointerPosition` reads `(0, 0)` and the
reserved built-in `uPointerPresent` (`uniform int`, `0`/`1`, supplied only when a `Pointer`
controller is bound) reads `0`.

The wheel takes one sign-based zoom step per nonzero event, ignoring magnitude and `deltaMode`;
the subscription is non-passive and calls `preventDefault()`. The Engine also owns DPR
monitoring (the drawing buffer is re-evaluated when rounded physical dimensions change),
geometry observation, and context-loss detection; React keeps only the CSS `ResizeObserver`
bridge to `engine.resize()`.

## Shadertoy Image sources

`wrapShadertoyFragment(source)` is the only Shadertoy-specific public surface. It accepts a minimal
Image source that defines `void mainImage(out vec4 fragColor, in vec2 fragCoord)` and does not
declare its own `#version`, precision, fragment output, `main()`, or redeclare the injected
`uResolution`, `uTime`, `uFrameDelta`, and `uFrame` uniforms. The source is inserted verbatim into a
WebGL2 fragment shader. `fragCoord` is pixel `gl_FragCoord.xy` with its bottom-left origin, and the
resulting source alpha is always forced to 1.

The wrapper declares Glaze's `uResolution` (`vec2`), `uTime` and `uFrameDelta` (`float`), and
`uFrame` (`int`) built-ins, then initializes four GLSL global aliases at the start of `main()`:
`iResolution = vec3(uResolution, 1.0)`, `iTime = uTime`, `iTimeDelta = uFrameDelta`, and
`iFrame = uFrame`. `iTimeDelta` is the real, unscaled presentation delta, not a simulation timestep
or an instantaneous performance metric. `iFrameRate` and `iDate` are not provided.

Other Shadertoy names have no special handling or reserved namespace. A source may declare one as
an ordinary Glaze uniform: an active declaration must satisfy the usual pipeline value/read rules.
A missing sampler read fails construction; a missing dynamic value fails whole-frame preflight
before any draw. Inactive declarations are ignored. Only Engine/Pipeline `u*` built-ins are reserved.

## Pipeline contracts

`uResolution` is the canvas drawing-buffer size. `uTargetResolution` is supplied independently to
each pass: the drawing-buffer size for a screen pass, or the target resource's texel dimensions
for an offscreen pass. Built-ins and pass sampler names are reserved: neither the `Uniforms` store
nor `frameUniforms` may override them. Construction rejects invalid descriptions, unsupported
active uniform shapes (arrays, matrices, unsigned values, and non-`sampler2D` samplers), inexact
sampler/read declarations, and RG32F pass targets. Every active non-sampler uniform must receive
a finite scalar or vector value of the declared arity; a whole-frame preflight checks this before
the first draw.

Resources are fixed-size (`width`/`height`) or canvas-matched (`canvasMatched: true`). A
canvas-matched resource follows the drawing buffer on `engine.resize()`: it is sized from the
drawing buffer at construction and reallocated when the buffer changes, its contents are not
preserved and initialization passes are re-armed, so a pass targeting it renders at the new
target resolution and later passes read the new size. Canvas-matched resources accept the
render-target formats RGBA8 (the default), RGBA16F and RGBA32F; RG32F is rejected there because
it is a CPU-uploaded data texture. RGBA8 and RGBA16F support
`filter: 'nearest' | 'linear'` (default `nearest`); RGBA32F stays nearest-only, like RG32F.
RGBA16F and RGBA32F are float render targets — fixed-size or canvas-matched — readable by later
passes at full float precision, preserving values outside `[0, 1]`; both require the
`EXT_color_buffer_float` extension, and construction fails with an explicit error when it is
unavailable. RG32F is CPU-uploaded, sampler-readable, nearest-only, and never a pass target.
`uploadResource` accepts positive integer dimensions and exactly `width * height * 2` floats.

## Development

Run the package checks from the repository root:

```bash
vp -C packages/glaze test --run
vp -C packages/glaze check --fix
vp -C packages/glaze build
```
