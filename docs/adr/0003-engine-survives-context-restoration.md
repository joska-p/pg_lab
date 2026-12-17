# The Engine survives context restoration

The glaze React facade previously rebuilt its world on `webglcontextrestored`: the old `Engine` was
unpublished and disposed, a new `Engine` was constructed on the same canvas, and a new identity was
published into the store. Every consumer effect keyed on engine identity tore down and re-ran
although only GPU state was lost, the re-upload of consumer data after restoration was an
undocumented implicit contract (a consumer effect keyed on engine identity — audit finding F1), and
the facade carried the ~170-line `mountEngine`/`runActiveCleanup` choreography plus a
`webglcontextrestored` listener to orchestrate the swap.

Instead, the `Engine` survives restoration. One identity lives from mount to unmount. The Engine
owns both loss listeners:

- `webglcontextlost`: `preventDefault`, stop the scheduler, end the active pointer stroke, notify.
  The Engine **stays published** in the `EngineStore`; loss is an honest time gap (the hidden-tab
  behavior of #19: `uFrameDelta` spans the whole loss, `MAX_TICKS_PER_FRAME` caps tick bursts, and
  shaders own clamping).
- `webglcontextrestored`: the Engine calls `PipelineRuntime.rebuild()` — the constructor's compile
  path re-executed **in place** on the same runtime instance. Programs recompile with real GLSL, the
  VAO, textures, and framebuffers are recreated for every resource, canvas-matched resources
  resolve against the current drawing buffer, retained CPU copies of `uploadResource` data are
  re-uploaded (last upload wins; uploads during a loss update the retained copy), and init passes
  re-run (**Reseed**: a restoration is worth a Reseed — feedback content lives only on the GPU and
  is not preserved). The Engine then resumes exactly its pre-loss scheduling state — continuous
  presentation if the Clock was running, render-on-demand if paused — never an unconditional
  `start()`.

The facade collapses to a pure observer: it wires the `onContextLost`/`onContextRestored` props and
the `'context-loss'` fault channel (restoration failure is the only `context-loss` phase fault; it
retries on explicit recovery via `start()`/`invalidate()`), and its mount choreography disappears.
On a `pipeline` change while the context is lost, the facade defers creating the new Engine and
mounts it directly on restoration (audit F4 dies by construction).

Observability is the `Engine.isContextLost` plain getter only — no reactive loss status in the
store or hooks; consumers observe the loss span through the canvas props. Loss is an **event**, not
a fault: `useEngine()` keeps returning the same identity, and a lost context is not a `GlazeFault`.

The trade-off is a runtime-held CPU copy of every `uploadResource` payload (negligible at
playground scale) in exchange for a complete core: an Engine owns its runtime's whole lifecycle,
loss and restoration included, and the implicit re-upload contract on consumers is removed.

## Considered Options

- Replace the Engine on restoration (previous behavior): rejected — identity churn makes every
  consumer effect re-run, freezes the undocumented re-upload contract in place, and forces the
  facade into lifecycle-orchestration complexity.
- Dispose the Engine at loss time and remount on restore: rejected — same identity churn; zombie
  state between loss and restore was real but minor compared with the contract cost.
- Preserve feedback (ping-pong) resource content across restoration: rejected — the state lives
  only on the GPU and cannot be re-uploaded from a CPU copy without doubling framebuffer memory;
  Reseed is the honest contract.

## Consequences

- Engine identity is stable from mount to unmount; restoration never recreates the Engine
  (glossary: **Engine recreation** is triggered only by a pipeline change or full remount).
- `PipelineRuntime` gains a `rebuild()` capability; `uploadResource` retains a CPU copy.
- Consumers never re-upload after restoration; the F1 contract is gone.
- `Fps` measurement windows, `CameraControls` bindings, and all consumer effects survive a
  loss/restore cycle untouched.
- Actual driver behavior across restoration (extension availability, resource limits) is a
  browser-evidence claim, never a contract-test claim.
