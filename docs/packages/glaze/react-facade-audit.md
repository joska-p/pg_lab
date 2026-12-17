# Glaze React facade audit

> **Superseded by** [`react-facade-spec.md`](./react-facade-spec.md) for decisions and remediation:
> this audit stays as the analysis material (findings F1–F5, D1–D4) the spec was built from.

Audit of `packages/glaze/src/react/` along two axes — GL context-loss handling and developer
experience — conducted 2026-12-17 against the working tree. Input material for the wayfinder map;
findings are referenced as **F1–F5** (context loss) and **D1–D4** (DX) by the map's tickets.

Scope read: the whole facade (`GlazeCanvas`, `GlazeProvider`, `hooks`, `types`, `CameraControls`,
`Fps`), the core it adapts (`Engine`, `PipelineRuntime`, `EngineStore`, `Uniforms`, `errors`), the
facade tests, and real consumers (`art-canvas/guilloche`, `art-canvas/shader-drawing`,
`fracture/mandelbroot-pertubation`).

## What already works

- Fault phases (`GlazeFault.phase`), contained faults, and async-fault rethrow during render
  (catchable by an error boundary).
- Identity-checked `EngineStore.unpublish`: a stale cleanup can never remove a newer Engine.
- Refs for `onError`/`frameUniforms`: prop changes don't recreate the Engine.
- Lazy singletons in `DefaultControllers`; non-overlapping measurement windows in `Fps`.
- The facade is consistent with `docs/conventions/CONCISE.md`.

## Context loss — findings

Current flow: `webglcontextlost` → Engine calls `preventDefault`, stops the scheduler, notifies the
facade, which unpublishes the Engine (keeping it alive). On `webglcontextrestored` the facade
disposes the old Engine and mounts a **new** one on the same canvas/GL context object, publishing
a new identity into `EngineStore`.

### F1 — Engine identity churn and the implicit re-upload contract (structural cost)

The restored context gets a brand-new Engine instead of the old one rebuilding its GPU state.
Consequences, all verified in code:

- `fracture/mandelbroot-pertubation/Scene.tsx` keys its effect on `engine` identity **only** to
  re-upload `refOrbit` after restoration. Nothing in the API documents this contract.
- `Fps` measurement restarts from scratch on every restore (documented as #19, but it is a
  symptom).
- `CameraControls` must re-bind via the `useEngine` subscription; all consumer effects tear down and
  re-run although only GPU resources were lost.
- `Engine.resetPipeline()` / `PipelineRuntime.reset()` exist but only re-arm `init` passes —
  nothing rebuilds programs/VAO/textures. That missing capability is what forced the
  "disposable Engine" design, and with it the ~170-line `mountEngine`/`runActiveCleanup`
  choreography in `GlazeCanvas`.

### F2 — The old Engine is not disposed at loss time

`onContextLost` only unpublishes. Until restoration the dead Engine keeps its canvas input
listeners, window scroll/resize listeners in capture, the DPR `matchMedia` watcher, and controller
subscriptions — all gated no-ops, but zombie state that outlives its meaning if the context never
comes back. Disposing at loss is safe: GL calls on a lost context are silent no-ops per spec.

### F3 — The loss period is invisible to consumers

`GlazeCanvasProps` exposes neither `onContextLost` nor `onContextRestored`; the Engine's
`onContextLost` channel is wired internally to the unpublish only. And `useEngine() === null` is
ambiguous (not mounted yet? context lost?). No way to display "GPU context lost, restoring…".

### F4 — Edge case: `pipeline` change during a lost context

Constructing an Engine on a lost context throws cleanly (`createShader` returns `null`,
`PipelineRuntime.ts` compile path), but the early return skips registering the
`webglcontextrestored` listener: after an error-boundary retry without effect remount, the canvas
stays black permanently even after the browser restores.

### F5 — Footgun: inline `pipeline` identity

`pipeline` is an effect dependency; an inline object literal recreates the Engine on every render.
All current consumers use module-level constants, but nothing warns.

## Developer experience — findings

### D1 — Uniform sync boilerplate (largest real cost)

Every experiment repeats the same pattern (`art-canvas/guilloche/Experiment.tsx`): a
`useState(() => new Uniforms({...}))` plus a `useEffect` copying 6–8 values with a hand-maintained
dependency array — three occurrences per uniform. Two root causes: `Uniforms.set()` notifies even
when the value is unchanged, and no facade helper exists for the declarative pattern. Recommended:
a `useUniformValues(values)` hook that diffs (element-wise for tuples, which are fresh arrays every
render) and sets only changed keys — collapses ~20 lines per experiment to one call.

### D2 — Zero GPU-state observability in dev

Nothing logs anywhere. A frame fault surfaces only via `onError` or the error boundary; the
runtime's good messages (`phase`, pass id, GLSL log) have to be dug out of a React stack. A
DEV-gated `console.error` of the `GlazeFault` chain in the facade would report the diagnosis
directly.

### D3 — French JSDoc in mixed places

`AGENTS.md` says docs in English; `react/types.ts`, `CameraControlsProps`, and core `Uniforms` are
in French while `hooks.ts`/`GlazeCanvas.tsx` are in English.

### D4 — Trivia

- `/** @public */` on some hooks but not `useView`.
- The tri-state controller override (`undefined`/`null`/instance) is subtle but documented and
  consistent between provider and hooks — keep.

## Recommendations (priority order)

| #   | Recommendation                                                                                                                                                                                                                                                    | Effort  | Effect                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------- |
| 1   | Make the Engine survive restoration: `PipelineRuntime.rebuild()` recompiles programs, recreates VAO/textures, re-uploads retained `uploadResource` data (CPU-side copy); `Engine` listens to `webglcontextrestored` itself; the facade collapses to mount/dispose | Medium  | Kills F1, F2, F4; dramatically shrinks `GlazeCanvas`                |
| 2   | `useUniformValues()` + equality check in `Uniforms.set`                                                                                                                                                                                                           | Low     | Removes ~20 lines per experiment (D1)                               |
| 3   | `onContextLost`/`onContextRestored` props on `GlazeCanvas` (or a status in `EngineStore`); trivial once rec 1 lands                                                                                                                                               | Low     | F3: loss becomes observable; `useEngine()` null becomes unambiguous |
| 4   | DEV-gated `console.error` on every `GlazeFault` (phase + `errors` chain)                                                                                                                                                                                          | Low     | D2                                                                  |
| 5   | English JSDoc everywhere, missing `@public`, document "pipeline must be referentially stable"                                                                                                                                                                     | Trivial | D3/D4/F5                                                            |

Trade-off of recommendation 1: retain a CPU copy of uploaded resource data (negligible at playground
scale) and write the GPU rebuild properly in `PipelineRuntime` — the only real work. In exchange the
React facade stops being a lifecycle orchestrator, and the core becomes complete: an Engine owns its
runtime's whole lifecycle, loss and restoration included. The cheap alternative (dispose at loss,
document the re-upload contract, add a `useResource` hook) is viable but freezes `GlazeCanvas`
complexity and leaves F1's implicit contract in place.
