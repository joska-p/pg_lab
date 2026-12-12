# Glaze audit glossary

This glossary consolidates the vocabulary used by the seven domain reports. Definitions are implementation-independent and aligned with the repository [glossary](../../../../docs/GLOSSARY.md) and the existing [Glaze glossary](../GLOSSARY.md). Terms already canonical in those documents retain their meaning; this file adds the distinctions needed to read the audit without duplicating competing definitions.

Report links identify the most detailed discussion, not an additional source of truth for the term.

## Architecture and ownership

| Term                      | Definition                                                                                                                                                            | Main report                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **Glaze**                 | The GPU rendering toolkit.                                                                                                                                            | [Engine](./engine.md)             |
| **Engine**                | What a mounted canvas owns: its element, input wiring, frame scheduler, per-frame snapshots, pipeline runtime, and disposal. Controllers remain externally owned.     | [Engine](./engine.md)             |
| **Description / Runtime** | A description says what to render as data; the runtime executes it.                                                                                                   | [Pipeline](./pipeline.md)         |
| **Pipeline**              | A graph of passes described as data.                                                                                                                                  | [Pipeline](./pipeline.md)         |
| **React facade**          | The provider, canvas, hooks, and controls that connect stable React-owned references to the imperative Engine lifecycle.                                              | [React facade](./react-facade.md) |
| **Facade**                | A thin layer over the core, such as the React facade.                                                                                                                 | [React facade](./react-facade.md) |
| **Provider**              | The React component that creates or accepts controllers and owns the empty Engine store.                                                                              | [React facade](./react-facade.md) |
| **Controller**            | A mutable, React-independent object such as a Clock, View, Pointer, or Uniforms store.                                                                                | [React facade](./react-facade.md) |
| **Controller override**   | Provider configuration in which an omitted controller receives a default, an instance is shared verbatim, and `null` disables a nullable controller.                  | [React facade](./react-facade.md) |
| **Canvas ownership**      | The canvas component's responsibility for Engine construction, publication, observation, start, and disposal.                                                         | [React facade](./react-facade.md) |
| **Engine store**          | The observable slot that publishes the current Engine from the canvas to nearby controls.                                                                             | [React facade](./react-facade.md) |
| **Engine availability**   | Whether an Engine is currently published to the provider's Engine store. Availability does not mean started or first-frame-rendered.                                  | [React facade](./react-facade.md) |
| **Engine recreation**     | Replacement of the Engine after a pipeline or controller identity change, producing fresh runtime and scheduler state while externally owned controllers may persist. | [React facade](./react-facade.md) |
| **Initialization error**  | A synchronous Engine-construction failure reported through `GlazeCanvas.onError`; distinct from setup, resize, and frame errors.                                      | [React facade](./react-facade.md) |
| **Latest callback ref**   | A stable imperative wrapper that reads the newest committed React callback without recreating the Engine. It does not itself invalidate rendering.                    | [React facade](./react-facade.md) |
| **StrictMode**            | A React development mode that replays effects to expose missing cleanup; it is not a second persistent canvas lifecycle.                                              | [React facade](./react-facade.md) |

## Coordinates and input

| Term                          | Definition                                                                                                                                                     | Main report                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **Client coordinates**        | Browser-viewport coordinates carried by DOM pointer and wheel events.                                                                                          | [Scene input](./scene-input.md) |
| **Canvas-local coordinates**  | Position relative to the canvas rectangle's top-left, in CSS pixels.                                                                                           | [Scene input](./scene-input.md) |
| **CSS pixel**                 | A layout pixel, as returned by `getBoundingClientRect()`; not necessarily a physical screen pixel.                                                             | [Scene input](./scene-input.md) |
| **Device pixel ratio (DPR)**  | The ratio used to convert CSS dimensions to drawing-buffer dimensions.                                                                                         | [Engine](./engine.md)           |
| **Drawing buffer**            | The canvas's physical-pixel backing store, whose dimensions are `canvas.width` and `canvas.height`.                                                            | [Engine](./engine.md)           |
| **Drawing-buffer resolution** | The physical width and height of the drawing buffer after DPR scaling and rounding; the meaning of `uResolution`.                                              | [Scene input](./scene-input.md) |
| **Target resolution**         | The physical dimensions of the viewport into which a pass actually draws, whether screen or offscreen; distinct from final canvas resolution when they differ. | [Shadertoy](./shadertoy.md)     |
| **Scene coordinates**         | Centered, y-up coordinates normalized by half the smaller canvas CSS side; not UV or drawing-buffer pixels.                                                    | [Scene input](./scene-input.md) |
| **UV coordinates**            | Texture or canvas coordinates normalized independently on each axis, conventionally in `0..1`.                                                                 | [Scene input](./scene-input.md) |
| **Scene-to-UV conversion**    | Conversion from isotropic scene coordinates to bottom-origin UV using the smaller drawing-buffer dimension.                                                    | [Scene input](./scene-input.md) |
| **World coordinates**         | Experiment-defined units obtained by applying the view transform to scene coordinates; not produced automatically by View.                                     | [Scene input](./scene-input.md) |
| **View**                      | A 2D zoom-and-pan transform.                                                                                                                                   | [Scene input](./scene-input.md) |
| **Pointer**                   | A controller holding current and previous pointer positions in scene coordinates together with primary-button state.                                           | [Scene input](./scene-input.md) |
| **Previous position**         | The pointer position at the previous successfully rendered frame, used for continuous strokes.                                                                 | [Scene input](./scene-input.md) |
| **Pointer frame history**     | The one-segment pair `(previousPosition, position)` advanced after each successful rendered frame.                                                             | [Scene input](./scene-input.md) |
| **Pointer capture**           | The browser mechanism that keeps pointer events targeted at an element during a drag; currently used for pan but not drawing.                                  | [Scene input](./scene-input.md) |
| **Render-on-demand camera**   | The contract that a rendered View's mutation invalidates the scheduler; a View bound only to auxiliary controls need not do so.                                | [Scene input](./scene-input.md) |

