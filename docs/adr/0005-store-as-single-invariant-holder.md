# The EngineStore is the single invariant holder; the Provider is the composition root

The single-canvas invariant — a `GlazeProvider` supports at most one `GlazeCanvas` — lived in a
module-level `WeakMap<EngineStore, symbol>` inside `GlazeCanvas.tsx`, checked imperatively in the
mount effect next to a ~170-line mount choreography. The invariant was guarded far from the state
it protects, invisible to anyone reading `EngineStore`, and unenforceable for non-React writers of
the store.

The decision: the **store holds the invariant**. `EngineStore` gains an explicit
`claim()`/`release()` slot replacing the module `WeakMap`; the single-canvas rule ("one canvas
owner per store") is enforced where the engine slot lives, with the same error timing (mount
effect) and a precise message. `publish` keeps its identity-checked single-slot behavior: a stale
cleanup can never remove a newer Engine.

With the invariant in the store, responsibility settles as:

- **`GlazeProvider` is the composition root.** It creates lazy-default controllers, resolves the
  tri-state overrides (`undefined` → default, instance → override, `null` → disabled), and hosts a
  stable-identity `EngineStore` for the tree. It never writes to the store. Its existence is
  justified by mount-order independence: `useEngine()` must return `null` for siblings before the
  canvas mounts, which a canvas-provided context cannot provide.
- **`EngineStore` is a neutral rendezvous, not provider-owned state.** The canvas is the sole
  writer; hooks are readers. It owns the single-canvas claim and the identity-checked publication.
- **`GlazeCanvas` shrinks to a thin adapter.** Guarantees: claim on mount, construct → start →
  publish, own the `ResizeObserver` (layout policy is a React concern; the Engine owns only the GL
  context), unpublish → dispose on unmount. With ADR 0003 the facade also stops orchestrating
  context restoration.

## Considered Options

- Keep the module-level `WeakMap` in `GlazeCanvas`: rejected — the invariant is guarded far from
  the state it protects and cannot be enforced for non-React writers.
- Move the invariant into the Provider (provider tracks whether a canvas is mounted): rejected —
  the Provider never writes the store, and the invariant belongs to the store's slot, not to
  provider state.
- Let multiple canvases publish to one store (last writer wins): rejected — controllers are shared
  per provider; a second canvas would silently steal them.

## Consequences

- The single-canvas invariant is testable directly against `EngineStore` at the mock seam, not
  only through React mount behavior.
- `GlazeCanvas`'s mount effect reduces to claim → construct → publish; the choreography (and with
  ADR 0003 the restoration handling) leaves the facade.
- `EngineStore` becomes the one place where engine availability and the ownership invariant live;
  `useEngine()` semantics ("no Engine mounted") derive from it.
