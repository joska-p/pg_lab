I’ll pull the current published source for these libraries and check each behavior against the code, then look at the docs.

I read the published npm source for three 0.187.0, @react-three/fiber (R3F) 9.8.2, pixi.js 8.23.0, @pixi/react 9.0.0, regl 2.1.1, twgl.js 7.0.5 and OGL 1.0.11. Behavior described without a link comes from that source. I didn't run any of it.

## 1. Context loss and restoration

| Library                | Detection                                     | Restoration                                            | What your app gets                                      |
| ---------------------- | --------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------- |
| three `WebGLRenderer`  | `webglcontextlost` / `restored` on the canvas | Same renderer; `initGLContext()` rebuilds internals    | Canvas events only; `render()` returns early while lost |
| three `WebGPURenderer` | Device or context loss                        | No recovery found                                      | `onDeviceLost` callback                                 |
| PixiJS                 | Same canvas events                            | Same renderer; its systems get a `contextChange`       | `renderer.context.isLost`                               |
| regl                   | Same canvas events                            | Same `regl` object; resource wrappers recreate handles | `regl.on('lost')`, `regl.on('restore')`                 |
| R3F                    | No listeners of its own                       | Left to three                                          | Nothing R3F-specific                                    |
| twgl, OGL              | No handling found                             | None                                                   | Nothing                                                 |

**Resource re-upload**

- **three:** the property, texture, attribute and program caches are recreated, so objects upload again from their CPU-side data on next use. Render target contents, and any source data you've already released, don't come back.
- **PixiJS:** GPU handles are dropped and rebuilt from the retained buffer and texture sources. Render texture contents are lost, and [a maintainer says your app must redraw them](https://github.com/pixijs/pixijs/issues/10497). `forceContextLoss()` also restores automatically. Its WebGPU path recreates the device on `device.lost`, unless you supplied the device.
- **regl:** the docs say [buffers and textures are restored with their contents](https://cdn.jsdelivr.net/npm/regl@2.1.1/API.md), but the 2.1.1 source doesn't fully do that. `restoreTextures` calls `texImage2D` with `null`, and buffers made with `regl.buffer()` keep their size but not their data. Plan to re-upload in `on('restore')`, and test this.

regl also pauses its `regl.frame` loop while lost and restarts it on restore. Calling a draw command while lost raises `context lost` in builds with checks enabled.

None of these ships a "context lost" UI. For R3F, you can attach listeners to `gl.domElement` in `onCreated`. With `frameloop="demand"`, I'd also call `invalidate()` after restore.

## 2. Error handling

| Library | Setup errors                                                                             | Runtime errors                                                                                             |
| ------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| three   | Constructor throws; the creation-error event is logged                                   | Shader link errors are logged, or sent to `renderer.debug.onShaderError`                                   |
| PixiJS  | `app.init()` rejects (for example, no available renderer)                                | No general error channel found                                                                             |
| regl    | Throws, or goes to [`onDone(err, regl)`](https://cdn.jsdelivr.net/npm/regl@2.1.1/API.md) | Checks log and throw synchronously; [they can be stripped](https://cdn.jsdelivr.net/npm/regl@2.1.1/API.md) |
| twgl    | Program errors go to `errorCallback` (logs by default)                                   | Stateless helpers, no lifecycle                                                                            |
| OGL     | `console.error` on context failure, then the next line throws a `TypeError`              | Shader errors are `console.warn`                                                                           |

**R3F routing**

- `<Canvas>` wraps its children in an internal `ErrorBoundary`, stores the error, and rethrows it in the DOM React tree. Rejections from `configure()` take the same route. The [docs show wrapping `<Canvas>` in your own boundary](https://r3f.docs.pmnd.rs/api/canvas).
- A raw `createRoot` sends uncaught, caught and recoverable errors to `reportError`.
- Errors thrown in `useFrame` happen in `requestAnimationFrame`, outside React, so boundaries don't see them. The next frame is already scheduled, so it can throw every frame. From the loop's structure, it would also skip canvases later in the same pass.

**@pixi/react** passes `console.error` for all three reconciler error callbacks and has no internal boundary. I also found no `catch` around `app.init()`. Don't expect an outer boundary to catch errors from the Pixi tree or from initialization.

**Contained vs. fatal, and cleanup:** I found no formal taxonomy. R3F comes closest: teardown steps are individually wrapped and warn with `console.warn`, so one failure doesn't stop the rest. Disposal of individual objects swallows errors silently.

## 3. React wrapper architecture

**R3F**

- **`<Canvas>`** owns the DOM elements, size measurement, event target, context bridging, and error and Suspense forwarding.
- **The root (`createRoot(canvas)`)** owns the renderer, scene, camera, store and reconciler. The imperative lifecycle lives here, outside React DOM's render.
- **Access** is through a context holding the store, read with `useThree`, `useStore` and `useFrame`.
- **Multiple canvases** each get a root, keyed by canvas element, and share one animation loop.
- **Ownership:** R3F [disposes renderers it creates or gets from a factory, but not instances you pass in](https://r3f.docs.pmnd.rs/api/canvas). In v9, [unmount still releases the WebGL context of a passed-in instance](https://r3f.docs.pmnd.rs/api/canvas).

**@pixi/react**

- **`<Application>`** is both provider and canvas. A root keyed by the canvas creates `new Application()` and awaits `init()`.
- **Access** is through `useApplication()` and `useTick`.
- **Multiple canvases** means one `Application` per `<Application>`. PixiJS core also has a `multiView` option for drawing to several canvases from one context.
- **Unmount** is queued rather than immediate, so an effect replay can cancel it.

## Conventions that recur

1. **Keep the object's identity on WebGL context loss.** three's `WebGLRenderer`, PixiJS and regl rebuild internals in place. `WebGPURenderer` is the exception on recovery.
2. **Call `preventDefault()` and rebuild from CPU-side data.** Anything that exists only on the GPU, especially render targets, is the app's job to regenerate.
3. **Leave the UI to the app.** You get DOM events, flags or callbacks, not a built-in lost state.
4. **Treat setup and runtime errors differently.** Setup tends to throw or reject (OGL mostly logs). Shader and frame problems mostly stay outside React's error handling.
5. **In the React wrappers, key the engine to the canvas.** An imperative root owns it and exposes it through context and hooks.

The last one rests on only two wrappers, so treat it as weaker than the others. If you're designing your own library, I'd add two things these mostly lack: an observable `status` (`ready`, `lost`, `failed`) and an `onError` channel for frame callbacks.
