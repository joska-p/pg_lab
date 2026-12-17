Production WebGL libraries generally keep the high-level renderer or wrapper instance alive across context loss while invalidating and lazily or explicitly re-uploading underlying GPU objects, route synchronous render/setup errors through standard JavaScript exceptions and React error boundaries while treating async/frame errors differently, and isolate imperative rendering loops inside a reconciler or renderer instance exposed via React hooks and context.

---

### 1. WebGL Context Loss and Restoration

#### Three.js (`WebGLRenderer`)

- **Object identity & lifecycle:** Three.js does not require recreating the `WebGLRenderer` instance when a context is lost and restored; the renderer object identity stays intact while internal GL state and cached GPU resources are reset on restore. For explicit teardown, `WebGLRenderer.prototype.dispose()` releases internal resources, and on `Canvas` unmount in React Three Fiber, disposal is triggered automatically to aid garbage collection.
- **Detection & simulation:** Browsers emit native `webglcontextlost` and `webglcontextrestored` events on the `<canvas>` (`gl.domElement`). Calling `event.preventDefault()` inside a `webglcontextlost` listener signals the browser that the application intends to handle restoration rather than abandoning the context. Three.js also exposes `WebGLRenderer.prototype.forceContextLoss()` and `WebGLRenderer.prototype.forceContextRestore()` (relying on the `WEBGL_lose_context` extension) for testing and simulation.
- **Dynamic GPU resources:** CPU-backed data and textures/geometries that retain their source data in memory can be re-uploaded when redrawn after restoration, whereas raw GPU-only state or unretained buffers must be re-created or re-initialized by application code.
- **Surfacing to application code & UI:** Three.js listens to `webglcontextlost` on its canvas (`gl.domElement`) and surfaces `webglcontextlost` / `webglcontextrestored` DOM events. There is no built-in UI banner or state flag; applications track a `isContextLost` boolean in their own state to render a fallback overlay while context is unavailable.

#### React Three Fiber (`@react-three/fiber`)

- **Object identity & lifecycle:** `<Canvas>` creates and owns the `THREE.WebGLRenderer` (by default via `createRoot` with `antialias: true` and `alpha: true`) and disposes it when the `<Canvas>` unmounts. Keeping `<Canvas>` mounted across route changes rather than unmounting/remounting per route avoids unnecessary context churn and browser context limits.
- **Detection & surfacing:** Application code accesses `gl` (`gl.domElement`) via the `useThree` hook and attaches `webglcontextlost` (calling `event.preventDefault()`) and `webglcontextrestored` listeners in a `useEffect` hook, storing any UI-visible "context lost" status in React state.

#### PixiJS

- **Object identity & lifecycle:** PixiJS manages context state through its context system (`ContextSystem` in PixiJS v7 / GL context management in PixiJS), keeping the renderer instance alive across context loss/restore cycles rather than forcing a full application reload (though some apps still fall back to `window.location.reload()` when re-initialization is complex).
- **Detection & surfacing:** PixiJS attaches a `webglcontextlost` listener to the canvas (`view`) and exposes context state and handlers such as `isLost`, `handleContextLost`, `handleContextRestored`, and `contextChange` on `ContextSystem`.

#### regl (brief comparison)

- At the WebGL extension level, `WEBGL_lose_context` provides `loseContext()` and `restoreContext()`. In `regl`, allocating new GPU resources inside per-frame callbacks (such as calling `regl.texture(...)` dynamically inside a `uniforms` function during `regl.frame(...)`) without `destroy()` cleanup can exhaust GPU memory and trigger context loss.

---

### 2. Error Handling Architecture

- **Setup vs. per-frame execution:** Configuration and synchronous initialization errors throw standard JavaScript exceptions during setup, whereas WebGL driver errors are queried via `gl.getError()` rather than thrown automatically by the WebGL API. Per-frame callbacks (`useFrame` in React Three Fiber, `regl.frame` in regl, or ticker/render loops in Three.js and PixiJS) run outside React's synchronous component render pass.
- **Synchronous throw vs. callback vs. event:**
- **Synchronous throws** occur in synchronous component render/hook execution or setup code.
- **Events** are used for browser/context lifecycle signals (`webglcontextlost`, `webglcontextrestored`) and resource/system events.
- **Callbacks / promises** govern asynchronous asset loading and per-frame tick execution; rejections or errors in async loaders/callbacks do not automatically behave like synchronous React render throws unless re-thrown into React's render/Suspense/ErrorBoundary pipeline.

