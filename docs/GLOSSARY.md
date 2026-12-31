# PG_LAB

PG_LAB is a personal creative coding workbench of interactive experiments, UI primitives, and GPU rendering tools. This glossary defines the canonical vocabulary shared across the monorepo.

## Language

### Playground & Experiments

**Experiment**:
A standalone creative coding mini-app or a registered module hosted inside a playground shell.
_Avoid_: demo, prototype

**Shell**:
The outer playground chrome and layout wrapper framing an Experiment.

**Stage**:
The primary viewport area within an Experiment where the creative output is rendered.
_Avoid_: canvas (when referring to the layout region)

**Scenario**:
An internal development use case used to build, inspect, or verify a library or app in isolation. It is not a user-facing Experiment.

**Scenario workbench**:
The standalone application inside the Glaze package that hosts **Scenarios** behind a selector; not a package export.

### RandomArt

**Grammar**:
Un vocabulaire pondéré d'opérateurs RandomArt accompagné de bornes structurelles (`minDepth`, `maxDepth`, `maxNodes`, `shareDepth`) à partir duquel une seed tire un arbre d'expression.

**Grammar weights**:
Les poids entiers dans `[0, 16]` attachés aux opérateurs d'une **Grammar** ; un poids omis ou nul désactive un opérateur, et une grammaire faisable conserve au moins un terminal, un non-terminal, et `minimumNodes <= maxNodes`.

**Grammar preset**:
Une **Grammar** nommée associée à un espace colorimétrique suggéré dans `GRAMMAR_PRESETS`, appliqués ensemble comme une configuration d'œuvre sélectionnable.

**Candidate grammar** (grammaire candidate):
Une **Grammar** non curée issue d'une recherche ou d'une archive, dépourvue de nom et d'espace colorimétrique suggéré définitif, en attente d'évaluation et de revue visuelle avant promotion éventuelle en **Grammar preset**.

**Non-degenerate** (non dégénérée):
Une image qui passe les trois filtres durs : valeurs de canaux finies, contraste minimal de luminance, et pixels entièrement écrêtés bornés. Échouer à un filtre attribue à l'image un score nul.

**Interesting** (intéressante):
Une image non dégénérée notée par la moyenne géométrique de la complexité compressible, de la richesse colorimétrique et de l'équilibre du gradient spatial ; son score automatique sert de premier proxy avant l'annotation humaine.

**Intra-grammar seed diversity** (diversité de seeds intra-grammaire):
La distance RMS moyenne par paires entre les vignettes RGB 8×8 des seeds non dégénérées générées par une même grammaire ; nulle quand moins de deux seeds sont non dégénérées.

**Inter-grammar diversity** (diversité inter-grammaires):
La variation des profils visuels entre des grammaires distinctes.

### Sequences & Signals

**Sequence**:
An OEIS integer sequence definition that produces a **Signal** within a term budget.
_Avoid_: Module (reserved for JavaScript and workspace modules), generator

**Signal**:
A stream of the terms of a **Sequence**, consumed one term at a time until its budget is exhausted.
_Avoid_: iterator, stream

**Viz**:
The renderer that draws a **Signal** onto a 2D target and owns when to clear and redraw.
_Avoid_: Visual (the SVG decoration family in `@repo/ui/visuals`), visualization

### UI & Controls

**Controls**:
The user-facing interface elements used to inspect and adjust an Experiment's parameters.
_Avoid_: Controller (use `Controller` for a shared rendering object)

**Surface**:
A UI container styling abstraction defined by background, border, and elevation.
_Avoid_: canvas runtime, rendering surface

**:user-invalid bridge**:
A hook (`useFieldInvalid`) that mirrors the CSS `:user-invalid` state in ARIA: `aria-invalid` starts at `false`, flips to `true` only once an interacted field is invalid, and returns to `false` when it becomes valid again. Errors are announced once after the first interaction, never before.

### Appearance

**Theme**:
The light or dark rendering of the UI, defaulting to `dark` unless the user pins `light` or `dark` through a stored **Theme override**. The browser reflects it through the `color-scheme` metadata and CSS property.
_Avoid_: color scheme, color mode, mode

**Theme override**:
A stored user choice that pins the **Theme** to `light` or `dark`, overriding the dark default; it is absent while the UI uses that default.
_Avoid_: theme preference, theme setting

### Time & Simulation

**Clock**:
The time source that turns real time into simulated time and ticks due, applying playback speed and pause.

**Simulated time**:
The time value seen by shaders and simulations, scaled by playback speed and pausable independently of real time.
_Unit_: seconds

**Tick**:
One discrete simulation step.

**Tick interval**:
The fixed duration between two ticks.
_Unit_: seconds

**Tick rate**:
The number of **Ticks** per second; the reciprocal of the **Tick interval**.
_Unit_: hertz

**Ticks due**:
The integer number of ticks to run for the current frame.
_Range_: nonnegative integer

**Manual step**:
An explicitly requested **Tick** that remains queued until delivery, including while the **Clock** is paused.

