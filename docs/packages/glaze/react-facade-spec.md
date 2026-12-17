# Glaze React facade — restructuring spec

Restructuring specification for `packages/glaze/src/react/`, produced by the wayfinder map
[glaze React facade restructuring](https://github.com/joska-p/pg_lab/issues/68). Input material:
the audit at [`react-facade-audit.md`](./react-facade-audit.md) (findings **F1–F5** for context
loss, **D1–D4** for DX) and the map's decision tickets (#70–#75). Where this spec and the audit's
recommendation table diverge, **this spec wins** — the audit stays as analysis material.

Glossary terms (**Engine availability**, **Engine recreation**, **Reseed**, **Glaze fault**,
**Fault phase**, **Fault containment**, **Context-loss episode**, **Evidence level**,
**Honesty rule**, **Remediation wave**, **Wave gate**) are used as defined in
[`docs/GLOSSARY.md`](../../GLOSSARY.md). ADRs: [0003](../../adr/0003-engine-survives-context-restoration.md),
[0004](../../adr/0004-one-fault-one-observation-point.md),
[0005](../../adr/0005-store-as-single-invariant-holder.md).

## 1. Scope & provenance

- **In scope**: the facade (`GlazeCanvas`, `GlazeProvider`, `hooks`, `types`, `CameraControls`,
  `Fps`) and the core surfaces it rests on (`Engine`, `PipelineRuntime`, `EngineStore`, `Uniforms`,
  `errors`).
- **Out of scope**: consumer experiments (`art-canvas`, `fracture`, `automa`) — observation
  terrain, never a work site — and non-glaze packages. Implementation tickets are cut at the start
  of the implementation effort, not here.
- **Provenance**: every decision below was locked in a map ticket (#68's Decisions so far); this
  document is their consolidation, not a new decision point. Research findings on pro-library
  conventions (three.js, regl, PixiJS, R3F) came through the map's human-run research ticket (#69).

## 2. Consumer contract

The resulting public surface, once all waves land:

| Surface                          | Contract                                                                                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GlazeProvider`                  | Composition root: creates lazy-default controllers, resolves tri-state overrides (`undefined` default / instance / `null` disabled), hosts a stable-identity `EngineStore`. Never writes the store. (ADR 0005)                                                                  |
| `GlazeCanvas`                    | Thin adapter: claims the store slot on mount, construct → start → publish, owns the `ResizeObserver`, unpublish → dispose on unmount. New props `onContextLost`/`onContextRestored`. (ADRs 0003, 0005)                                                                          |
| `useEngine()`                    | The mounted Engine, or `null` meaning exactly "no Engine mounted (yet or anymore)" — never "context lost". The Engine stays published during a loss. (ADR 0003)                                                                                                                 |
| `useSyncUniforms(values)`        | Declarative one-way write (render → instance): deps-less effect pushing every key through `Uniforms.set`, which filters equal values. Absent keys are not removed. No re-render.                                                                                                |
| `useNumberUniform(name)`         | Unchanged: `useSyncExternalStore` on `onChange`.                                                                                                                                                                                                                                |
| `useUniforms().set(name, value)` | Imperative write. Equality check in `Uniforms.set`: `===` for numbers, element-wise for tuples (different lengths count as changed, `NaN` counts as changed); an equal value keeps the old reference and skips store + notify.                                                  |
| Error chain                      | One fault, one observation point: `onError` when provided, else park-and-rethrow at render to the nearest error boundary. Loss is an event (`onContextLost`/`onContextRestored`), restoration failure the only `'context-loss'` fault, retried on explicit recovery. (ADR 0004) |
| `Engine.isContextLost`           | Plain getter, the only loss observability on the Engine. No reactive loss status in the store or hooks. (ADR 0003)                                                                                                                                                              |
| `pipeline` prop                  | Must be referentially stable. A change recreates the Engine (Engine recreation, per glossary). A DEV warning fires on unstable identity (inline literal).                                                                                                                       |

## 3. Concern: context loss & rebuild (F1–F4)

**Decision** (ADRs [0003](../../adr/0003-engine-survives-context-restoration.md), tickets #70, #72,
#73): the Engine survives restoration — identity preserved from mount to unmount, GPU state rebuilt
internally by `PipelineRuntime.rebuild()`, loss treated as an event and an honest time gap, never
as a fault or a replacement.

### Contracts (consumer guarantees)

- **C1 — Stable identity across a loss/restore cycle.** The Engine instance observed by
  `useEngine()` is identical before and after restoration. (Kills F1: no consumer effect re-runs,
  `Fps` windows and `CameraControls` bindings survive, the implicit re-upload contract is removed.)
- **C2 — Published throughout the episode.** The Engine stays published in the store during the
  **Context-loss episode**; `useEngine()` never dips to `null` because of a loss. (Kills F3's
  ambiguity.)
- **C3 — Automatic re-upload, last wins.** `uploadResource` data is retained CPU-side by the
  runtime and re-uploaded by `rebuild()`. An `uploadResource` call during a loss updates the
  retained copy; the restoration uploads the most recent data. The consumer re-upload contract no
  longer exists.
- **C4 — Reseed on restoration.** The rebuild re-runs the pipeline's init passes (feedback content
  is not preserved — it lives only on the GPU); Clock time and Controllers are unaffected.
- **C5 — Honest time gap.** The scheduler stops during the loss and `lastTimestampMilliseconds` is
  preserved: the first restored frame's `uFrameDelta` spans the whole loss, tick bursts are capped
  by `MAX_TICKS_PER_FRAME`, `frameIndex` continues. No special temporal handling; shaders own
  clamping. (Hidden-tab behavior of #19.)
- **C6 — Pre-loss scheduling state restored, never forced.** After a successful rebuild: continuous
  presentation if the Clock was running, render-on-demand if paused (one invalidated frame after
  the Reseed). Never an unconditional `start()`.
- **C7 — Loss observability.** `onContextLost`/`onContextRestored` props on `GlazeCanvas` observe
  the episode; `Engine.isContextLost` is the imperative getter. No reactive loss status anywhere.
- **C8 — Deferred mount (F4).** A `pipeline` change while the context is lost retains the pending
  pipeline and mounts the new Engine directly on `webglcontextrestored`; no Engine is ever
  constructed on a lost context by the facade, so the black-canvas failure path no longer exists.

### Invariants (implementation guarantees)

- **I1 — `rebuild()` is the constructor compile path in place.** Recompile all pass programs (real
  GLSL compile), recreate VAO, textures, and framebuffers for every resource, resolve
  canvas-matched resources against the current drawing buffer, re-upload retained CPU copies, set
  `needsInit = true`, keep the existing `uniforms.onChange` subscription. Same runtime instance.
- **I2 — The Engine owns both loss listeners.** `webglcontextlost` (preventDefault, stop
  scheduler, end active pointer stroke, notify) and `webglcontextrestored` (rebuild + resume). The
  facade collapses to a pure observer and its `handleContextRestored`/`mountEngine` choreography is
  deleted.
- **I3 — Restoration failure is the only `'context-loss'` fault.** A rebuild failure enters an
  ordinary fault/recovery episode; retry only on explicit recovery (`start()`/`invalidate()`), no
  automatic retry. A lost context itself is never a `GlazeFault`.
- **I4 — Loss-gated call semantics.** During a loss: `uploadResource` updates the retained copy
  (C3); `resetPipeline`, `invalidate`, `start` stay no-ops (restoration re-runs init passes;
  recovery is covered by I3/C6).

### Rejected consequences (accepted costs)

- No feedback (ping-pong) content preservation across restoration — GPU-only state, doubling
  framebuffer memory was rejected; a restoration is worth a Reseed (C4).
- No reactive loss status (store field, hook, or context): consumers who need display state use
  the canvas props; rejected to keep `useEngine()` single-meaning.
- A runtime-held CPU copy of every uploaded resource — negligible at playground scale, accepted in
  exchange for the removed consumer contract.
- No special handling of the loss-period time jump — honest delta, accepted (C5).

## 4. Concern: provider / canvas split (F1, F2)

**Decision** (ADR [0005](../../adr/0005-store-as-single-invariant-holder.md), tickets #70, #71):
the Provider stays the composition root, the store becomes the single invariant holder, the canvas
shrinks to a thin adapter.

### Contracts

- **C9 — One canvas owner per store.** A second `GlazeCanvas` under one provider fails at its
  mount effect with a precise message, same timing as today.
- **C10 — Provider never writes the store.** Sibling `useEngine()` calls return `null` before the
  canvas mounts, independent of mount order; the provider guarantees reachability, the canvas
  guarantees availability.
- **C11 — Disposal at unmount, not at loss.** The Engine is disposed exactly once, on unmount
  (terminal **Engine disposal**). Zombie listeners between loss and restoration are acceptable:
  they are gated no-ops on a dead context (per spec, GL calls on a lost context are silent no-ops),
  and disposing at loss would conflict with C1–C2.

### Invariants

- **I5 — The store holds the claim.** `EngineStore.claim()`/`release()` replaces the module-level
  `WeakMap` in `GlazeCanvas.tsx`; the single-canvas rule is enforced next to the engine slot and is
  testable at the mock seam without React.
- **I6 — Identity-checked publication.** `publish` keeps its single-slot identity check; a stale
  cleanup can never remove a newer Engine.
- **I7 — ResizeObserver stays in the facade.** Layout policy is a React concern; the Engine owns
  only the GL context.

### Rejected consequences

- Canvas-provided context (no provider): rejected — breaks mount-order independence (C10).
- Disposal at loss time (audit F2 as originally framed): rejected — superseded by C11; the zombie
  state is bounded and harmless, while the identity and publication guarantees are load-bearing.
- Multiple canvases per provider (last writer wins): rejected — controllers are shared per
  provider; a second canvas would silently steal them.

## 5. Concern: error chain (D2, part of F3)

**Decision** (ADR [0004](../../adr/0004-one-fault-one-observation-point.md), ticket #71): name and
document the existing architecture; do not redesign the transport.

### Contracts

- **C12 — One fault, one observation point.** Every `GlazeFault` is observable exactly once:
  `onError` when provided, otherwise park-and-rethrow at render to the nearest error boundary.
  Internal channels (throw-from-RAF, aggregated listener errors, silent guards) are never
  consumer-visible.
- **C13 — Cleanup faults never throw at unmount.** A **Cleanup fault** (aggregated disposal
  failures) terminates in `onError` when provided, else a DEV log. A throw from an effect cleanup
  has no observable recipient (a synchronous throw out of `useEffect` is not caught by a boundary —
  verified fact).
- **C14 — DEV fault diagnostics.** A DEV-gated `console.error` of the fault chain (phase +
  `errors`) runs in the facade alongside the official channel.
- **C15 — Non-canvas subscriber errors stay outside the fault contract.** Input, uniforms, pointer,
  view, and clock subscription errors are consumer subscription bugs, documented as such; only
  frame listeners owned by the canvas join a fault episode.

### Invariants

- **I8 — Parked-fault reset.** The parked fault clears on a successful publish (and never outlives
  a successful resumption), so an error-boundary Retry on the same instance cannot re-throw
  forever. (Note: with the rebuild design the "successful publish after restoration" path is moot —
  recorded, no code.)
- **I9 — Trimmed surface.** The sync-throw channels as consumer channels, the throw-out-of-RAF
  channel, and the `toGlazeFault` helper leave the consumer surface (dead once the facade always
  supplies a handler). An absence test pins their removal.

### Rejected consequences

- Typed-result transport redesign: rejected — the normalized fault + phases already covers the
  domain; no failure mode is removed by a redesign.
- Treating context loss as a fault: rejected — see I3/C7; loss is an event.
- Automatic retry of restoration failure: rejected — recovery is explicit.
- Removing DEV fault logging as "duplicate output": rejected — it is the DX diagnosis channel (D2).

## 6. Concern: DX (D1, D3, D4, F5)

**Decision** (ticket #74, #72; no ADR — reversible): uniform ergonomics and mechanical hygiene.

### Contracts

- **C16 — `useSyncUniforms(values)`.** Deps-less effect after every render pushing every key
  through `Uniforms.set` (which filters); first-run initialization included; keys absent from
  `values` are not removed; no re-render of the caller. Collapses the ~20-line per-experiment
  pattern (D1) to one call.
- **C17 — Equality in `Uniforms.set`.** Numbers `===`; tuples element-wise; different lengths
  changed; `NaN` changed (plain `===`, not `Object.is`); equal value keeps the old reference and
  skips store + notify (keeps `useSyncExternalStore` snapshots stable, skips redundant GPU upload).
  The `notify: false` option stays.
- **C18 — Direction model.** Declarative write → `useSyncUniforms`; imperative write →
  `useUniforms().set`; imperative read → `useUniforms().get`; reactive read → `useNumberUniform`
  (the only one that re-renders). No reactive tuple read until a consumer displays one.
- **C19 — Uniform updates never fault.** No interaction with the loss/error contracts: `rebuild()`
  re-uploads from retained CPU data, not via `onChange`, so a skipped notification cannot break
  restoration.
- **C20 — Hygiene.** English JSDoc everywhere (D3), `/** @public */` on all public hooks (D4),
  pipeline-stability documented plus the DEV warning on unstable `pipeline` identity (F5). No
  reactive tuple hook; tri-state controller override stays as is (D4).

### Invariants

- **I10 — The filter lives in `Uniforms.set`, nowhere else.** `useSyncUniforms` is a thin consumer;
  imperative writes get the same skip behavior from the single source of truth.

### Rejected consequences

- Hot-swapping the pipeline at preserved identity: rejected — complexity for a case no consumer
  has; pipeline change keeps recreating the Engine (glossary: **Engine recreation**).
- Reactive tuple read (`useTupleUniform`): deferred until a real display need appears.
- Removing the tri-state override: rejected — subtle but documented and consistent (D4).

## 7. Plan de vagues

Four **Remediation waves**, each with a **Wave gate**. Every finding and contract above is executed
in exactly one wave. Wave 1 before wave 2 (the deferred-mount fix of F4 assumes the Engine owns the
loss listeners); wave 0 is parallelizable with everything.

### Wave 0 — Docs hygiene _(no owning decision; parallelizable)_

JSDoc in English, missing `@public`, pipeline-stability documentation + DEV unstable-identity
warning. Covers D3, D4, F5, C20.

**Wave gate**: no French JSDoc remains in facade or core public surfaces; absence test asserts the
DEV warning exists; every public hook carries `@public`.

### Wave 1 — Core rebuild _(owns ADR 0003)_

`PipelineRuntime.rebuild()`, Engine owns both loss listeners, CPU copy retention, Reseed on
restoration, `Engine.isContextLost`. Covers F1, F2, C1–C6, I1–I4.

**Wave gate**: mock-seam contract tests prove a loss/restore cycle preserves identity, keeps the
Engine published, re-uploads last-wins, restores pre-loss scheduling state, and reseeds; the facade
choreography (`handleContextRestored`/`mountEngine`) is deleted (absence test); real-GLSL run of
the compile path over the production shaders (E3) passes after a simulated rebuild.

### Wave 2 — Facade split _(owns ADR 0005)_

Store claim/release, thin-adapter canvas, `onContextLost`/`onContextRestored` props, deferred-mount
F4 fix. Covers C7–C11, I5–I7, C8.

**Wave gate**: `EngineStore` invariant tests pass without React; the single-canvas failure keeps
its timing and message; a mock-seam test proves deferred mount on a lost context; cleanup-fault
terminals are onError-or-DEV-log only (C13).

### Wave 3 — DX & error surface _(owns ADR 0004)_

Equality in `Uniforms.set`, `useSyncUniforms`, DEV fault log, removal of sync-throw / RAF-throw /
`toGlazeFault` channels. Covers C12–C19, I8–I10.

**Wave gate**: one-fault-one-observation-point proven at the mock seam (fault with and without
`onError`); absence tests pin the removed channels; `useSyncUniforms` skips redundant sets (no
notify on equal value, reference kept).

## 8. Matrice d'évidence

Evidence levels per the honesty rule: **E1** Contract test (mock seam), **E2** Static check /
absence test, **E3** Real GLSL compilation, **E4** Browser evidence. Claims about pixels, drivers,
real events, real timing, or physical gestures require E3 or E4 — E1/E2 never prove them.

| Item                                                                                         | Wave | Evidence                    | Rationale                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ---- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1 stable identity across loss/restore                                                       | 1    | E1                          | Control flow at the mock seam; identity comparison is accounting.                                                                                          |
| C2 published throughout the episode                                                          | 1    | E1                          | Store state observable at the mock seam.                                                                                                                   |
| C3 automatic re-upload, last wins                                                            | 1    | E1                          | Mock seam proves the retained copy is re-uploaded with the latest data.                                                                                    |
| C4 Reseed on restoration                                                                     | 1    | E1 + E3                     | Init-pass re-run is control flow (E1); actual re-execution of real shader programs needs E3.                                                               |
| C5 honest time gap (`uFrameDelta` spans loss)                                                | 1    | E1 (timing accounting) + E4 | Delta math is accounting at the mock seam; real RAF/hidden-tab timing is driver/browser behavior → bounded claim E4.                                       |
| C6 pre-loss scheduling state restored                                                        | 1    | E1                          | Scheduler state transitions at the mock seam.                                                                                                              |
| C7 loss observability (props, getter)                                                        | 2    | E1                          | Prop wiring and getter are control flow.                                                                                                                   |
| C8 deferred mount on lost context (F4)                                                       | 2    | E1                          | Sequencing of mount vs `webglcontextrestored` at the mock seam.                                                                                            |
| C9–C10 store claim / provider root                                                           | 2    | E1                          | `EngineStore` tested directly without React.                                                                                                               |
| C11 disposal at unmount only                                                                 | 2    | E1                          | Lifecycle accounting at the mock seam.                                                                                                                     |
| C12 one fault, one observation point                                                         | 3    | E1                          | Fault routing with/without `onError` at the mock seam.                                                                                                     |
| C13 cleanup faults never throw                                                               | 3    | E1                          | Simulated disposal failure at the mock seam.                                                                                                               |
| C14 DEV fault log                                                                            | 3    | E1                          | Console call asserted in DEV mode.                                                                                                                         |
| C15 subscriber errors outside contract                                                       | 3    | E1 (boundary) + E2          | Documented boundary; absence test for removed plumbing.                                                                                                    |
| C16 `useSyncUniforms`                                                                        | 3    | E1                          | Hook behavior via React testing at the mock seam.                                                                                                          |
| C17 equality in `Uniforms.set`                                                               | 3    | E1                          | Pure value comparison; no GL involved.                                                                                                                     |
| C20-hygiene English JSDoc / `@public`                                                        | 0    | E2                          | Lint/absence checks.                                                                                                                                       |
| C20-pipeline DEV warning (F5)                                                                | 0    | E1                          | Warning emission asserted on unstable identity.                                                                                                            |
| I1 rebuild recompiles programs in place                                                      | 1    | E1 + E3                     | Compile-path re-execution is control flow; real compilation is E3 on production shader sources.                                                            |
| I2 Engine owns both listeners; facade collapses                                              | 1    | E1 + E2                     | Listener ownership at the mock seam; deletion of facade choreography pinned by absence test.                                                               |
| I3 `'context-loss'` fault + explicit recovery                                                | 1    | E1                          | Fault entry and retry semantics at the mock seam.                                                                                                          |
| I9 trimmed error surface                                                                     | 3    | E2                          | Absence tests for removed channels and `toGlazeFault`.                                                                                                     |
| GPU state actually valid after real driver restoration (extensions, resource limits, pixels) | 1–2  | **E4 only**                 | Driver behavior: never provable by E1/E2. Recorded as the map's standing **Bounded claim** until the automated browser harness runs the restore checklist. |

Bounded claims: E4 items above are recorded with their reason in the **Validation report** when the
implementation effort runs; they are not debt of this spec.