- **React Three Fiber & React Error Boundaries:** React error boundaries only catch errors thrown during React's render phase, lifecycle methods, and constructors—not inside `try/catch` around JSX or asynchronous/outside-render callbacks. Errors thrown during component rendering (or re-thrown from hooks/loaders during render) bubble to the nearest error boundary (`ErrorBoundary` / `use-error-boundary`), whereas errors occurring inside asynchronous asset fetches (such as `useGLTF`) or outside the React render stack may bypass or require explicit handling/portaling depending on how the loader or boundary component is wired.
- **Contained vs. fatal errors:** Losing a WebGL context with `event.preventDefault()` on `webglcontextlost` is treated as a recoverable/contained condition when resources can be restored, whereas unrecoverable context loss, uncaught render exceptions outside a boundary, or exhausted GPU memory/context limits act as fatal to the active scene or application.
- **Resource cleanup errors:** Teardown methods (`WebGLRenderer.dispose()`, `regl` resource `.destroy()`, and unmount cleanup effects) are typically invoked during component unmount or disposal; defensive guards (checking refs/existence before mutating or disposing) prevent null/stale reference errors during teardown.

---

### 3. React Wrapper Architecture

- **Provider/root vs. `<Canvas>` ownership:** In React Three Fiber, `<Canvas>` acts as the entry point that sets up a reconciler root (`createRoot`), creates the scene internals (`Scene`, camera—perspective or orthographic by `orthographic` prop—`Raycaster`, optional shadow map), and initializes or receives the renderer (`THREE.WebGLRenderer`). Constructor options are read once when building the renderer, while scene content is reconciled declaratively into the `Scene`.
- **Imperative engine lifecycle:** The imperative Three.js objects (`WebGLRenderer`, `Scene`, cameras, animation loop) live inside the R3F store/root rather than being recreated on every React re-render, and are disposed when `<Canvas>` unmounts.
- **Exposing the engine to React components:** Components inside `<Canvas>` access renderer state, camera, size/DPR helpers (`setSize`, `setDpr`), and `gl` via `useThree`, and register per-frame logic via `useFrame`.
- **Multiple canvases:** React Three Fiber supports multiple `<Canvas>` instances, including sharing a renderer across canvases (such as borrowing from a `primary` canvas unless `share={false}` or a custom renderer instance/factory is provided) and ordering their execution in the frame loop via `{ before, after, order, fps }`. However, because browsers limit concurrent WebGL contexts (commonly around 8 to 16 contexts depending on browser/hardware), production apps often prefer a single persistent `<Canvas>` and swap scene contents rather than mounting many canvases.

---

### Cross-Library Conventions

| Convention                                                     | How It Appears Across Libraries                                                                                                                                                                               |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Preserve renderer identity, rebuild GPU state**              | Renderers (`WebGLRenderer`, `ContextSystem`) stay mounted across `webglcontextlost` / `webglcontextrestored` when `preventDefault()` is used, rather than tearing down the whole app on every transient loss. |
| **Explicit disposal & bounded per-frame allocation**           | GPU resources require explicit release (`dispose()`, `destroy()`, or unmount cleanup) and must not be allocated every frame inside render/uniform loops.                                                      |
| **Canvas-level context events + app-level UI state**           | Libraries rely on `webglcontextlost` and `webglcontextrestored` on the `<canvas>`, leaving any visible "context lost" overlay or message to application state.                                                |
| **Separation of render tree and frame loop**                   | Declarative scene nodes live in a reconciler/scene graph while per-frame updates run in dedicated frame hooks/callbacks outside React's render pass.                                                          |
| **Single persistent canvas preferred over multi-canvas churn** | Because browsers enforce active WebGL context limits, keeping a stable `<Canvas>` and swapping scene graphs is favored over mounting/unmounting canvases across views.                                        |