**Tick count**:
The cumulative number of scheduled ticks and **Manual steps** delivered since construction or **Clock** reset.

**Presentation delta**:
The unscaled, unclamped real time between two rendered **Frames**, measured in seconds.

**Presentation FPS**:
The number of rendered **Frames** divided by real elapsed time over a measurement window; not a simulation tick rate.

**Reset time**:
A **Clock** reset composed with an explicit **Invalidate**, so a paused canvas redraws; pause, speed, and tick interval are preserved.

**Force field**:
A composition of additive **Force sources** sampled at a particle position in a **Field context**.
_Avoid_: force record, field coefficients

**Force source**:
A serializable descriptor of one additive force contribution (vortex, flow, pointer, or noise) interpreted by both the CPU and GPU paths.
_Avoid_: force brick, force effect

**Field context**:
The inputs available while sampling a **Force field**: time, pointer, center, and viewport dimensions.

**Particle lifecycle**:
The policy governing how a particle is removed and how its appearance evolves: a timed particle follows its lifetime-driven fade and culling, while a persistent particle keeps a steady appearance until it leaves the viewport.
_Avoid_: particle mode, particle type

**Particle capacity**:
The maximum number of live particles a particle system retains. When capacity is reached, new spawns are refused rather than evicting live particles.
_Avoid_: pool size limit, max particles

**Burst**:
A one-shot emission of a count of particles from an arbitrary origin using a preset's emitter configuration, subject to **Particle capacity**.
_Avoid_: impulse, click spawn

### Rendering

**Anchor**:
The fixed-point complex point whose reference orbit is uploaded for a perturbed Mandelbrot view; the view center stays near it through re-anchoring.

**Reference orbit**:
The exact orbit of the anchor computed in fixed-point arithmetic, used as the reference that GPU pixels track by offset during Mandelbrot perturbation.

**Consumer**:
Code that uses a rendering toolkit (an Experiment, its UI, or a facade) and owns experiment-specific logic.

**Controller**:
An object created outside the rendering canvas and shared with it, such as view, pointer, clock, or uniforms.
_Avoid_: Controls (use `Controls` for UI components)

**Controller override**:
Provider configuration that supplies an external **Controller** or disables it; an omitted override uses the Provider's default **Controller**.

**Frame**:
One rendered output produced for a given state, with or without simulation ticks.

**Frame scheduler**:
The coordinator that decides when to produce a frame, on invalidation or when ticks are due.

**Render on demand**:
**Frame** production after invalidation or **Manual steps** while the **Clock** is paused or absent, rather than continuous presentation.

**Canvas ownership**:
A `GlazeCanvas`'s exclusive ownership of one Engine and its lifecycle. A `GlazeProvider` supports at most one canvas owner.

**Engine availability**:
Whether the store holds the mounted canvas's Engine, including while the WebGL context is lost (frame production paused); the state observed by `useEngine`, distinct from faulted, disposed, or being replaced.

**Engine recreation**:
Replacement of an Engine with a new identity, fresh GPU resources, and a fresh presentation history; external **Controllers** survive only when their identities are retained. Triggered by a pipeline change or a full remount, never by context restoration.

**Engine fault**:
A contained canvas runtime failure that prevents further frames until explicit **Engine recovery** or disposal.

**Engine recovery**:
An explicit request to resume frame production after an **Engine fault**. A lost WebGL context is not an Engine fault: frame production pauses and the Engine rebuilds its GPU state internally on restoration, identity preserved.

**Engine disposal**:
The terminal Engine lifecycle state in which public operations have no effect.

**Glaze fault**:
The single normalized failure type for canvas-owned operations, carrying the lifecycle **Fault phase** of the failing operation, the original cause, and any aggregated listener or cleanup failures. Errors from non-canvas subscriptions (input, uniforms, pointer, view, clock) are consumer subscription bugs outside the fault contract; only canvas-owned frame listeners join a fault episode.

**Fault phase**:
Which lifecycle operation failed: `construction`, `setup`, `resize`, `frame`, `context-loss`, or `cleanup` (disposal failures). Restoration failure (rebuilding GPU state after context restoration) is the only `context-loss` failure; a lost WebGL context itself is not a **Glaze fault**.

**Fault containment**:
The guarantee that a reported **Glaze fault** is delivered to exactly one observation point — the consumer's `onError` when provided, otherwise re-thrown at render to the nearest error boundary — and that a frame fault stops frame production without advancing the frame counter. In development the facade also logs the fault chain alongside the official channel.

**Context-loss episode**:
The span between losing the WebGL context and its restoration. Not a failure: the Engine stays published, frame production pauses, and consumers observe the span through context-loss callbacks rather than faults.

**Cleanup fault**:
A **Glaze fault** carrying aggregated disposal failures. At unmount its only possible terminals are the consumer's `onError` or a development-mode log: throwing from a cleanup has no observable recipient.

**Invalidate**:
To mark that a new frame should be produced.

**Pass**:
A shader step that writes to a target.

**Blend**:
Per-pass compositing mode: `alpha` composites over the target, `additive` sums contributions, `min` retains component-wise minima, and omission replaces the target.

