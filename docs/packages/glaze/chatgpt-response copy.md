# **WebGL library architecture: context recovery, errors, and React integration**

Research note · December 2026 · Production library APIs and documented behavior

The key architectural distinction is between **the lifetime of the JavaScript engine, the lifetime of the WebGL context, and the lifetime of GPU resources**. They are related, but they are not the same thing.

When a WebGL context is lost, the browser invalidates GPU-side objects. The JavaScript objects representing the application, renderer, scene, textures, and buffers may still exist, but their previous GPU allocations are no longer usable.

The libraries below take different approaches to recovering from this.

| Library           | Context recovery                                                  | React integration             |
| ----------------- | ----------------------------------------------------------------- | ----------------------------- |
| three.js          | Renderer and resource abstractions survive; GPU internals recover | No official React wrapper     |
| React Three Fiber | Delegates renderer recovery to Three.js                           | Canvas, per-root state, hooks |
| regl              | Reinitializes managed buffers and textures                        | No official React wrapper     |
| PixiJS            | Rebuilds GPU resources through renderer systems                   | No official React wrapper     |
| twgl              | Application-managed restoration                                   | No official React wrapper     |
| OGL               | Application-managed lifecycle, with renderer abstractions         | No official React wrapper     |

I'll focus on the four areas with the most architectural relevance: context loss, error boundaries, engine ownership, and multiple canvases.

## **1. WebGL context loss and restoration**

### **The browser's contract**

The native WebGL lifecycle is:

**Normal rendering**

JavaScript engine + valid GPU resources

`webglcontextlost`

GPU resources invalidated; rendering must pause

`webglcontextrestored`

Context restored, but old GPU objects remain invalid

**Rebuild GPU state**

Recreate buffers, textures, shaders, and framebuffers

The important browser API is `HTMLCanvasElement.addEventListener()` with the native events `webglcontextlost` and `webglcontextrestored`.

The lost handler normally calls `event.preventDefault()` to allow restoration, then pauses rendering. On restoration, the application must recreate GPU resources. The original context's JavaScript reference is not necessarily replaced, but its previous GPU resources are invalid.