## Time and presentation

| Term                   | Definition                                                                                                                       | Main report                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **Clock**              | The time source that turns real time into simulated time and ticks due, applying playback speed and pause.                       | [Time](./time.md)                 |
| **Simulated time**     | The time value seen by shaders and simulations, scaled by playback speed and pausable independently of real time. Unit: seconds. | [Time](./time.md)                 |
| **Tick**               | One discrete simulation step.                                                                                                    | [Time](./time.md)                 |
| **Tick interval**      | The fixed duration between two ticks. Unit: seconds.                                                                             | [Time](./time.md)                 |
| **Ticks due**          | The nonnegative integer number of ticks to run during the current frame.                                                         | [Time](./time.md)                 |
| **Tick cap**           | The maximum number of ticks delivered in one frame. Excess scheduled ticks are discarded rather than deferred.                   | [Time](./time.md)                 |
| **Backlog**            | Unrun scheduled ticks accumulated when presentation is slower than the tick rate.                                                | [Time](./time.md)                 |
| **Backlog discard**    | The policy of dropping scheduled work beyond the tick cap instead of catching up in a burst.                                     | [Time](./time.md)                 |
| **Manual step**        | A tick explicitly queued by a consumer, deliverable even while paused or at zero speed.                                          | [Time](./time.md)                 |
| **Tick count**         | The cumulative number of delivered ticks since construction or Clock reset; it may lag elapsed time after backlog discard.       | [Time](./time.md)                 |
| **Frame**              | One rendered output produced for a given state, with or without simulation ticks.                                                | [Time](./time.md)                 |
| **Rendered frame**     | A frame actually produced by the scheduler, as distinct from an animation callback that renders nothing.                         | [Time](./time.md)                 |
| **Frame scheduler**    | The coordinator that decides when to produce a frame, on invalidation or when ticks are due.                                     | [Time](./time.md)                 |
| **Frame index**        | The zero-based count of rendered frames; not ticks and unaffected by pipeline reset.                                             | [Time](./time.md)                 |
| **Presentation delta** | Nonnegative, unscaled real seconds between rendered frames; distinct from simulated elapsed time and tick interval.              | [Time](./time.md)                 |
| **Invalidate**         | To mark that a new frame should be produced.                                                                                     | [Engine](./engine.md)             |
| **Render gate**        | The “render only when necessary” behavior carried by the frame scheduler.                                                        | [Time](./time.md)                 |
| **Render on demand**   | Scheduler behavior with frozen time: render after invalidation or manual steps, then sleep.                                      | [Time](./time.md)                 |
| **Null clock**         | A scheduler configured without a Clock: no ticks or elapsed time, with rendering driven by invalidation.                         | [Time](./time.md)                 |
| **Presentation FPS**   | A measure of rendered presentation rate, distinct from simulation tick rate and raw animation-callback rate.                     | [React facade](./react-facade.md) |

## Rendering resources and passes

