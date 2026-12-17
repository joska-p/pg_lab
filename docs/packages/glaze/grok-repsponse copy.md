**WebGL context loss/restoration, error handling, and React wrapper architecture across production libraries.**

Libraries covered in depth: **three.js**, **React Three Fiber (R3F)**, **PixiJS**, and **regl**. Brief notes on **OGL** and **twgl**.

### 1. WebGL context loss and restoration

#### three.js (`WebGLRenderer`)

- **Detection**: Listens for native `webglcontextlost` / `webglcontextrestored` (and `webglcontextcreationerror`) on the canvas in the constructor.
- **Behavior on loss**: `onContextLost` calls `event.preventDefault()`, logs `"WebGLRenderer: Context Lost."`, and sets internal `_isContextLost = true`. The **same `WebGLRenderer` instance** is kept; it does not recreate the renderer object.
- **Restoration**: `onContextRestore` re-initializes internal WebGL state/objects (capabilities, extensions, properties, state, etc.) via the same renderer identity. Programs, textures, buffers, etc. are recreated lazily on next use from retained CPU-side data where possible. Some internal scratch resources (e.g. certain framebuffers) have historically needed extra care after restore.
- **APIs**: `renderer.forceContextLoss()` / `renderer.forceContextRestore()` (via `WEBGL_lose_context` extension) for simulation. `renderer.dispose()` frees GPU resources; apps commonly follow with `forceContextLoss()` when permanently discarding a renderer (to release the context slot). On unmount R3F does this automatically.
- **Dynamic resources**: Textures/buffers uploaded at runtime are re-uploaded from retained JS-side data on next bind/use after restore. Generated/runtime-only content (lightmaps, etc.) must be rebuilt by the app.
- **Surfaced to app**: Console log + internal flag. No first-class public “context lost” state or event on the renderer itself for UI; apps listen to the canvas events or check `gl.isContextLost()`. No built-in UI overlay.

#### React Three Fiber

- Builds on three.js. On Canvas unmount it calls `forceContextLoss()` (intentional, to free context slots and help GC).
- Context loss is largely **silent** to the React tree by default. Community patterns (and resilience demos) listen to the canvas events, set a `lost` flag, set `frameloop="never"` while lost, and overlay UI. Restore works on the still-mounted canvas; do **not** unmount/remount the `<Canvas>` on loss.
- Listeners must be carefully detached (R3F’s own unmount `forceContextLoss` also fires the event).

#### PixiJS (`ContextSystem` / `GlContextSystem`)

- Listens for `webglcontextlost` / `webglcontextrestored` on the view/canvas.
- `handleContextLost`: `event.preventDefault()`, then (often via timeout) attempts restore via the extension if still lost.
- `handleContextRestored` / `contextChange(gl)`: updates `this.gl` / `renderer.gl`, increments `CONTEXT_UID`, and emits `renderer.runners.contextChange` so systems (GraphicsPipe, text pipes, shaders, etc.) can clear caches and regenerate GPU resources.
- Same renderer/Application object identity is kept; resources are rebuilt in place. `isLost` getter reports state. `forceContextLoss()` exists.
- Dynamic textures (including compressed, text, Graphics) are regenerated on `contextChange`. Historically incomplete for some resource types (text, Graphics, ASTC, ParticleContainer, uniform caches); recent versions have fixed many of these by registering more pipes to `contextChange` and clearing caches.
- Surfaces `isLost` and the runner event; apps can react but there is no built-in UI “context lost” state.

#### regl

- Best-effort automatic handling: buffers/textures are reinitialized on restore with their contents when possible.
- Explicit events: `regl.on('lost', cb)` and `regl.on('restore', cb)`.
- Same regl instance is kept; resources are rebuilt. User still responsible for full recovery of application-level state.
- `regl.destroy()` releases everything.

#### OGL / twgl

- **OGL**: Explicit TODO in `Renderer.js` (“Handle context loss”). No built-in handling; app must implement the standard canvas listeners + rebuild.
- **twgl**: Thin helpers only. No built-in context-loss machinery; app owns the full WebGL lifecycle.

**Common pattern**: Keep the same high-level object (renderer/Application/regl instance). Call `preventDefault()` on `webglcontextlost`. Rebuild/re-upload all GPU resources (programs, textures, buffers, VAOs, FBOs) on `webglcontextrestored` / internal equivalent from retained CPU-side sources. Dynamic runtime uploads must be re-issued.

### 2. Error handling architecture

#### three.js

- Setup/compile: Synchronous throws or console errors (shader compile/link via `debug.checkShaderErrors` and optional `debug.onShaderError` callback). Context creation errors go through the creation-error event.
- Per-frame: Mostly silent or console; many GL errors become no-ops or logged. No general per-frame error channel.
- Resource cleanup: `dispose()` is best-effort; calling it on already-disposed or post-loss objects is generally safe but not guaranteed to be noiseless.
- Contained vs fatal: Context loss is treated as recoverable (internal restore path). Shader/program failures are more “contained” (material may simply not render). Hard GL context failures are effectively fatal for that renderer until restore.