Sources: [Khronos context-loss guidance](https://wikis.khronos.org/webgl/HandlingContextLost?utm_source=chatgpt.com), [WebGL specification](https://registry.khronos.org/webgl/specs/latest/1.0/?utm_source=chatgpt.com), [MDN restoration event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextrestored_event?utm_source=chatgpt.com).

### **three.js**

Automatic renderer recovery

`THREE.WebGLRenderer` handles context loss internally.

Its implementation registers handlers on the renderer's canvas. Internally, the renderer:

- Calls `preventDefault()` on the context-lost event.
- Marks the renderer as context-lost, avoiding further draw calls.
- Reinitializes its internal GL state on restoration.
- Retains the renderer object and its high-level scene, geometry, material, and texture abstractions.

The key distinction is that it does **not require the application to construct a new&#x20;**`WebGLRenderer` after a normal context restoration.

Relevant APIs:

- `new THREE.WebGLRenderer()`
- `renderer.domElement`
- `renderer.render(scene, camera)`
- `renderer.dispose()`
- `renderer.forceContextLoss()`
- `renderer.forceContextRestore()`

The last two methods are intended for context-loss simulation and testing, not routine lifecycle management.

Sources: [WebGLRenderer API](https://threejs.org/docs/pages/WebGLRenderer?utm_source=chatgpt.com), [renderer restoration implementation](https://syntax-scribe.github.io/sample-three.js/src/renderers/WebGLRenderer/?utm_source=chatgpt.com).

**Dynamic resources**

Three.js manages the GPU representations separately from the public objects.

A `THREE.Texture` retains its image or data source; the renderer can reconstruct its GPU texture from that source. Similarly, geometries and materials retain the data necessary for renderer-managed recreation.

However, if the application has written data directly to GPU memory without retaining a corresponding CPU-side source, it must handle that data itself.

There is no general public renderer-level `contextRestored` event that applications should rely on as the primary lifecycle API. The canvas's native DOM events remain available.

**Application-visible state**

The renderer doesn't provide a built-in React-style `isContextLost` UI state or a dedicated context recovery component. An application can listen to the canvas events and maintain its own state:

```
const canvas = renderer.domElement;

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  setContextLost(true);
});

canvas.addEventListener('webglcontextrestored', () => {
  setContextLost(false);
});
```

That state is application-owned.

### **regl**

Automatic resource reinitialization + events

regl has one of the clearest public contracts for this concern.

Its documentation explicitly states that it makes a best-effort attempt to recover from context loss, reinitializing buffers and textures with their contents when the context is restored.

The application can subscribe to:

```
regl.on('lost', () => {
  // Context lost
});

regl.on('restore', () => {
  // Context restored
});
```

The engine itself remains the same regl instance. It handles its own context-loss mechanics and tracks resources it manages.

Its frame API is also designed around this lifecycle:

```
const tick = regl.frame(({ time }) => {
  // Render
});

// Later
tick.cancel();
```

`regl.frame()` integrates with context-loss handling, rather than leaving every user to maintain a separate RAF lifecycle.

The application can explicitly destroy the engine with:

```
regl.destroy();
```

This is a full teardown, distinct from context restoration.

**Dynamic resources**

regl's resource management is particularly relevant to applications that generate textures or buffers at runtime. The API tracks managed resource objects and their contents, allowing them to be reconstructed after restoration.

The documentation's guarantee concerns managed buffers and textures. It should not be extended to arbitrary external GL state or GPU-only writes made through its unsafe escape hatch.

**Application-visible state**

regl surfaces two explicit events, `lost` and `restore`. These are enough to let the application pause work, display a warning, and resume when recovery has completed.

Source: [regl API — Context loss, frames, initialization, and cleanup](https://github.com/regl-project/regl/blob/main/API.md?utm_source=chatgpt.com).

### **PixiJS**

Renderer system rebuilds resources

PixiJS has a renderer-centric recovery model.

The v8 renderer architecture separates texture metadata from the actual GPU resource:

- `Texture` represents a view of the texture.
- `TextureSource` manages raw pixel data and GPU upload.
- Sources may be image-, canvas-, video-, or buffer-backed.

The WebGL renderer's `ContextSystem` detects context loss and restoration through native canvas events.

Relevant internals and APIs:

- `ContextSystem.handleContextLost()`
- `ContextSystem.handleContextRestored()`
- `ContextSystem.contextChange(gl)`
- `renderer.runners.contextChange.emit(gl)`
- `TextureSource`
- `ImageSource`
- `CanvasSource`
- `VideoSource`
- `BufferSource`

On restoration, PixiJS emits its internal `contextChange` runner, allowing renderer subsystems to rebuild their GPU-side state.

The renderer and high-level objects survive. GPU resources are reconstructed through the renderer's resource management architecture.

Sources: [PixiJS ContextSystem v7](https://pixijs.download/v7.4.2/docs/packages_core_src_context_ContextSystem.ts.html?utm_source=chatgpt.com), [PixiJS texture architecture](https://pixijs.download/v8.22.0/docs/rendering-1.html?utm_source=chatgpt.com), [v8 migration guide](https://pixijs.download/dev/docs/migrations.html?utm_source=chatgpt.com).

**Dynamic resources**

Pixi's source-based texture abstraction is a good model for dynamically updated imagery.

For example, a `CanvasSource` or `VideoSource` retains the source data needed for GPU upload. This is different from treating the GPU texture as the only copy of the data.

For GPU-only buffer modifications, PixiJS's documentation is explicit that data written through `renderer.buffer.write()` or `renderer.buffer.copy()` must be written again following restoration if it isn't backed by retained data. The renderer restores itself, but application-owned GPU-only contents are not magically recoverable.

Source: [PixiJS renderer recovery](https://pixijs.download/dev/docs/rendering.html?utm_source=chatgpt.com).

### **twgl and OGL**

These are useful contrasting cases.

**twgl** provides resource-creation utilities such as:

- `twgl.createBufferInfoFromArrays()`
- `twgl.createTexture()`
- `twgl.createProgramInfo()`
- `twgl.createFramebufferInfo()`

But it does not offer a renderer-wide resource manager with the same automatic recovery contract as regl.

The application owns the GL context and lifecycle. Its restoration strategy is typically to retain the source data and rerun resource creation.

Source: [twgl API documentation](https://twgljs.org/docs/module-twgl.html?utm_source=chatgpt.com).

**OGL** offers abstractions such as `Renderer`, `Program`, `Geometry`, `Texture`, `Mesh`, and `RenderTarget`, but its design is deliberately lightweight.

It does not offer the same high-level public recovery lifecycle contract as regl or PixiJS. Applications should retain their source data and be prepared to reinitialize their GPU-side state.

For these lighter libraries, object identity is an application decision rather than a guarantee that every resource will automatically be recovered.

Reference: [OGL documentation and source](https://github.com/oframe/ogl?utm_source=chatgpt.com).

### **Context recovery comparison**

| Concern                  | three.js                | regl                      | PixiJS                             |
| ------------------------ | ----------------------- | ------------------------- | ---------------------------------- |
| Engine identity          | Retained                | Retained                  | Retained                           |
| Renderer recovery        | Internal                | Internal                  | Internal                           |
| Resource recreation      | Renderer-managed        | Library-managed           | Renderer subsystems                |
| Dynamic source retention | Texture / geometry data | Managed resource contents | TextureSource resources            |
| Public loss signal       | Native canvas events    | `lost`                    | Native events / renderer internals |
| Public restore signal    | Native canvas events    | `restore`                 | Internal `contextChange`           |
| UI lost state            | Application-owned       | Application-owned         | Application-owned                  |

The practical takeaway: **renderer recovery and application recovery are different responsibilities.** A renderer can restore its own resources while the application still needs to restore GPU-only data, restart workers, re-upload procedural content, or update UI state.

## **2. Error handling architecture**

A useful distinction is between four classes of failure:

1. **Initialization failure** — unable to acquire a context, compile shaders, initialize renderer, or allocate initial resources.
2. **Resource failure** — texture loading, buffer allocation, shader compilation, or unsupported capabilities.
3. **Per-frame failure** — user render logic, scene traversal, update callbacks, or invalid state.
4. **Cleanup failure** — destruction or disposal throws, or leaves external resources behind.

The libraries don't all provide a unified error-management system across these categories.

### **three.js**

Three.js is an imperative library. It generally relies on exceptions, warnings, and application-level handling rather than a central error event system.

| Situation               | Typical reporting                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| Renderer initialization | Synchronous exception or GL-related failure                                                      |
| Shader compilation      | Renderer diagnostics; shader/program failure may be surfaced through rendering behavior and logs |
| Application update      | Synchronous exception in application code                                                        |
| `renderer.render()`     | Synchronous exception where the underlying operation throws                                      |
| Resource disposal       | Explicit `dispose()` calls; no global disposal error collector                                   |

A significant detail is that WebGL errors do not always become JavaScript exceptions. Some invalid GL operations merely set a GL error flag, so the absence of a thrown exception does not mean rendering succeeded.

The application owns the render loop:

```
function animate() {
  requestAnimationFrame(animate);

  update();
  renderer.render(scene, camera);
}
```

If `update()` or `render()` throws, that exception escapes the loop unless the application catches it.

Three.js has resource-specific disposal APIs, such as:

- `BufferGeometry.dispose()`
- `Material.dispose()`
- `Texture.dispose()`
- `WebGLRenderer.dispose()`

These are explicit lifecycle operations, not a transactional cleanup mechanism. There is no general notion of a recoverable scene exception versus a fatal renderer exception.

Reference: [WebGLRenderer API](https://threejs.org/docs/pages/WebGLRenderer?utm_source=chatgpt.com).

### **regl**

regl is more explicit about errors during initialization.

Its initialization options include:

```
regl({
  onDone: (err, regl) => {
    if (err) {
      // Initialization failed
      return;
    }

    // regl is ready
  },
});
```

The documented behavior is:

- `onDone(err, regl)` reports completion of initialization.
- Without `onDone`, context creation errors throw.
- Debug mode enables error messages and validation that may be stripped from production builds.

This distinction is important because regl's architecture compiles commands and validates resource definitions at creation time, rather than leaving all errors to an unstructured render loop.

For per-frame execution, however, regl does not provide a React-style error boundary or a universal error event that captures arbitrary application callback exceptions.

The application owns the execution of its commands and callbacks.

Source: [regl API — Initialization and error messages](https://github.com/regl-project/regl/blob/main/API.md?utm_source=chatgpt.com).

### **React Three Fiber**

React error boundary integration

React Three Fiber (R3F) adds a substantially different layer.

The renderer is integrated with React's rendering and error-handling model.

Its `<Canvas>` component creates a renderer and a reconciler root, and wraps the rendered scene in an internal `ErrorBoundary`.

The implementation also has a `setError` path. Renderer initialization failures are caught and routed into React state. When an error occurs, the canvas implementation throws that error outward, allowing an ancestor React error boundary to catch it.

The relevant implementation includes:

- `Canvas`
- `CanvasImpl`
- `createRoot()`
- `root.current.render()`
- Internal `ErrorBoundary`
- `setError`
- `fallback`

This provides an important feature: **an error originating inside the 3D rendering subtree can be represented as a React error and handled by a normal React error boundary.**

The documented application-level pattern is:

```
function App() {
  return (
    <ErrorBoundary fallback={<div>3D failed</div>}>
      <Canvas>
        <mesh />
      </Canvas>
    </ErrorBoundary>
  );
}
```

R3F also provides a `fallback` prop on Canvas for cases where WebGL isn't supported.

Sources: [R3F Canvas API](https://r3f.docs.pmnd.rs/api/canvas?utm_source=chatgpt.com), [Canvas implementation](https://github.com/pmndrs/react-three-fiber/blob/master/packages/fiber/src/web/Canvas.tsx?utm_source=chatgpt.com).

**Does this catch errors during every frame?**

This requires a qualification.

React error boundaries catch errors thrown during React rendering and lifecycle work, but they do not automatically catch arbitrary exceptions in external animation loops, timers, event handlers, or asynchronous callbacks.

R3F's own renderer and frame-loop integration is able to route its managed errors into its error handling infrastructure. That does not mean all application-owned imperative callbacks or background work are automatically covered.

For example:

```
function Animation() {
  useFrame(() => {
    // An error in this callback is within
    // R3F's managed frame execution.
  });

  return null;
}
```

This is architecturally different from:

```
useEffect(() => {
  const id = requestAnimationFrame(function loop() {
    // Errors here aren't automatically handled
    // by a React ErrorBoundary.
  });

  return () => cancelAnimationFrame(id);
}, []);
```

The second loop is owned by the application, not R3F.

R3F does not expose a documented general-purpose distinction between "contained" errors and fatal renderer errors. Its internal boundaries are error containment mechanisms, not a general exception classification framework.

Reference: [R3F Canvas error handling](https://r3f.docs.pmnd.rs/api/canvas?utm_source=chatgpt.com).

### **PixiJS**

PixiJS has a more layered architecture:

- `Application`
- `Renderer`
- Renderer systems
- Texture and asset abstractions
- Ticker

Errors during application setup are generally reported through failed initialization or rejected asynchronous work.

In v8, application initialization is asynchronous:

```
const app = new Application();

await app.init({
  width: 800,
  height: 600,
});
```

The caller is responsible for handling a failed `init()`.

The renderer has internal recovery and system lifecycle mechanisms, but PixiJS doesn't provide a general React-style error boundary or universal per-frame exception containment for arbitrary application callbacks.

The `Ticker` is a managed frame loop, but it doesn't replace application-level error handling.

**Cleanup**

PixiJS exposes explicit teardown through:

```
app.destroy();
```

Resource cleanup is also explicit:

```
texture.destroy();
Assets.unload('texture.png');
```

This allows ownership to be controlled at the application, display-object, and asset levels.

However, `destroy()` is not a general-purpose error recovery transaction. If application-owned cleanup fails, the application must decide whether to log, retry, or abandon the resource.

Sources: [PixiJS Application](https://pixijs.download/dev/docs/app.Application.html?utm_source=chatgpt.com), [Texture API](https://pixijs.download/v8.22.0/docs/rendering-1.html?utm_source=chatgpt.com).

### **Error handling comparison**

| Concern                             | three.js                | regl                    | R3F                                                | PixiJS                          |
| ----------------------------------- | ----------------------- | ----------------------- | -------------------------------------------------- | ------------------------------- |
| Setup errors                        | Throw / diagnostics     | Throw or `onDone`       | Caught and routed to boundary                      | Promise rejection / diagnostics |
| Frame errors                        | App-owned loop          | App-owned callbacks     | Managed frame integration + boundaries             | Ticker / app responsibility     |
| React boundary support              | None built in           | None built in           | Yes                                                | None built in                   |
| Resource errors                     | Diagnostics / GL errors | Validation / exceptions | Renderer errors routed through React               | Setup / resource API failures   |
| Fatal vs recoverable classification | App-owned               | App-owned               | Boundary containment, not universal classification | App-owned                       |
| Cleanup model                       | Explicit `dispose()`    | `destroy()`             | Root lifecycle + underlying engine                 | Explicit `destroy()`            |

The common theme is that **errors are reported by the layer where they occur, while application-level recovery remains the application's responsibility**.

R3F's major contribution is making renderer errors participate in React's existing recovery and fallback model.

## **3. React wrapper architecture**

The most instructive example is React Three Fiber because it is not merely a React component wrapping a canvas. It is a custom React renderer with a separate imperative engine underneath.

### **React Three Fiber: ownership model**

**React application**

Application state · UI · routing · error boundaries

`Canvas`

Canvas element · renderer setup · root lifecycle

**R3F reconciler root**

Scene graph · root store · React-to-Three synchronization

**Three.js engine**

WebGLRenderer · Scene · Camera · GPU resources

### **What does Canvas own?**

The R3F `Canvas` component owns the lifecycle of the rendering root.

It:

- Creates and manages the canvas.
- Initializes the renderer.
- Creates the R3F root.
- Connects pointer events and resize handling.
- Renders React children into the 3D scene.
- Unmounts the root when the canvas is removed.

By default, it creates a `THREE.WebGLRenderer`, but its `gl` prop can configure the renderer or supply a custom one.

The engine lifecycle is therefore imperative internally, but managed by a React component.

Source: [R3F Canvas API](https://r3f.docs.pmnd.rs/api/canvas?utm_source=chatgpt.com).

### **What does the provider own?**

R3F's hooks access a root-specific store through React context.

The primary public hooks are:

- `useThree()`
- `useFrame()`
- `useStore()`

For example:

```
function CameraController() {
  const camera = useThree((state) => state.camera);

  useFrame((state, delta) => {
    camera.rotation.y += delta * 0.1;
  });

  return null;
}
```

The store contains the root's renderer, scene, camera, canvas, size, event configuration, and internal state.

`useThree()` provides access to this store and supports selector-based subscriptions.

`useFrame()` registers a callback with the rendering loop.

The important design principle is that the provider/context is a **bridge to the imperative engine**, not the engine itself.

Sources: [R3F hooks](https://github.com/pmndrs/react-three-fiber/blob/master/packages/fiber/src/core/hooks.tsx?utm_source=chatgpt.com), [R3F Canvas implementation](https://github.com/pmndrs/react-three-fiber/blob/master/packages/fiber/src/web/Canvas.tsx?utm_source=chatgpt.com).

### **Multiple canvases**

R3F supports multiple rendering roots.

Each Canvas has its own:

- Renderer
- Scene
- Camera
- Root state
- Reconciler root
- Event configuration
- Error handling context

This means a component using `useThree()` accesses the state of the Canvas it belongs to.

The current R3F v10 frame-loop architecture uses a shared scheduler to drive multiple roots, but the roots retain their own state and error handling. The scheduler does not imply a shared renderer or shared scene.

The distinction is:

**Shared scheduling does not mean shared engine ownership.**

Sources: [R3F Canvas](https://r3f.docs.pmnd.rs/api/canvas?utm_source=chatgpt.com), [R3F frame-loop architecture](https://r3f.docs.pmnd.rs/next/frame-loop?utm_source=chatgpt.com).

### **Other React integration patterns**

There are three common ways to wrap an imperative engine in React.

[Using Three.js with React – Blog | SABO Mobile IT](https://images.openai.com/static-rsc-4/vRwYqFftuH4P-GwyC42TDEfUdyd53Sd3m5wUrfzGgzWGrpqZwQLThC5cRjwCaeZNwqVshptqTVQ_1Y0s0ddkcjfv-NmV3WqEKljafz46LTtfwAFpKNLPXENBW_3lbd05LsCk1C0gpgZf2tXiAPOlwNqGQ6aCPm2gkzpxlsBhDOA?purpose=inline)

**1. React renderer + engine**

R3F reconciles React elements into Three.js objects. Canvas owns the root and engine lifecycle; hooks expose root state.

[pixi.js기반 게임 프레임워크 만들기](https://images.openai.com/static-rsc-4/64Xi2ZI6nWIqGy05o4YckedpK-T3FNrGE2pen8sHtucLDgomvTTFDaDXR3m18PImNoh2gd05g9hDG3VVJg-ZqVUKjE4os7XMddlaxwF7x7M122qQJ1wYENuBduRjNwrTtWHZe26vK16-hCbWj-EPAXze4wrSf3lXu7dexeeP35E?purpose=inline)

**2. Component wrapper + imperative engine**

A React component owns the canvas and Application lifecycle. React controls setup and teardown; the engine owns its scene graph and render loop.

[WebGL Shaders + Code - Awwwards](https://images.openai.com/static-rsc-4/6U6Y2nMVA4AZTtxVlpYA39hsniGOm6ZKbwfTKSB9_0SVLgHwUPnkDOhaA5XddO94KmbnhAV_MR30oGUY0Sja0Gmv0LWybtRQ0W18RZvx21lR6Chb1Ces_p_Gppt4PUPQ9dGlUgtkCwtgkPLcPCrEPJuvC_dkkPnPWRf-ekwul2M?purpose=inline)

**3. Canvas + external engine hook**

A React component owns the DOM canvas; an effect creates an engine instance and cleans it up. A context or hook can expose the engine to child components.

The third pattern is a common wrapper architecture, rather than a specific API implemented by all the libraries surveyed.

For PixiJS, for example, the imperative engine's lifecycle is:

```
function PixiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const app = new Application();

    async function init() {
      await app.init({
        canvas: canvasRef.current!,
      });
    }

    init();

    return () => {
      app.destroy();
    };
  }, []);

  return <canvas ref={canvasRef} />;
}
```

This is an illustrative lifecycle pattern, not a production-ready wrapper: it still needs initialization error handling, teardown race handling, and a way to expose the engine.

### **What changes with multiple canvases?**

For a generic wrapper, there are two reasonable ownership approaches.

| Approach            | Provider owns                                             | Canvas owns                                    |
| ------------------- | --------------------------------------------------------- | ---------------------------------------------- |
| Shared provider     | Shared application state, coordination, resource services | Individual engine, context, scene, render loop |
| Per-canvas provider | Nothing shared beyond React infrastructure                | Engine, state, renderer, lifecycle             |

The first can be useful for coordinating multiple visualizations, but it should not imply that one renderer instance owns several unrelated WebGL contexts.

The second is closer to R3F's root-specific store architecture.

A shared application-level provider can coordinate canvases without owning their GPU resources.

## **4. Consistent architectural conventions**

Across the libraries, I found five conventions worth taking seriously.

### **1. Preserve engine identity; recreate GPU resources**

The better-managed engines generally don't require reconstructing the entire JavaScript application after a context loss.

Instead, they retain high-level objects and rebuild renderer internals.

This separates:

- Application identity
- Renderer identity
- GPU allocation identity

regl and three.js demonstrate this clearly. PixiJS uses the same general pattern through renderer systems.

### **2. Retain the CPU-side source of truth**

Automatic recovery depends on knowing how to reconstruct resources.

A texture should retain an image, canvas, video, or typed-array source. A dynamic GPU buffer should retain enough information to rebuild its contents.

If the application only has GPU-side data, it needs an explicit restoration strategy.

This is especially relevant to procedural graphics, generated textures, and GPU simulation.

### **3. Keep context-loss UI state outside the renderer**

The rendering engine should recover its internal state.

The application should decide whether recovery is visible, whether controls are disabled, whether a warning is displayed, and whether rendering is considered ready.

A small state machine is sufficient:

```
type GraphicsStatus =
  | 'initializing'
  | 'ready'
  | 'context-lost'
  | 'restoring'
  | 'failed'
  | 'disposed';
```

The renderer does not need to own the UI state machine.

### **4. Separate renderer errors from application errors**

Renderer initialization and GPU resource creation can be reported by the engine.

Application update and render callbacks remain the responsibility of the application unless a wrapper explicitly integrates them into a framework's error handling.

R3F's error boundary integration is a notable advantage, but it doesn't eliminate the need to handle errors in external callbacks, workers, and asynchronous tasks.

### **5. Let the React wrapper own lifecycle, not rendering mechanics**

A React wrapper should normally manage:

- Creation
- Mounting
- Configuration
- Root-specific state
- Cleanup
- UI error and context-loss state

The engine should manage:

- GPU resources
- Rendering
- Scene graph
- Internal scheduling
- Context restoration

R3F demonstrates how far this separation can go: the React layer becomes a reconciler for the engine rather than a manually maintained collection of effects.

## **5. What I would take from this research**

For a personal WebGL / graphics library with a React facade, I'd lean toward the following architecture:

**Graphics core**

Stable engine identity, resource registry, source-backed GPU resources, explicit lifecycle and renderer recovery.

**Canvas controller**

Owns context, engine instance, render loop, restoration handling, initialization and cleanup.

**React facade**

Canvas component + imperative ref + root-scoped context/hooks + error and graphics status.

**Application UI**

Owns fallback rendering, error messages, controls disabled during recovery, and user-facing state.

The main choice I'd make is to **keep the engine and renderer object stable through context restoration, while treating GPU resource rebuilding as an explicit internal recovery phase**.

For dynamically generated textures, I'd retain the source data or a regeneration callback in the resource abstraction. That avoids pushing restoration logic into every React component.

For errors, I'd distinguish initialization failures from recoverable runtime failures and make them available through an engine status/event interface. The React facade can then translate those into UI state and error boundaries without forcing the core graphics library to depend on React.

For multiple canvases, I'd use one engine/controller instance and one context per canvas, with shared application-level services only where necessary.

### **Primary references**

- [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer?utm_source=chatgpt.com)
- [React Three Fiber Canvas](https://r3f.docs.pmnd.rs/api/canvas?utm_source=chatgpt.com)
- [React Three Fiber Hooks](https://r3f.docs.pmnd.rs/api/hooks?utm_source=chatgpt.com)
- [React Three Fiber frame loop](https://r3f.docs.pmnd.rs/next/frame-loop?utm_source=chatgpt.com)
- [regl API](https://github.com/regl-project/regl/blob/main/API.md?utm_source=chatgpt.com)
- [PixiJS v8 texture architecture](https://pixijs.download/v8.22.0/docs/rendering-1.html?utm_source=chatgpt.com)
- [PixiJS ContextSystem](https://pixijs.download/v7.4.2/docs/packages_core_src_context_ContextSystem.ts.html?utm_source=chatgpt.com)
- [twgl documentation](https://twgljs.org/docs/module-twgl.html?utm_source=chatgpt.com)
- [WebGL context restoration specification](https://registry.khronos.org/webgl/specs/latest/1.0/?utm_source=chatgpt.com)

Note: This is an architectural comparison, not a claim that every library guarantees identical recovery behavior across all renderer backends and versions. Public API guarantees and internal implementation details are distinguished above.