| Term                    | Definition                                                                                                             | Main report                 |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| **Pass**                | A shader step that writes to a target.                                                                                 | [Pipeline](./pipeline.md)   |
| **Cadence**             | The schedule determining when a pass runs: initialization, tick, or frame.                                             | [Pipeline](./pipeline.md)   |
| **Target**              | The destination of a pass: the screen or an offscreen resource.                                                        | [Pipeline](./pipeline.md)   |
| **Resource**            | An offscreen texture or framebuffer, with or without feedback.                                                         | [Pipeline](./pipeline.md)   |
| **RGBA8**               | A normalized color texture format with four 8-bit channels.                                                            | [Pipeline](./pipeline.md)   |
| **RG32F**               | A two-channel, 32-bit-floating-point texture format used for CPU-fed data.                                             | [Pipeline](./pipeline.md)   |
| **Data resource**       | A resource that passes may read but never target; its content comes from the CPU rather than a pass.                   | [Pipeline](./pipeline.md)   |
| **Wrap**                | Border behavior of a resource: repeat the texture or repeat its edge.                                                  | [Pipeline](./pipeline.md)   |
| **NEAREST filtering**   | Sampling that selects the nearest texel without interpolating neighboring values.                                      | [Pipeline](./pipeline.md)   |
| **Ping-pong**           | Two alternating textures: read one, write the other.                                                                   | [Pipeline](./pipeline.md)   |
| **Front / back buffer** | The two textures of a ping-pong resource; front is read and back is written before a feedback swap.                    | [Pipeline](./pipeline.md)   |
| **Feedback pass**       | A pass that reads the resource it targets, using a ping-pong pair so input and output do not collide.                  | [Pipeline](./pipeline.md)   |
| **Seed pass**           | An init-cadence pass that establishes a resource's initial content and is re-armed by pipeline reset.                  | [Pipeline](./pipeline.md)   |
| **Brush pass**          | An experiment-written pass that injects pointer input into a state resource.                                           | [Scenarios](./scenarios.md) |
| **Binding**             | An explicit link between a sampler uniform and a resource read by a pass.                                              | [Pipeline](./pipeline.md)   |
| **Texture unit**        | A numbered GPU slot where a texture is bound during a draw.                                                            | [Pipeline](./pipeline.md)   |
| **Blend**               | Per-pass compositing mode; alpha composites over the target, while omission replaces it.                               | [Pipeline](./pipeline.md)   |
| **Straight alpha**      | Non-premultiplied compositing in which source RGB contributes in proportion to source alpha.                           | [Pipeline](./pipeline.md)   |
| **Fullscreen triangle** | An attributeless three-vertex draw that covers the viewport, used as the sole vertex path of every pass.               | [Pipeline](./pipeline.md)   |
| **Upload**              | Replacing a data resource's contents from a CPU buffer, possibly at new dimensions.                                    | [Pipeline](./pipeline.md)   |
| **Pipeline reset**      | Re-arming init passes for the next rendered frame without resetting Clock, controllers, frame index, or uploaded data. | [Engine](./engine.md)       |
| **Blit**                | Copying or drawing a texture to a target, usually with a fullscreen triangle.                                          | [Pipeline](./pipeline.md)   |

## Uniforms and frame data

| Term                            | Definition                                                                                                                                  | Main report               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **Uniform**                     | A parameter value passed to a shader.                                                                                                       | [Engine](./engine.md)     |
| **Uniforms store**              | The observable collection of persistent experiment uniform values outside the per-frame environment.                                        | [Pipeline](./pipeline.md) |
| **Experiment uniform**          | An observable experiment parameter whose updates invalidate the frame.                                                                      | [Engine](./engine.md)     |
| **Frame context**               | The per-frame data snapshot passed to the frame-uniform callback, distinct from the final shader environment.                               | [Engine](./engine.md)     |
| **Frame environment**           | Per-render uniform values derived from the current frame context, including resolution, time, frame index, view, and pointer as applicable. | [Engine](./engine.md)     |
| **Frame-uniform callback**      | Consumer code that derives additional per-frame values; its result merges over the standard frame environment.                              | [Engine](./engine.md)     |
| **Active uniform**              | A shader uniform retained by the GLSL compiler; only active uniforms receive values, and extras are ignored.                                | [Pipeline](./pipeline.md) |
| **Store/environment collision** | A name present in both the Uniforms store and frame environment, rejected before drawing.                                                   | [Pipeline](./pipeline.md) |
| **Sampler-name collision**      | A store or environment value using the name of a sampler uniform; distinct from a store/environment collision.                              | [Pipeline](./pipeline.md) |

## Shadertoy compatibility