#### React Three Fiber

- Wraps the React tree inside the Canvas with an internal `ErrorBoundary` that captures errors and can re-throw them outward so a parent React error boundary can catch them.
- Docs explicitly recommend wrapping `<Canvas>` in an error boundary (e.g. via `use-error-boundary`) for WebGL context crashes / unsupported GL.
- `fallback` prop on `<Canvas>` for the “no WebGL” case.
- Setup errors (renderer creation) and render-loop errors can surface to the boundary. Context-loss itself is not automatically turned into a React error.
- Cleanup errors during unmount are largely swallowed or logged; the focus is on calling `dispose` + `forceContextLoss` cleanly.
- Contained vs fatal: React error boundaries give a natural “contained” recovery path for the React tree; pure GL context loss remains lower-level.

#### PixiJS

- Systems use the runner/`contextChange` path for recovery rather than throwing.
- Shader/program and resource errors tend to log or leave objects in a degraded state. Context loss is handled internally rather than thrown as a fatal error.
- No React-specific boundary integration (Pixi is not React-centric).

#### regl

- Initialization can take an `onDone(err, regl)` callback; otherwise creation errors throw.
- Runtime validation is heavy in debug builds and stripped in production.
- Context loss is event-based (`lost`/`restore`), not thrown.

**Patterns**:

- Setup failures: throw or callback (`onDone`, creation-error event).
- Per-frame / runtime: prefer events, flags, or silent degradation over throws.
- React wrappers: route into React error boundaries.
- Cleanup: best-effort `dispose`; avoid making cleanup errors fatal.

### 3. React wrapper architecture (primarily R3F)

- **`<Canvas>`** owns the imperative lifecycle: creates the root (`createRoot`), configures the `THREE.WebGLRenderer` (or custom via `gl` prop/factory), default scene/camera/raycaster, event manager, resize handling, and the render loop (`frameloop`).
- **Provider / store**: Internal Zustand-like store + React context. `FiberProvider` (via `its-fine`) bridges outer React contexts into the R3F tree. The store holds `gl`, `scene`, `camera`, `size`, `viewport`, clock, etc.
- **Exposure to components**: `useThree()` (reactive access to the whole state), `useFrame()`, `useLoader()`, etc. Hooks only work inside the Canvas tree.
- **Ownership**:
    - Renderer created by R3F (default or via factory) is owned and disposed by R3F on unmount.
    - Renderer instance passed in is owned by the caller.
- **Multiple canvases**: Fully supported—each `<Canvas>` is an independent root with its own store, renderer, and scene. Sharing is possible but uncommon; the usual advice is one long-lived Canvas and swap contents (or use portals/`<View>` patterns) rather than mounting/unmounting many Canvases (context-slot pressure).
- **Error routing**: Internal boundary + recommended outer boundary; `fallback` for missing WebGL.
- No separate top-level “Provider” component that users must place; `<Canvas>` itself is the entry point that sets up the provider/store.

(Other React wrappers, e.g. for Pixi, follow analogous patterns: a canvas/root component owns the imperative engine, exposes it via context/hooks, and supports multiple independent roots.)

### Consistent conventions across libraries

1. **Same object identity + rebuild in place**: Keep the high-level renderer/engine instance; never replace it on context restore. Rebuild GPU resources (and re-upload dynamic ones) from retained CPU-side data on the restore path (`webglcontextrestored`, `contextChange`, `restore` event, or internal `onContextRestore`).

2. **Always `preventDefault()` on `webglcontextlost`**: Required for the browser to allow restoration. Libraries do this themselves when they own the listeners.

3. **Event- or flag-based signaling, not throws, for context loss**: Surface via canvas events, library events (`lost`/`restore`, `contextChange`), or an `isLost` flag. Apps are expected to pause rendering and optionally show UI; the library focuses on resource recovery.

4. **Lazy or system-driven resource recreation**: Programs, textures, buffers, etc. are recreated on next use or via a central “context changed” broadcast to registered systems/pipes. Dynamic/runtime uploads must be re-done by the application or by systems that retain the source data.

5. **React layer owns the imperative engine lifecycle and routes errors to boundaries**: The Canvas/root component creates/configures/disposes the engine, exposes it through context + hooks (`useThree` et al.), treats each canvas as an independent root, and funnels setup/render errors into React error boundaries while treating pure context loss as a lower-level recoverable event.

These conventions reflect the WebGL specification’s model (context is lost, resources become invalid, restoration requires explicit re-creation) while giving applications a stable object identity and predictable recovery hooks.
