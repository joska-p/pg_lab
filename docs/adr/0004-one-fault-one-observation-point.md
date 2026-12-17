# One fault, one observation point

The error chain through the glaze canvas (construction → setup → resize → frame → context-loss →
cleanup) already contained a coherent architecture: one normalized failure type (`GlazeFault`,
tagged with a lifecycle **fault phase**), one containment mechanism (a frame fault stops frame
production without advancing the frame counter), and aggregation of listener and cleanup failures
into `GlazeFault.errors`. The chain was however unamed, and several transport channels leaked as
consumer-facing surfaces: a fault could surface via a synchronous throw, via the RAF callback, via
an error-boundary rethrow at render, or via `onError` — depending on where it originated.

The decision is to **name and document the existing architecture, not redesign the transport**.
The consumer contract is: **every fault is observable exactly once** — through the consumer's
`onError` prop when provided, otherwise through park-and-rethrow (the fault is parked and rethrown
during the next render, so the nearest error boundary catches it; it is cleared on a successful
publish or explicit recovery, and never outlives a resumption). The internal channels
(throw-from-RAF, aggregated listener errors, silent guards) are implementation detail, documented
for maintainers and never consumer-visible.

Context loss composes as an **event, not a fault**: loss and restoration surface as
`onContextLost`/`onContextRestored` props on `GlazeCanvas`. The dead `'context-loss'` fault phase
is resurrected with a precise meaning: it tags **restoration failure** — the internal GPU rebuild
failing — which is an ordinary fault/recovery episode, reported through the normal channel and
retried only on explicit recovery (`start()`/`invalidate()`), with no automatic retry.

Fixes to the current machinery, part of this decision:

- **Unmount cleanup failures** (a `Cleanup fault`) terminate in `onError` when provided, else a
  DEV log — and never a throw: a throw from an effect cleanup has no observable recipient (a
  synchronous throw out of `useEffect` is not caught by an error boundary — verified, not
  assumed).
- **DEV diagnostics**: a DEV-gated `console.error` of the `GlazeFault` chain (phase + `errors`)
  runs in the facade alongside the official channel.
- **Trimmed surface**: the sync-throw channels as consumer channels, the throw-out-of-RAF channel,
  and the `toGlazeFault` helper leave the consumer surface (dead once the facade always supplies a
  handler).
- **Scope**: non-canvas subscriber errors (input, uniforms, pointer, view, clock) stay outside the
  fault contract — they are consumer subscription bugs; only frame listeners owned by the canvas
  join a fault episode.

## Considered Options

- Redesign the transport around a typed result channel (typed outcomes per operation): rejected —
  the existing normalized fault + phases already covers the domain; a redesign adds surface without
  removing a failure mode.
- Treat a lost context as a fault: rejected — a loss is a routine browser lifecycle event, not a
  failure; routing it through the fault channel would make every loss observable only via
  `onError` and would conflate restoration failure with the loss itself.
- Automatic retry of restoration failure: rejected — recovery is explicit
  (`start()`/`invalidate()`), so a consumer decides; automatic retry risks fault loops.

## Consequences

- Every audit finding about error visibility reduces to one guarantee to test: one fault → exactly
  one observation point.
- Unmount cleanup can no longer crash React with an uncatchable throw.
- DEV fault logging is accepted as intentional duplication of the official channel.
- `useEngine()` returning `null` keeps its single meaning ("no Engine mounted"); fault state never
  leaks into availability.