| Term                                 | Definition                                                                                                                                     | Main report                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| **Adapter**                          | A compatibility layer, such as the Shadertoy adapter.                                                                                          | [Shadertoy](./shadertoy.md) |
| **Shadertoy Image source**           | Fragment source implementing `mainImage(out vec4, in vec2)`, without its own WebGL `main()` or host declarations.                              | [Shadertoy](./shadertoy.md) |
| **Source pass**                      | The wrapped Shadertoy Image pass that produces the original artwork before optional effects.                                                   | [Shadertoy](./shadertoy.md) |
| **Main resource**                    | The adapter-owned, fixed-size RGBA8 ping-pong resource used when effects exist; not a Shadertoy Buffer A–D implementation.                     | [Shadertoy](./shadertoy.md) |
| **Shadertoy post-processing effect** | A complete Glaze fragment pass that reads the previous image through `u_source`; ordered custom processing, not a Shadertoy channel or buffer. | [Shadertoy](./shadertoy.md) |
| **`u_source`**                       | The sampler uniform through which an effect reads the preceding image.                                                                         | [Shadertoy](./shadertoy.md) |
| **`iResolution`**                    | Shadertoy resolution uniform supplied as width, height, and a fixed third component.                                                           | [Shadertoy](./shadertoy.md) |
| **`iTime`**                          | Shadertoy playback-time uniform, sourced from simulated time.                                                                                  | [Shadertoy](./shadertoy.md) |
| **`iTimeDelta`**                     | Shadertoy frame-interval uniform, sourced from presentation delta.                                                                             | [Shadertoy](./shadertoy.md) |
| **`iFrameRate`**                     | Shadertoy frame-rate uniform calculated over adapter-local windows.                                                                            | [Shadertoy](./shadertoy.md) |
| **`iFrame`**                         | Shadertoy frame-number uniform, sourced from frame index.                                                                                      | [Shadertoy](./shadertoy.md) |
| **`iDate`**                          | Shadertoy local wall-clock date and seconds-of-day uniform; independent of playback pause and reset.                                           | [Shadertoy](./shadertoy.md) |
| **Frame-rate window**                | A non-overlapping accumulation of positive presentation deltas, closed when its duration reaches the configured threshold.                     | [Shadertoy](./shadertoy.md) |
| **Adapter reset**                    | Reset of adapter-local frame-rate averaging only; not Clock, scheduler, date, GPU resources, or a render request.                              | [Shadertoy](./shadertoy.md) |
| **`iMouse`**                         | Shadertoy pointer uniform: position, last click, and signs encoding button state; unsupported by the adapter.                                  | [Shadertoy](./shadertoy.md) |
| **Shadertoy channel**                | An `iChannel0..3` input of a Shadertoy pass; unsupported by the adapter.                                                                       | [Shadertoy](./shadertoy.md) |
| **Shadertoy buffer**                 | An intermediate resource A–D of a Shadertoy project; unsupported by the adapter.                                                               | [Shadertoy](./shadertoy.md) |
| **Common**                           | A shared Shadertoy code block prefixed to each project pass; unsupported by the adapter.                                                       | [Shadertoy](./shadertoy.md) |

## Scenario workbench

| Term                     | Definition                                                                                                                             | Main report                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| **Scenario**             | An internal development use case used to build, inspect, or verify Glaze in isolation; not a user-facing Experiment or package export. | [Scenarios](./scenarios.md) |
| **Scenario workbench**   | The standalone application inside the Glaze package that hosts scenarios behind a selector.                                            | [Scenarios](./scenarios.md) |
| **Scenario registry**    | The id/label/component table that lazy-loads each scenario and supplies the default entry.                                             | [Scenarios](./scenarios.md) |
| **Reference experiment** | A scenario intended as a canonical feature demonstration for consumers.                                                                | [Scenarios](./scenarios.md) |
| **Board**                | An experiment's world-space region of interest, such as Conway's world square mapped to a toroidal state texture.                      | [Scenarios](./scenarios.md) |
| **Counter resource**     | A minimal resource holding a scalar simulation value in a texture channel.                                                             | [Scenarios](./scenarios.md) |
| **Instrument overlay**   | Scenario graphics whose purpose is to make ticks, simulated time, or wall time visible; not part of the library contract.              | [Scenarios](./scenarios.md) |

## Evidence language

| Term                           | Definition                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Verified in code**           | A fact directly established by cited source, tests, documentation, or repository call sites in the current tree. It does not mean a test was executed during this audit. |
| **Interpretation**             | An inferred consequence, impact, severity, risk, or design judgment; not a claim about author intent.                                                                    |
| **Static WebGL-call evidence** | Evidence that source issues a WebGL call with particular arguments. It is not proof of the resulting pixels or driver behavior.                                          |
| **Spec-based**                 | A consequence derived from WebGL/OpenGL ES rules rather than observed on a real driver during this audit.                                                                |
