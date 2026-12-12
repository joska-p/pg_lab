# Glaze pipeline and uniforms audit

## Scope and evidence

This audit covers every file under `packages/glaze/src/core/pipeline/**`:

- `types.ts` — the declarative description types (`packages/glaze/src/core/pipeline/types.ts:1-63`);
- `Uniforms.ts` — the shared uniform-value store (`packages/glaze/src/core/pipeline/Uniforms.ts:1-52`);
- `PipelineRuntime.ts` — the WebGL2 executor (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:1-799`);
- the three test suites: `PipelineRuntime.test.ts` (`packages/glaze/src/core/pipeline/PipelineRuntime.test.ts:1-204`), `PipelineRuntime.behavior.test.ts` (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:1-409`), and `Uniforms.test.ts` (`packages/glaze/src/core/pipeline/Uniforms.test.ts:1-36`).

Engine, time, Shadertoy, React, and the scenarios are covered only where needed to establish the pipeline's observable behavior; their full audits live in [engine.md](./engine.md), [time.md](./time.md), [shadertoy.md](./shadertoy.md), [react-facade.md](./react-facade.md), and [scenarios.md](./scenarios.md). This is a **static audit**: source and tests were read, but no test, browser, or GPU program was run. Line citations refer to the current working tree.

- **Verified in code** means directly established by source, a test, or a repository call site.
- **Interpretation** means an inferred consequence, risk, or design judgment; it is not a claim about the author's intent.
- **Static WebGL-call evidence** means the code was shown to _issue_ a GL call with given arguments. Unless explicitly stated otherwise, nothing here was validated against a real driver: mock-based tests exercise call sequences, not GPU behavior. Claims about GL-side outcomes (for example which calls generate `INVALID_OPERATION`) are derived from the WebGL/OpenGL ES specification and marked as spec-based; they have not been reproduced on hardware in this audit.

Jargon is explained at first appearance; canonical definitions are proposed in section 8.

## 1. Purpose, in simple terms

The pipeline module turns a **description** — plain data saying _which passes draw, in what order, reading and writing which offscreen textures_ — into actual WebGL2 draw calls, and keeps doing so on every rendered frame:

1. **`Uniforms`** is a tiny observable key/value store for shader parameters that live outside the canvas (slider values, iteration counts). It knows nothing about WebGL (`packages/glaze/src/core/pipeline/Uniforms.ts:11-14`).
2. **`PipelineRuntime`** validates a `PipelineDescription`, compiles its resources and shader programs once, then executes them on each `render()` call while enforcing pass order, cadence (`init`/`tick`/`frame`), texture-unit bindings, and ping-pong feedback swaps. Its class JSDoc states exactly this contract (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:561-564`).

The runtime is deliberately narrow: it receives an already-built _frame environment_ (resolution, time, view, pointer — engine.md §3.5) and a tick count, and it draws. It does not decide _when_ to render (that is `FrameScheduler`, time.md §3), does not touch the DOM, and does not interpret coordinates.

In production, `Engine` is the only constructor caller: it builds the runtime with the consumer's description and uniforms, and forwards its own invalidations to the scheduler (`packages/glaze/src/core/engine/Engine.ts:113-126`). React consumers reach it only through `<GlazeCanvas pipeline={…}>` (`packages/glaze/src/react/GlazeCanvas.tsx:35-45`).

## 2. Public API and actual repository examples

### 2.1 Package surface

The export map exposes the whole directory through `./core/pipeline/*` (`packages/glaze/package.json:11-17`), and the public-export smoke test imports `PipelineRuntime` and `Uniforms` through package paths (`packages/glaze/src/tests/publicExports.test.ts:4-5,39-40`). The description types are consumed as `@repo/glaze/core/pipeline/types` by every consumer listed in section 7.

`types.ts` exports:

| Export                   | Meaning                                                                                          | Evidence                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `PassCadence`            | `'init' \| 'tick' \| 'frame'` — when a pass runs                                                 | `packages/glaze/src/core/pipeline/types.ts:3`                                         |
| `ResourceWrap`           | `'repeat' \| 'clamp'` — border behavior of a resource texture                                    | `packages/glaze/src/core/pipeline/types.ts:5`                                         |
| `ResourceFormat`         | `'rgba8' \| 'rg32f'` — ping-pong render target or CPU-fed data texture                           | `packages/glaze/src/core/pipeline/types.ts:51`                                        |
| `ResourceDescription`    | Declared offscreen texture: `id`, `width`, `height`, `wrap`, optional `format`                   | `packages/glaze/src/core/pipeline/types.ts:7-13` merged with `:53-63` (see defect P4) |
| `PassRead`               | Binds a sampler uniform name to a resource id                                                    | `packages/glaze/src/core/pipeline/types.ts:15-19`                                     |
| `PassTarget`             | `'screen'` or `{ resource }`                                                                     | `packages/glaze/src/core/pipeline/types.ts:22`                                        |
| `PassBlend`              | `'alpha'` — straight-alpha compositing; absence replaces the target                              | `packages/glaze/src/core/pipeline/types.ts:24-25`                                     |
| `PassDescription`        | One shader step: `id`, `cadence`, `fragmentShader`, optional `reads`, `target`, optional `blend` | `packages/glaze/src/core/pipeline/types.ts:27-36`                                     |
| `PipelineDescription`    | `resources?` + `passes` — the whole graph as data                                                | `packages/glaze/src/core/pipeline/types.ts:38-42`                                     |
| `PipelineRuntimeOptions` | `gl`, `description`, optional `uniforms`, optional `onInvalidate`                                | `packages/glaze/src/core/pipeline/types.ts:44-49`                                     |

`Uniforms.ts` exports `UniformValue` (a `number` or a 2/3/4-number readonly tuple, `packages/glaze/src/core/pipeline/Uniforms.ts:2-6`), `UniformChangeListener` (`:9`), and the `Uniforms` class (`:15-52`).

`PipelineRuntime.ts` exports only the `PipelineRuntime` class (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:565`).

### 2.2 `Uniforms`

| API                          | Verified behavior                                                                               | Actual repository example                                                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `new Uniforms(initial?)`     | Copies the record into an internal `Map` (`packages/glaze/src/core/pipeline/Uniforms.ts:19-23`) | `new Uniforms({ uGridSize: [128, 128], uBrushRadius: 1.5, uShowGrid: 0 })` (`packages/glaze/src/scenarios/conway/Scenario.tsx:21-23`)                        |
| `get(name)`                  | Returns the stored value or `undefined` (`:25-27`)                                              | Fracture reads nothing back; fracture _writes_ `uMaxIterations`/`uRefLength` (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:104-105`) |
| `set(name, value, options?)` | Always stores; notifies listeners unless `notify: false` (`:29-34`)                             | Every slider: `uniforms.set('uIntensity', value)` (`packages/glaze/src/scenarios/post-process/Controls.tsx:17-20`)                                           |
| `entries()`                  | Iterable over `[name, value]` in insertion order (`:36-38`)                                     | Only `PipelineRuntime.draw` iterates it in production (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:524`)                                            |
| `onChange(listener)`         | Adds a listener, returns an unsubscriber (`:40-45`)                                             | Only the runtime subscribes in production (`:592-594`)                                                                                                       |

There is no delete/remove API: once set, a name stays in the store for the object's lifetime (**Verified in code**, `packages/glaze/src/core/pipeline/Uniforms.ts:16-51`).

### 2.3 `PipelineRuntime`

| API                                       | Verified behavior                                                                                                                                                                       | Actual repository example                                                                                                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new PipelineRuntime(options)`            | Validates the description, creates the VAO, compiles resources and passes; cleans up everything on failure and rethrows (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:576-595`) | Only `Engine` constructs it in production (`packages/glaze/src/core/engine/Engine.ts:115-121`)                                                                                    |
| `uniforms`                                | Public readonly reference to the store used at draw time; defaults to a fresh `Uniforms` (`:566,580`)                                                                                   | Not read externally in-repo; Engine passes the provider's instance in (`packages/glaze/src/core/engine/Engine.ts:118`)                                                            |
| `isDisposed`                              | Getter over the internal flag (`:597-599`)                                                                                                                                              | Asserted in the disposal test (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:353`)                                                                           |
| `reset()`                                 | Re-arms `init` passes for the next render and invalidates; no-op when disposed (`:601-608`)                                                                                             | `Engine.reset()` delegates here (`packages/glaze/src/core/engine/Engine.ts:159-164`); Conway's Reset button reaches it (`packages/glaze/src/scenarios/conway/Controls.tsx:31-33`) |
| `render(ticksDue, environment?)`          | Executes the pipeline once; throws when disposed; throws before any draw when an environment key duplicates a store key (`:610-636`)                                                    | Called once per rendered frame from `Engine.renderFrame` (`packages/glaze/src/core/engine/Engine.ts:326`)                                                                         |
| `dispose()`                               | Idempotent; unsubscribes from `Uniforms` and deletes all GPU objects (`:638-645,786-799`)                                                                                               | `Engine.dispose()` (`packages/glaze/src/core/engine/Engine.ts:268-283`), triggered by React cleanup (`packages/glaze/src/react/GlazeCanvas.tsx:65-69`)                            |
| `uploadResource(id, data, width, height)` | Replaces an `rg32f` data resource's contents and invalidates; throws for unknown/non-data ids; silent no-op when disposed (`:647-657`)                                                  | Fracture uploads its CPU reference orbit through `Engine.uploadResource` (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:97-105`)                           |

`onInvalidate` is the single callback through which the runtime asks for a new frame: uniform changes (`:592-594`), `reset()` (`:607`), and successful uploads (`:656`) all fire it. Engine wires it to `scheduler.invalidate()` (`packages/glaze/src/core/engine/Engine.ts:119`).

## 3. Internal operation and complete data flow

### 3.1 Construction: validation, then compilation

The constructor runs three phases (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:576-595`):

1. **Pure validation** (`:577`, implemented at `:58-169`) — no GL calls:
    - every resource has a non-empty id and positive integer `width`/`height` (`:58-71`); ids are unique (`:73-87`);
    - pass ids are non-empty and unique (`:89-103`);
    - every pass target and read references a declared resource (`:105-115`, `:117-137`); a pass may not declare the same sampler uniform twice (`:125-129`);
    - blend restrictions: a `blend` pass may not read its own target (`:151-156`), may not have cadence `init` (`:157-161`), and may not target an `rg32f` data resource (`:162-166`). The data-resource rule is only enforced **for blend passes** — see defect P1.
2. **VAO creation** (`:582`) — one vertex array object per runtime (`:553-559`).
3. **Compilation inside `try`** (`:584-590`): resources first (`:659-668`), then passes (`:670-694`). Any throw triggers `releaseGpuResources()` (`:786-799`) and rethrows. This releases every resource/program already registered by the runtime and covers the tested compilation-failure and incomplete-framebuffer paths (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:363-408`). An unexpected exception between GPU-object creation and registration is outside that guarantee; normal WebGL errors generally do not throw, and no such leak is established here.

Only after successful compilation does the runtime subscribe to `Uniforms.onChange` and forward notifications to `onInvalidate` (`:592-594`).

### 3.2 Resource compilation: RGBA8 ping-pong versus RG32F data

`compileResources` picks one of two shapes per declared resource (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:659-668`):

- **Default (`rgba8`, or any `format` other than `'rg32f'`)** — a `CompiledResource`: _two_ full texture+framebuffer pairs, `front` and `back` (`:259-298`, built by `createTexturePair` at `:246-257`). Textures are allocated with `texImage2D(…, RGBA8, w, h, …, RGBA, UNSIGNED_BYTE, null)` (`:181-192`), `NEAREST` min/mag filtering (`:193-194`), and the declared wrap mode (`REPEAT` or `CLAMP_TO_EDGE`, `:171-173,196-198`). Each texture gets a framebuffer with `COLOR_ATTACHMENT0`, and completeness is checked immediately — an incomplete framebuffer deletes the framebuffer and throws (`:203-223`).
- **`format: 'rg32f'`** — a `CompiledDataResource`: a _single_ texture, no framebuffer (`:300-352`). It is allocated `RG32F`/`RG`/`FLOAT` and forced to `NEAREST` because linear filtering of 32-bit floats is not guaranteed (comment at `:325`). It is meant to be written from the CPU via `uploadResource` and only ever _read_ by passes — its type JSDoc says "jamais ciblée par une passe" (`packages/glaze/src/core/pipeline/types.ts:58-61`).

Initialization data is `null` in both cases: the GL specification initializes texture memory to zeros. Rendering to an `rg32f` texture is impossible by construction because `requireResource` accepts only `CompiledResource` (`:770-776`).

### 3.3 Pass compilation: fullscreen triangle, programs, active uniforms

For each declared pass, `compilePasses` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:670-694`):

1. rejects passes whose `reads` count exceeds `MAX_TEXTURE_IMAGE_UNITS` (`:671-683`; the parameter read is defensive — a non-positive or non-numeric result is treated as unlimited, `:672-675`);
2. compiles a `CompiledPassProgram`: the fixed fullscreen vertex shader plus the pass's fragment shader (`:493-515`). Shader objects are always deleted in a `finally` block, including on link failure (`:501-512`); compile and link failures delete the failed object and throw with the pass id and info log (`:354-399`);
3. collects the program's **active uniforms** — those the GLSL compiler kept — into a name→(location, type) map (`:401-425`);
4. precomputes sampler bindings: read _i_ of the pass binds texture unit _i_, starting at 0 for every pass (`:691`).

The shared vertex shader needs no vertex buffer: it derives positions from `gl_VertexID` (`:15-24`). Evaluated per vertex:

```text
id 0 → (x, y) = (-1, -1)
id 1 → (x, y) = ( 3, -1)
id 2 → (x, y) = (-1,  3)
```

(`float((id & 1) << 2) - 1.0` and `float((id & 2) << 1) - 1.0`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:17-23`.) The triangle over-covers the `[-1,1]²` clip square, so every fragment of every viewport is produced by `drawArrays(TRIANGLES, 0, 3)` (`:545`). The source comment "three vertices cover [-1, 1]^2" understates the coverage — harmless, but not literally what the coordinates say (**Verified in code** for the coordinates; the comment mismatch is a documentation nit).

### 3.4 `render()`: the frame path

`render(ticksDue, environment = {})` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:610-636`) executes, in order:

1. **Disposed check** — throws `'PipelineRuntime has been disposed…'` (`:611-613`).
2. **Store/environment collision check** (`:615-622`) — for _every_ environment key, if `uniforms.get(name)` is defined, throw before any draw. This covers keys no shader declares; it is the pipeline-side half of engine.md F2. Locked by test (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:261-275`, which also asserts zero draws).
3. **VAO bind** (`:624`).
4. **Init passes** — if `needsInit` (true after construction and after `reset()`), run every pass with cadence `'init'` in declaration order, then clear the flag (`:626-629`, loop at `:696-702`). If an init pass throws, the flag stays true, so the next render re-runs _all_ init passes from the start.
5. **Frame and tick passes** (`:704-717`) — still in declaration order: each `'frame'` pass runs once; each `'tick'` pass runs `ticksDue` times:

```text
for pass of passes (declaration order):
    if pass.cadence == 'frame': executePass(pass)
    if pass.cadence == 'tick':  repeat ticksDue times: executePass(pass)
```

This is the `ticksDue → tick-pass repetition` seam flagged by time.md §10: the environment was built once per rendered frame (Engine.ts `:321-324`), so repeated executions of a tick pass receive **identical** uniform values — there is no per-tick time, frame index, or tick counter inside the pipeline. Conway and Automa accept this by construction (each tick is a pure cellular-automaton step reading the ping-pong state); SpeedLab exists to make the decoupling visible (time.md §3.6). 6. **State restoration** — unbind the VAO, bind the default framebuffer, disable `BLEND` (`:633-635`).

`ticksDue` is not validated: a positive fractional value produces `ceil(ticksDue)` executions, while a negative value or `NaN` produces zero. `Number.POSITIVE_INFINITY` makes the tick loop non-terminating (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-717`). In production the value always comes from `Clock.advance`, which floors and caps at 8 (`packages/glaze/src/core/time/Clock.ts:181,202`), so it is a nonnegative integer (**Verified in code** for the Clock side; the public pipeline boundary accepts anything — noted as a limitation in section 4.8).

### 3.5 Per-pass execution: target, reads, blend, draw, swap

`executePass` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:719-727`) runs five steps:

1. **Feedback detection** — `passReadsTarget` (`:50-56`) is true when the pass targets a resource it also reads. This is computed from the description, not from runtime state.
2. **Target binding** (`:743-753`):

```text
target 'screen'            → bindFramebuffer(null); viewport(0, 0, drawingBufferWidth, drawingBufferHeight)
target { resource }, non-feedback → bindFramebuffer(front.framebuffer); viewport(0, 0, resource.width, resource.height)
target { resource }, feedback     → bindFramebuffer(back.framebuffer);  viewport(0, 0, resource.width, resource.height)
```

Screen passes therefore always track the canvas drawing buffer, while offscreen passes use the resource's fixed declared dimensions — the mechanism behind engine.md F5 (`uResolution` is not the active target's size). 3. **Read bindings** (`:755-761`) — for read _i_, activate texture unit `TEXTURE0 + i` and bind the resource's `readingTexture`, which is always the **front** texture (`:280-282,333-335`). Any declared resource may be read, including `rg32f` data resources (`:778-784`). 4. **Blend state** (`:729-741`) — `'alpha'` enables `BLEND` with `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)`; anything else explicitly disables `BLEND`, so no state leaks between passes (verified by the exact call-sequence test, `packages/glaze/src/core/pipeline/PipelineRuntime.test.ts:100-135`). 5. **Draw and swap** (`:725-726,763-768`) — the program draws (section 3.6), then a feedback pass swaps its resource's front/back pair; non-feedback passes never swap.

The ping-pong invariant, for a feedback pass:

```text
reads  front.texture  →  writes back.framebuffer  →  swap()
after swap: front holds the newest content; the old front (now back) holds the previous generation
```

(`packages/glaze/src/core/pipeline/PipelineRuntime.ts:259-262,284-292`.) The alternation is locked by the mock test that asserts each draw's target texture equals the previous draw's read texture (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:182-211`). Non-feedback writes land in `front` directly, which is what makes fixed post-processing chains (post-process scenario, Shadertoy effect chains) read their input correctly on the next pass.

### 3.6 Uniform upload and the GLSL mapping

`CompiledPassProgram.draw` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:517-546`) binds its program, then uploads three groups in a fixed order:

1. every **store** entry (`uniforms.entries()`), `:524-529`;
2. every **environment** entry, `:531-536`;
3. the pass's **sampler unit** bindings via `uniform1i(location, unit)`, `:538-543`.

Only names present in the program's active-uniform map are written; everything else — store or environment values no shader declares — is silently skipped. Because store and environment keys cannot overlap (step 2 of §3.4), the store/environment upload order cannot overwrite one another.

Each value is uploaded through `uploadUniformValue` (`:437-491`) according to the **shader's declared type** (integer-like versus float-like, `:427-435`) and the **value's arity**:

| JS `UniformValue` | float-like (`float`, `vec2..4`) | integer-like (`int`, `ivec2..4`, `bool`) |
| ----------------- | ------------------------------- | ---------------------------------------- |
| `number`          | `uniform1f(v)`                  | `uniform1i(trunc(v))`                    |
| `[a, b]`          | `uniform2f(a, b)`               | `uniform2i(trunc(a), trunc(b))`          |
| `[a, b, c]`       | `uniform3f(…)`                  | `uniform3i(…)`                           |
| `[a, b, c, d]`    | `uniform4f(…)`                  | `uniform4i(…)`                           |

`trunc` is `Math.trunc` — toward zero (`-1.9 → -1`), locked by the upload test (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:213-259`, including `uCount: 3.9 → 3`, `uIndices: [1.2, 2.8, -1.9] → [1, 2, -1]`, and a bool receiving `1`). The **width** of the value is never compared against the declared uniform's width; mismatches issue a GL call with the wrong arity (for example `uniform2f` on a `float` location), which per the GL specification generates `INVALID_OPERATION` and leaves the uniform unchanged (spec-based; see P2).

The static mapping covers the tested float/int/bool scalar and vector cases. Non-finite JavaScript numbers remain non-finite after `Math.trunc`; unsigned GLSL types (`uint`, `uvec2..4`), matrices, and other unsupported types have no explicit runtime diagnosis (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:427-491`). Their GL outcome is not established by the mocks.

### 3.7 `uploadResource` and data resources

`uploadResource(id, data, width, height)` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:647-657`):

1. returns silently when disposed (`:648-650` — contrast with `render`, which throws; see P5);
2. throws `Resource "…" is not a data resource.` unless the id maps to a `CompiledDataResource` (`:651-654`);
3. delegates to `CompiledDataResource.upload` (`:338-347`), which checks the length contract

```text
data.length === width * height * 2        // RG = 2 float32 texel components
```

and then _reallocates_ the texture with `texImage2D(…, RG32F, width, height, …, RG, FLOAT, data)` at the requested dimensions; 4. fires `onInvalidate` (`:656`).

The initial declared `width`/`height` of a data resource only seed the first allocation; uploads may change the size permanently. Fracture's perturbation Mandelbrot relies on exactly this: its orbit texture height grows with iteration capacity (`packages/fracture/src/experiments/mandelbroot-pertubation/referenceOrbit.ts:75-78`, upload at `packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:97-105`). `upload` does not validate that the new dimensions are positive integers, unlike description validation (`:63-70`) — the zero-size edge is unguarded (P3).

### 3.8 `reset()`

`reset()` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:601-608`) sets `needsInit = true` and fires `onInvalidate`. Nothing else changes: no resource is cleared, no uniform or controller is touched, and the ping-pong pairs keep their current content until an init pass overwrites the resource's front texture. The next render therefore re-runs all `'init'` passes before the normal frame/tick flow. This is the machinery under `Engine.reset()`, and the reason that operation means "re-seed init passes", not "restore initial state" (engine.md F6).

### 3.9 `dispose()` and cleanup after partial construction

`dispose()` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:638-645`) is idempotent: it flags `disposed`, unsubscribes the `Uniforms` listener (so late `uniforms.set` calls no longer invalidate), and calls `releaseGpuResources()` (`:786-799`), which deletes every registered program, resource texture and framebuffer, and the VAO, then empties the containers. The constructor's failure path reuses the same release (`:587-590`), and the inner helpers clean up their own partial allocations at each nesting level: an incomplete framebuffer deletes its framebuffer (`:216-220`), a failed resource deletes its texture (`:240-243`), a failed back-buffer pair destroys the front (`:251-256`). The tested paths assert exact mock deletion counts (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:344-408`). They do not establish cleanup after an unexpected exception between object creation and registration, nor real-driver deletion behavior.

After disposal, the runtime is a closed object: `render` throws (`:611-613`), `reset` and `uploadResource` are silent no-ops (`:602-604,648-650`).

## 4. Conventions

### 4.1 Dimensions and pixels

- Resource `width`/`height` are integers in **texels**, not CSS pixels; they are declared once and fixed for the runtime's lifetime except for `rg32f` re-uploads (section 3.7).
- Screen passes render into the canvas drawing buffer; their viewport is `drawingBufferWidth × drawingBufferHeight` physical pixels (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:746`), which is `round(cssSize × DPR)` per Engine (`packages/glaze/src/core/engine/Engine.ts:38-51`). Offscreen passes use the resource's declared texels as viewport (`:752`).

### 4.2 Formats, channels, types

| Format              | Storage                 | Channels         | Created by                          | Targetable                          | Written by                    |
| ------------------- | ----------------------- | ---------------- | ----------------------------------- | ----------------------------------- | ----------------------------- |
| `'rgba8'` (default) | `RGBA8`/`UNSIGNED_BYTE` | RGBA, normalized | `createTexture` (`:181-192`)        | yes (`requireResource`, `:770-776`) | passes                        |
| `'rg32f'`           | `RG32F`/`FLOAT`         | RG, 32-bit float | `CompiledDataResource` (`:313-324`) | no                                  | CPU via `uploadResource` only |

The `'rg32f'` design avoids render-to-float and therefore does not need `EXT_color_buffer_float`; sampling/uploading `RG32F` textures is WebGL2 core. No extension check exists anywhere in the module (**Verified in code** — absence). Precision is left to the shader source; the pipeline never injects `precision` qualifiers (each fragment shader brings its own, e.g. `packages/glaze/src/scenarios/conway/brush.glsl:2`, and Fracture adds `precision highp sampler2D` to read float texels, `packages/fracture/src/experiments/mandelbroot-pertubation/fragment.glsl:4`).

### 4.3 Wrap and filtering

- `wrap: 'repeat'` → `GL.REPEAT` (torus); `'clamp'` → `GL.CLAMP_TO_EDGE`; applied to both S and T (`:171-173,196-198,328-330`).
- Filtering is always `NEAREST` for both formats (`:193-194,326-327`); there is no mipmapping and no linear option. For `rg32f` this is required by the float-linear extension gap (comment at `:325`); for `rgba8` it is a simplification with visible consequences for fixed-size post-processing (P7).

### 4.4 Pass order and cadence

- Within one `render()`: **all** init passes first (declaration order), then frame/tick passes in declaration order, ticks repeated (`:696-717`). Declaration interleaving is allowed and the execution test locks the exact order `init-c, frame-a, tick-b ×2, frame-d` (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:143-180`).
- Cadence meanings: `'init'` — once after construction and after each `reset()`; `'tick'` — once per due tick, sharing the frame's environment; `'frame'` — once per render.
- `init` passes may not blend (`:157-161`); blending is for overlay passes over established content (**Interpretation** for the rationale; the rule itself is **Verified in code**).

### 4.5 Texture units and samplers

- Read _i_ of a pass binds unit _i_; units restart at 0 for every pass; the sampler uniform is set to that unit index (`:538-543,755-761,691`).
- Texture-unit bindings persist across passes and frames (nothing unbinds at the end of `render`), which is harmless because each pass binds exactly the units its reads declare (**Verified in code**; noted as an observation, not a defect).
- The store/environment collision check does not reserve sampler names — a store or environment value whose name matches a sampler uniform is uploaded as a number and per-spec generates `INVALID_OPERATION` (P2).

### 4.6 Front/back semantics

- `front` is always what passes read; feedback passes write `back` and then swap (`:284-292,763-768`).
- A resource used only as a non-feedback target never swaps; its `back` texture stays unused (zeros). This is invisible unless a consumer mixes feedback and non-feedback targeting of the same resource across passes — no in-repo description does (**Verified in code** by inspecting all descriptions in section 7).

### 4.7 Blending

`blend: 'alpha'` composites straight (non-premultiplied) alpha over the target's current content:

```text
rgbOut = src.rgb * src.a + dst.rgb * (1 - src.a)
aOut   = src.a           + dst.a   * (1 - src.a)
```

(From `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:729-741`; the GL math is spec-based, the call is **Verified in code**.) Without `blend`, the pass simply replaces the target (no blending is enabled, and there is no clear — the fullscreen triangle covers every pixel). `packages/glaze/src/core/pipeline/types.ts:24` documents this as "Straight-alpha compositing over the target; absence replaces the target."

### 4.8 Lifecycle and error policy

- **Construction** validates everything cheap, then allocates; any failure releases all GPU objects before rethrowing (section 3.9).
- **Runtime failures during `render()`** — an unknown targetable id throws from `requireResource` (`:770-776`) mid-frame; the per-frame cleanup at `:633-635` is skipped, so VAO/framebuffer bindings and blend state are left as the failed pass set them. The exception then propagates through `Engine.renderFrame` into the scheduler, where it stops rescheduling (time.md T1, engine.md F1) — the pipeline adds no catch of its own (**Verified in code**; there is no `try`/`catch` in `render`'s execution path, `:610-636`).
- **After disposal**: `render` throws; `reset`/`uploadResource` are silent (`:602-604,648-650`).
- **`ticksDue` contract**: finite nonnegative integer, guaranteed upstream by `Clock.advance` (`packages/glaze/src/core/time/Clock.ts:181,202`); the pipeline itself does not enforce it, and a direct `Infinity` input does not terminate (P9).

## 5. Pitfalls, limitations, and defects

Severity reflects likely consumer impact, not author intent. Cross-domain duplicates keep the other report's identifier for the final reconciler.

### P1 — Medium: a non-blend pass can target an `rg32f` data resource; validation passes and the first render throws

**Verified in code.** The data-resource target ban lives inside `if (pass.blend !== undefined)` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:151-167`), so a pass without `blend` targeting a data resource sails through construction (its target id _is_ declared, `:105-115`). At the first render, `bindTarget → requireResource` throws `Unknown or non-targetable resource: "…"` because `CompiledDataResource` is not a `CompiledResource` (`:743-753,770-776`). If the offending pass has cadence `'init'`, `needsInit` stays true and every subsequent render re-runs all init passes before failing again (`:626-629`).

The type JSDoc states the intended contract plainly: an `rg32f` resource is "jamais ciblée par une passe" (`packages/glaze/src/core/pipeline/types.ts:58-61`). The validator enforces it only for the blend case, and the resulting runtime error message ("Unknown or non-targetable") misdescribes a _declared but wrong-kind_ resource. No write reaches the data resource, although earlier passes in the same frame may already have drawn. When driven by `GlazeCanvas`, the failure occurs in the scheduler's RAF callback, is not routed to `onError`, propagates as an uncaught error, and joins Engine F1 / Time T1's scheduler-stall path (`packages/glaze/src/react/GlazeCanvas.tsx:35-54,56-68`; `packages/glaze/src/core/time/FrameScheduler.ts:97-135`).

### P2 — Medium: uniform type/width mismatches and sampler-name collisions are silent WebGL errors; nothing checks `getError`

**Verified in code.** `uploadUniformValue` chooses the `uniformNf`/`uniformNi` call from the value's arity and the shader's type, but never compares that arity against the declared uniform's vector width (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:437-491`). A `vec2` store value aimed at a `float` uniform (or a `number` aimed at a `vec2`) issues a wrong-arity call which, per the GL specification, generates `INVALID_OPERATION` and leaves the uniform at its previous value (spec-based; not driver-validated here). No code in the module — or in Engine — calls `gl.getError` (**Verified in code**, repository-wide absence).

Two consumer-visible consequences:

1. **Wrong-width uploads render stale/zero data silently.** The randomart post-processing regression test documents the exact failure mode: a `uResolution` declared with the wrong GLSL type "makes the uniform upload fail with INVALID_OPERATION and leaves it at (0, 0), which turns the effect into a flat or black image" (`packages/randomart-ui/src/postProcessing/effects.test.ts:7-19`); engine.md §5 records the same case.
2. **Sampler names are not reserved.** `collectActiveUniforms` keeps sampler uniforms in the same map as value uniforms (`:401-425`, no type filter), so a store or environment entry named like a read uniform (say `uState`) is uploaded as a number via `uniform1f/2f/…` on a `sampler2D` location — per spec an ignored `INVALID_OPERATION` — before the correct `uniform1i` unit binding lands (`:524-543`). The description validator cannot catch this because it never sees the `Uniforms` store (`:139-169`), and the render-time collision check only compares store keys against environment keys (`:615-622`).

**Interpretation.** The strict store/environment collision check (engine.md F2) shows the project wants these mistakes to fail loudly; the missing width check and the unchecked sampler namespace leave a quieter sibling of the same mistake undiagnosed.

### P3 — Low: `uploadResource` dimensions do not enforce the positive-integer description contract

**Verified in code.** `CompiledDataResource.upload` checks only `data.length === width * height * 2` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:338-347`); `uploadResource` adds no dimension validation (`:647-657`). Description validation, by contrast, demands positive integers (`:63-70`). Zero, fractional, or negative dimensions can reach `texImage2D` when the buffer length matches; two negative dimensions can even produce a positive matching length. Negative dimensions are invalid under the ES `glTexImage2D` error rules (spec-based). The static evidence does not establish the GL error or sampling result for zero or fractional dimensions, and no real driver was exercised. Deliberate resizing (fracture, section 3.7) is legitimate; the missing API-boundary validation is the gap.

### P4 — Low: `ResourceDescription` is declared twice in `types.ts` (accidental declaration merging)

**Verified in code.** The interface appears at `packages/glaze/src/core/pipeline/types.ts:7-13` and again at `:53-63` with an added `format?`. TypeScript merges the two declarations (shared members have identical types), so the effective type is the merged one and everything compiles. Git history shows commit `314445b6` ("gros refactor de tout") created the file with both blocks in one step. **Interpretation:** a refactor leftover, not a deliberate merge — the file reads as if the format extension were grafted on and the first block forgotten. Maintenance hazard only; no runtime effect.

### P5 — Low: disposal error policy is inconsistent (`render` throws, `reset`/`uploadResource` are silent)

**Verified in code.** After `dispose()`, `render` throws (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:611-613`) while `reset` (`:602-604`) and `uploadResource` (`:648-650`) return silently. Engine layers the same asymmetry into its own facade and tests it there (`packages/glaze/src/core/engine/Engine.test.ts:393-411`). **Interpretation:** the silent variants make sense for React unmount races, but the split is undocumented at pipeline level, and only `render`-after-dispose is covered by a pipeline test (`packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:360`).

### P6 — Low: GLSL uniform arrays and unsupported value shapes are skipped without diagnosis

**Verified in code.** Uploads match store/environment keys against `activeUniforms` by exact name (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:524-536`). For a GLSL uniform _array_, the spec reports the active name as `name[0]` (spec-based), so a consumer's base-name `uFoo` entry does not match and is silently skipped; an entry literally named `uFoo[0]` can upload the first element, but whole-array upload is unsupported. Values outside the `UniformValue` union at runtime (a 5-tuple, a 1-tuple) fall through `uploadUniformValue`'s switch without uploading (`:454-490` has cases 2/3/4 only). `UniformValue` also caps at 4 components: there is no `mat*`, no float-array, no `samplerCube` support — an API boundary rather than a defect, but nothing rejects or explains it at runtime. Non-finite numbers and unsigned GLSL types likewise have no established diagnostic (section 3.6).

### P7 — Low (limitation): `NEAREST`-only filtering for all resources, including RGBA8

**Verified in code.** Both resource kinds hard-code `NEAREST` min/mag filters (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:193-194,326-327`); there is no per-resource option. For `rg32f` the comment gives the reason: linear filtering of float32 textures is not guaranteed without `OES_texture_float_linear` (`:325`). For `rgba8`, linear filtering is WebGL2 core, so the restriction is a simplification, not a constraint. Practical effect: any post-processing chain whose resource size differs from the canvas is resampled nearest-neighbor — the post-process scenario pins a 512×512 resource and its display pass samples it with `texture()` (`packages/glaze/src/scenarios/post-process/Scene.tsx:6,30-39,50-53`), so on any other canvas size the image aliases. Randomart avoids the problem by sizing its `main` resource from the container at DPR (`packages/randomart-ui/src/components/Scene.tsx:22-29,46-58`), keeping a 1:1 texel mapping. Listed as a limitation with real visual impact, not a correctness defect; per the issue's ground rule the absence of a feature is only a defect insofar as the impact is real — here it is, but bounded and consumer-avoidable.

### P8 — Low: `Uniforms` listener notification has no error isolation (same pattern as time.md T5)

**Verified in code.** `notifyListeners` iterates the `Set` directly (`packages/glaze/src/core/pipeline/Uniforms.ts:47-51`); a throwing listener aborts the round, propagates out of `set()`, and skips later subscribers — including, if it is registered earlier, the runtime's invalidate forwarder (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:592-594`), which would leave a uniform change without a scheduled frame. In production today the runtime is the only subscriber (checked in section 7.3), so exposure is nil in-repo.

### P9 — Low: direct `render` calls do not reject non-finite `ticksDue`

**Verified in code.** The tick loop increments until `tick < ticksDue` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-717`). A direct public call with `Number.POSITIVE_INFINITY` therefore never terminates; `NaN` executes zero ticks. Engine's production path is protected because `Clock.advance` returns a capped nonnegative integer (`packages/glaze/src/core/time/Clock.ts:166-181`). **Interpretation.** This is a latent public-boundary robustness gap, not an in-repository production failure; whether the runtime should validate its input is an author policy decision.

### Non-defect observations

- **No `getError` / context-loss handling anywhere** (`packages/glaze/src/core/pipeline/PipelineRuntime.ts`, `packages/glaze/src/core/engine/Engine.ts` — absence verified). On a lost context all calls become silent no-ops; recovery is out of scope for both modules and tracked as engine.md F11.
- **`releaseGpuResources` deletes objects that may still be bound** (current VAO, textures on units, framebuffer). GL deletion semantics unbind deleted objects from their attachment/binding points (spec-based), so this is safe; the module does not attempt explicit unbinding.
- **Init re-runs after a failed frame-pass render do not happen** — `needsInit` is consumed before frame/tick execution (`:626-631`), so a crash in a `'frame'` pass does not re-seed on the next attempt; only a crash _inside_ init re-runs init.
- **Two hand-rolled GL mocks coexist** (the minimal one inside `packages/glaze/src/core/pipeline/PipelineRuntime.test.ts:12-97` and the shared `packages/glaze/src/tests/webgl2Mock.ts:55-306`). Duplication, not a defect; the shared one superset-covers the small one's blend-event recording.
- **`MAX_TEXTURE_IMAGE_UNITS` is treated as unlimited if the parameter read misbehaves** (`:671-675`) — permissive fallback, deliberate defensive coding.

## 6. Tests and missing coverage

### 6.1 Existing direct coverage

`PipelineRuntime.behavior.test.ts` (shared `webgl2Mock`):

1. eight invalid-description cases in the parameterized table: empty ids, non-integer dimensions, duplicate resource/pass ids, unknown target/read resource, duplicate sampler uniform (`:14-117`), plus the separate texture-unit overflow test below;
2. `MAX_TEXTURE_IMAGE_UNITS` overflow rejection (`:119-140`);
3. execution order: init once, frame in order, tick once per tick, re-init after `reset()`, invalidation on reset (`:143-180`);
4. ping-pong alternation: draw _n_'s target texture equals draw _n+1_'s read texture and vice versa (`:182-211`);
5. the full uniform mapping incl. truncation, bool, and environment upload (`:213-259`);
6. store/environment collision rejection before any draw (`:261-275`);
7. invalidation on observable uniform change only, none for `notify: false`, none after dispose (`:277-295`);
8. RG32F upload shape, length rejection, non-data rejection, invalidation (`:298-342`);
9. disposal: idempotence, exact deletion counts, render throws (`:344-361`);
10. cleanup after shader-compile failure and after an incomplete framebuffer (`:363-408`).

`PipelineRuntime.test.ts` (hand-rolled event-recording mock):

1. exact enable/disable/`blendFuncSeparate` call sequence per pass, no leakage across passes and frames (`:100-135`);
2. blend allowed on a non-feedback resource target (`:137-166`);
3. blend rejected on feedback passes (`:168-185`) and on `'init'` (`:187-203`).

`Uniforms.test.ts`: initial values/iteration, update, `notify: false`, unsubscribe (`packages/glaze/src/core/pipeline/Uniforms.test.ts:5-35`).

### 6.2 Missing coverage

- **No real WebGL anywhere.** Every pipeline test runs on JS mocks; no headless GL, no browser test. The mocks hard-code success (`getShaderParameter` succeeds unless the source contains `'compile-error'`, `packages/glaze/src/tests/webgl2Mock.ts:228`), so nothing here validates driver behavior — the distinction this report maintains throughout.
- **Wrap/filter application is unasserted.** `resolveWrapMode` picks `REPEAT`/`CLAMP_TO_EDGE` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:171-173`), but both mocks swallow `texParameteri` (`packages/glaze/src/tests/webgl2Mock.ts:201`, `packages/glaze/src/core/pipeline/PipelineRuntime.test.ts:50`) — no test checks which wrap value a description produces, nor the `NEAREST` calls.
- **Viewport values are unasserted.** No test records `viewport` calls, so the screen-vs-resource viewport rule (section 4.1) is only source-verified.
- **P1**: no test for a non-blend pass targeting an `rg32f` resource (late failure at first render).
- **P2**: no test for wrong-width uploads or a store/sampler name collision; both would need error-flag capture the mocks don't implement.
- **P3**: no zero/non-integer-dimension upload test; the fracture resizing behavior itself has no glaze-side test either (only the consumer's mocked flow).
- **Disposal edges**: `reset()` and `uploadResource()` after disposal are untested at pipeline level (Engine tests the facade-level silence, `packages/glaze/src/core/engine/Engine.test.ts:393-411`).
- **`ticksDue` edge inputs** (fractional, negative, `NaN`, `Infinity`) are untested; the Clock contract is the only production guard (P9).
- **Upload groups' overwrite behavior**: no test that a later store entry does not overwrite an earlier environment upload for the _same program_ when both are active under different names — order-dependence is unexercised (harmless by the collision rule, but unasserted).
- **Multiple init passes and init failure**: the re-run-after-init-throw behavior (section 3.4) is untested.
- **`Uniforms` listener throwing** (P8) and re-entrant `set` from a listener are untested.

These are coverage observations, not claims that every untested path is defective.

## 7. Exhaustive usages

### 7.1 Inside `packages/glaze`

| Site                                                       | Usage                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/glaze/src/core/engine/Engine.ts:2-4,86,113-131`  | Constructs the runtime with the consumer pipeline + uniforms; wires `onInvalidate → scheduler.invalidate`; disposes on failure                                                                                                                                                                                                                                                    |
| `packages/glaze/src/core/engine/Engine.ts:159-164,173-178` | `reset()`/`uploadResource()` delegation                                                                                                                                                                                                                                                                                                                                           |
| `packages/glaze/src/core/engine/Engine.ts:319-328,335-357` | Builds the frame environment once and calls `render(frame.ticksDue, environment)`                                                                                                                                                                                                                                                                                                 |
| `packages/glaze/src/core/shadertoy/adapter.ts:2-7,33-83`   | Builds a `PipelineDescription` from a Shadertoy shader: source pass, then effect passes each reading `u_source` from the shared `main` resource and writing back into it (feedback ping-pong chain), the last effect targeting screen                                                                                                                                             |
| `packages/glaze/src/core/shadertoy/types.ts:2-7`           | `PipelineDescription`/`UniformValue` in the adapter interface                                                                                                                                                                                                                                                                                                                     |
| Conway                                                     | `resources: state 128×128 repeat` + seed(init)/brush(frame, feedback)/step(tick, feedback)/display(frame)/grid(frame, alpha blend) (`packages/glaze/src/scenarios/conway/Scene.tsx:11-58`); uniforms `uGridSize`, `uBrushRadius`, `uShowGrid` (`packages/glaze/src/scenarios/conway/Scenario.tsx:21-23`)                                                                          |
| Fractal                                                    | single screen pass, no resources (`packages/glaze/src/scenarios/fractal/Scene.tsx:44-53`)                                                                                                                                                                                                                                                                                         |
| Post-process                                               | two 512×512 clamp resources chained render-source → apply-vignette → display (`packages/glaze/src/scenarios/post-process/Scene.tsx:6,56-93`); `uIntensity` from a slider (`packages/glaze/src/scenarios/post-process/Controls.tsx:17-20`, `packages/glaze/src/scenarios/post-process/Scenario.tsx:12`)                                                                            |
| SpeedLab                                                   | 1×1 counter resource, init/tick(feedback)/display passes demonstrating tick cadence (`packages/glaze/src/scenarios/speedlab/Scene.tsx:88-119`)                                                                                                                                                                                                                                    |
| Shadertoy scenario                                         | consumes the adapter's description (`packages/glaze/src/scenarios/shadertoy/Scene.tsx:23-28`)                                                                                                                                                                                                                                                                                     |
| React                                                      | `GlazeCanvasProps.pipeline`/`frameUniforms` typing (`packages/glaze/src/react/types.ts:5-6,46-56`); provider-owned `Uniforms` (`packages/glaze/src/react/GlazeProvider.tsx:4,23`); `useUniforms` (`packages/glaze/src/react/hooks.ts:53-56`); engine recreation when `pipeline` identity changes (`packages/glaze/src/react/GlazeCanvas.tsx:29-70`)                               |
| Tests                                                      | `packages/glaze/src/tests/publicExports.test.ts:4-5,39-40`; `packages/glaze/src/react/hooks.test.tsx:6`; `packages/glaze/src/react/GlazeCanvas.test.tsx:9`, `packages/glaze/src/react/Fps.test.tsx:6`, `packages/glaze/src/react/CameraControls.test.tsx:6` (description types); `packages/glaze/src/core/engine/Engine.test.ts:7-8,405` (facade seam); the three pipeline suites |

### 7.2 External packages

| Package                                       | Usage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automa**                                    | Conway-style description regenerated when cols/rows change — `state` resource sized from the store, seed/brush/step/display/grid passes incl. alpha grid overlay (`packages/automa/src/components/Scene.tsx:16-66`); provider `Uniforms` with `uGridDims`/`uCellSize`/`uBrushRadius`/`uShowGrid` (`packages/automa/src/Experiment.tsx:29-36`); imperative updates via `useUniforms` (`packages/automa/src/components/Controls.tsx:16-18,32-40`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Art Canvas**                                | Five experiments, all single-pass screen pipelines typed `PipelineDescription` (`packages/art-canvas/src/experiments/cobweb/Scene.tsx:1-13`, `packages/art-canvas/src/experiments/equalizer/Scene.tsx:1-13`, `packages/art-canvas/src/experiments/folded-space/Scene.tsx:1-12`, `packages/art-canvas/src/experiments/guilloche/Scene.tsx:1-11`, `packages/art-canvas/src/experiments/shader-drawing/Scene.tsx:1-11`). Cobweb, Equalizer, Guilloché, and Shader Drawing create explicit provider-level stores (`packages/art-canvas/src/experiments/cobweb/Experiment.tsx:13`, `packages/art-canvas/src/experiments/equalizer/Experiment.tsx:15`, `packages/art-canvas/src/experiments/guilloche/Experiment.tsx:33`, `packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:30`); Folded Space uses the provider's default empty `Uniforms` (`packages/art-canvas/src/experiments/folded-space/Experiment.tsx:15`; `packages/glaze/src/react/GlazeProvider.tsx:17-27`) |
| **Fracture**                                  | Naive Mandelbrot: single screen pass (`packages/fracture/src/experiments/mandelbroot-naive/Scene.tsx:6-14`). Perturbation Mandelbrot: the only `rg32f` consumer — `refOrbit` resource declared `2048×1 rg32f clamp` (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:19-28`), resized uploads as orbit capacity changes (`packages/fracture/src/experiments/mandelbroot-pertubation/referenceOrbit.ts:75-78`), `engine.uploadResource` + `uniforms.set` per view drift (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:97-105`); its shader reads RG texels via `texelFetch` with `precision highp sampler2D` (`packages/fracture/src/experiments/mandelbroot-pertubation/fragment.glsl:4,20-21`)                                                                                                                                                                                                                                      |
| **Randomart UI**                              | Indirect: builds a Shadertoy adapter (description + frameUniforms) per source/effects/size and passes both to `GlazeCanvas` (`packages/randomart-ui/src/components/Scene.tsx:46-65`); its effect chain exercises the feedback `main` resource and the store-vs-environment rules; the `uResolution`-decl regression test documents P2's failure mode (`packages/randomart-ui/src/postProcessing/effects.test.ts:7-19`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **glaze3d, mol-demo, pixel, apps/playground** | No use of `core/pipeline` (checked; absence detail in 7.3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### 7.3 Absence checks

A repository-wide search for `PipelineRuntime`, `new Uniforms(`, `uploadResource`, `notify: false`, `uniforms.onChange`, `uniforms.entries`, `isDisposed`, and `core/pipeline` imports across `packages/` and `apps/` produced no site beyond those listed above. `PipelineRuntime` is constructed only by `Engine` and tests; `Uniforms.onChange` has no production subscriber other than the runtime; `notify: false` appears in no production code (tests only — `packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:289`, `packages/glaze/src/core/pipeline/Uniforms.test.ts:28`), so it is currently an unused-in-production escape hatch. No shader outside glaze/fracture/automa/art-canvas/randomart-ui depends on pipeline semantics; the equalizer's pointer/aspect math is a _uniform-consumer_ issue owned by scene-input.md, not a pipeline one.

## 8. Glossary proposals

`docs/GLOSSARY.md` already defines **Pass**, **Blend**, **Cadence**, **Target**, **Resource**, **Pipeline**, **Uniform**, and **Frame environment** (`docs/GLOSSARY.md:98-126`); `packages/glaze/docs/GLOSSARY.md` already defines **Wrap**, **Ping-pong**, **Front / back buffer**, **Binding**, **Texture unit**, and **Description / Runtime** (`packages/glaze/docs/GLOSSARY.md:10-19`). Proposals for terms used above that are not yet defined anywhere, kept implementation-independent:

- **Data resource**: A resource passes may read but never target; its content comes from the CPU, not from a pass.
- **Feedback pass**: A pass that reads the resource it targets; runs on a ping-pong pair so its input and output never collide.
- **Seed pass**: An init-cadence pass that establishes a resource's initial content; re-armed by reset.
- **Straight alpha**: Non-premultiplied compositing — the source contributes `rgb × alpha` over the destination.
- **Upload**: Replacing a data resource's contents from a CPU buffer, possibly at new dimensions.
- **Active uniform**: A shader uniform the GLSL compiler kept; only active uniforms receive values, and extras are ignored.
- **Fullscreen triangle**: The attributeless three-vertex draw that covers the viewport, the sole vertex path of every pass.

## 9. Author-only policy questions

1. Should the validator reject _any_ pass targeting a data resource (not only blend ones), at construction rather than first render (P1)?
2. Should sampler uniform names be reserved against store/environment collisions, or at least checked at draw time with a diagnostic (P2)?
3. Should `uploadResource` validate positive integer dimensions like description validation does (P3), and is the silent no-op after disposal intentional versus `render`'s throw (P5)?
4. Is the duplicate `ResourceDescription` declaration in `types.ts` a leftover to merge (P4)?
5. Is `NEAREST`-only filtering for RGBA8 resources a deliberate simplification, or should a per-resource filter option exist for fixed-size post-processing (P7)?
6. Is the `ticksDue` contract (finite nonnegative integer, guaranteed by Clock) considered part of the pipeline's public API, or should `render` validate fractional, `NaN`, and infinite inputs (P9)?
7. Should `PassBlend` stay a single-member union awaiting future modes, or is `'alpha'` the final set?
8. Should `Uniforms` grow a delete/remove API and error isolation around listeners (P8)?

## 10. Cross-domain checks for the other audits

- **time.md** asked this report to describe the `ticksDue → tick-pass repetition` seam and the shared-environment consequence — done in sections 3.4 and 4.4; the "identical values for every repetition" claim matches time.md §3.6 exactly. time.md T1's scheduler stall is the downstream half of section 4.8's mid-frame failure note.
- **engine.md** F2 (uniform collisions fail late, on first render): the pipeline side is confirmed — the throw precedes any draw and covers every environment key (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:615-622`; test `packages/glaze/src/core/pipeline/PipelineRuntime.behavior.test.ts:261-275`). engine.md §3.5's render-boundary description (uniform order, viewport split) matches `packages/glaze/src/core/pipeline/PipelineRuntime.ts:517-546,743-753`.
- **engine.md** F5 / **scene-input.md** (`uResolution` is not the active target's size): confirmed from this side — screen viewports track the drawing buffer, offscreen viewports the resource's declared size (`:743-753`), and the pipeline contributes no per-target resolution uniform.
- **engine.md** F6 (reset semantics): confirmed — `reset()` only re-arms init (`:601-608`); resources and the store are untouched.
- **react-facade.md**: pipeline identity change → full Engine/runtime recreation → init passes re-run and GPU resources are rebuilt (`packages/glaze/src/react/GlazeCanvas.tsx:29-70`); consistent with react-facade's recreation seam. The `Uniforms` "mutation bypasses React" note (react-facade.md) is corroborated here: production code never subscribes UI components to `Uniforms.onChange` (section 7.3).
- **shadertoy.md**: the effect chain is a genuine feedback sequence on the shared `main` resource — each effect reads `u_source` from `main` and writes back into it until the last effect draws to screen (`packages/glaze/src/core/shadertoy/adapter.ts:64-78`); the pipeline's ping-pong rules make this safe, and the blend-on-feedback ban (`:151-156`) means no effect may declare `blend` — none currently does (`packages/randomart-ui/src/postProcessing/effects.ts:13-35`). The grain effect's `uResolution`-based UV only maps 1:1 because randomart sizes `main` from the container at DPR (`packages/randomart-ui/src/components/Scene.tsx:22-29`) — shadertoy.md should keep attributing that coupling to the consumer, not the pipeline.
- **scenarios.md**: Conway and Automa are the reference users of init/tick/frame + feedback; SpeedLab of tick cadence with a 1-texel resource; post-process of the non-feedback chain; all five art-canvas experiments are single-pass descriptions. The uniform upload conventions every scenario relies on (truncation for ints, environment override rules) are sections 3.4 and 3.6 here.
- **uPointerPosition.md**: its upload-path claims (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:517-545,437-460`) re-verified against the current tree; the "no aspect multiplication in the pipeline" conclusion holds — vector environment values reach `gl.uniform2f` unchanged.

## Completion confirmation

This report is complete and self-contained for `packages/glaze/src/core/pipeline/**` and its Engine/React/adapter/consumer seams. Every `file:line` citation above was checked against the current working tree during this session; formulas are fenced; **Verified in code** is distinguished from **Interpretation** and from spec-based (static WebGL-call) evidence throughout; nothing here should be read as real-driver validation. Only this file was written; no source, test, or configuration file was modified, and no artifact-generating command was run.

Principal verified defects: **P1** — non-blend passes escape the data-resource target ban and fail only at first render, with a misleading message and the shared scheduler-stall consequence; **P2** — uniform width/type mismatches and sampler-name collisions are spec-based `INVALID_OPERATION`s (documented black-output case in randomart) because no `getError` is ever consulted; **P3** — upload dimensions are not checked against the positive-integer contract; **P4** — accidental duplicate `ResourceDescription` declaration; plus low-severity lifecycle/coverage gaps (P5–P9) and the deliberate `NEAREST`-only filtering limitation (P7).