**Point draw**:
A **Pass** coverage mode with one independently positioned contribution per texel of a source **Resource**.

**Cadence**:
The schedule determining when a pass runs: initialization, tick, or frame.

**Target**:
The destination of a pass: the screen or an offscreen resource.

**Target resolution**:
The physical width and height of the viewport into which a pass draws, distinct from the final canvas resolution.

**Resource**:
An offscreen texture or framebuffer, with or without feedback.

**Canvas-matched resource**:
A **Resource** whose size follows the canvas drawing buffer across resizes.
_Avoid_: screen-sized resource, canvas-sized target

**Resource filter**:
The sampling rule used when reading a **Resource** at or between texels: `nearest` or `linear`.

**Pipeline**:
A graph of passes described as data.

**Pipeline reset**:
Rearming of a **Pipeline**'s initialization passes without resetting its **Clock**, **Controllers**, presentation history, or uploaded data.

**Reseed**:
A **Pipeline reset** presented as re-running initialization; **Clock** time and **Controllers** are unaffected.
_Avoid_: unscoped reset

**Effect chain**:
A consumer-owned post-processing pattern where **Passes** chain through a **Canvas-matched resource** until the last pass targets the screen.

**Brush pass**:
An experiment-written pass that injects pointer input into a state resource.

**Shadertoy Image source**:
A fragment shader in Shadertoy's minimal single-pass Image format; the only input the **Shadertoy wrapper** accepts.
_Avoid_: Shadertoy shader (overpromises compatibility)

**Shadertoy wrapper**:
The pure string transform that wraps a **Shadertoy Image source** into a complete WebGL2 fragment shader by aliasing the core built-ins `uResolution`, `uTime`, `uFrameDelta`, and `uFrame` to the Shadertoy names `iResolution`, `iTime`, `iTimeDelta`, and `iFrame`.
_Avoid_: Shadertoy adapter

**Uniform**:
A parameter value passed to a shader.

**Experiment uniform**:
An observable experiment parameter whose updates invalidate the frame.

**Frame environment**:
Per-render uniform values (resolution, time, frame index, view, pointer) derived from the current frame context without persisting or notifying.

**Pointer**:
A controller holding current and previous pointer positions in client coordinates (plus presence), along with primary-button state. The Engine converts the history to scene coordinates at frame time with the current canvas rectangle.

**Pointer presence**:
Whether a pointer is currently over the canvas, exposed as the `uPointerPresent` built-in so shaders can distinguish an absent pointer from a position at the center.

**Active pointer**:
The primary contact whose events drive the **Pointer** while a stroke is active; other contacts are ignored.

**Previous position**:
The pointer position at the previous frame, used for continuous strokes.

**View**:
A 2D zoom and pan transform.

### Remediation Validation

**Evidence level**:
One of four labeled proof tiers for a remediation claim: **Contract test** (E1), **Static check** (E2), **Real GLSL compilation** (E3), or **Browser evidence** (E4), bound by the **Honesty rule**.
_Avoid_: test coverage (ambiguous)

**Honesty rule**:
A remediation claim about pixels, drivers, real events, real timing, or physical gestures requires **Real GLSL compilation** or **Browser evidence**; **Contract tests** and **Static checks** never prove such behavior.

**Contract test**:
The E1 evidence tier: a suite run at the **Mock seam** that proves control flow, error paths, and accounting; never driver or browser behavior.

**Static check**:
The E2 evidence tier: a typecheck, boundary lint, export assertion, or **Absence test**; it proves migrations and removals are complete.

**Mock seam**:
The test boundary where real code runs against the WebGL2 mock instead of a real context.
_Avoid_: mock test

**Real GLSL compilation**:
The E3 evidence tier: a real GLSL compiler runs on the exact production shader source.

**Browser evidence**:
The E4 evidence tier: proof gathered from a real browser WebGL2 session, automated or human-judged, including programmatic pixel comparison.

**Evidence infrastructure**:
The shared tooling a remediation relies on for evidence: the **Mock seam**, **Absence tests**, CI test runs with a GLSL compiler, the automated browser harness, and the **Validation report**.

**Evidence matrix**:
The mapping from every audit item and decided contract to its **Evidence level** and proof artifact.

**Unrepresentable**:
Made impossible by construction through a decided contract, so only construction-time proof remains.
_Avoid_: impossible to test

**Absence test**:
A test that fails when a removed identifier reappears in workspace sources.

**Bounded claim**:
A claim explicitly left unverified by the remediation, recorded with its reason in the **Validation report**.
_Avoid_: deferred debt, known issue

**Validation report**:
The living document recording per-wave evidence, browser checklists, and **Bounded claims**.

**Remediation wave**:
A sequenced batch of remediation work with a single owning decision or integration scope, closed at its **Wave gate**; every audit finding and decided contract is executed in exactly one wave.
_Avoid_: sprint, milestone, phase (reserved for error phases)

**Wave gate**:
The closure conditions a remediation wave must satisfy.
