# Particle Systems Resources

## Knowledge

- [Paper: "Particle Systems—A Technique for Modeling a Class of Fuzzy Objects" by William T. Reeves (SIGGRAPH 1983)](https://doi.org/10.1145/800059.801167)
  The original paper that coined "particle system" (for Star Trek II). Use for: the canonical
  definition (particles are born, move/change, and die) and the design vocabulary.
- [Book chapter: _The Nature of Code_ — Chapter 2, Forces by Daniel Shiffman](https://natureofcode.com/forces/)
  Accessible walkthrough of `F = m · a`, force accumulation, modeling forces and terminal
  velocity. Use for: forces, drag/buoyancy intuition and why acceleration is the integration
  input.
- [Book chapter: _The Nature of Code_ — Chapter 3, Oscillation by Daniel Shiffman](https://natureofcode.com/oscillation/)
  Covers polar vs Cartesian coordinates and converting `(r, θ)` to `(x, y)` with `cos`/`sin`. Use
  for: polar emitter cones (`angle`, `spread`, `speed`) instead of rectangular velocity boxes.
- [Book chapter: _The Nature of Code_ — Chapter 4, Particle Systems by Daniel Shiffman](https://natureofcode.com/particles/)
  Accessible walkthrough from one particle to emitter, lifespan and removal, forces, textures and
  additive blending. Use for: intuition and progression of concepts (examples are p5.js, concepts
  transfer directly to Canvas 2D).
- [Article: "Integration Basics" by Glenn Fiedler (Gaffer On Games)](https://gafferongames.com/post/integration_basics/)
  Explains Euler, explicit vs semi-implicit integration and stability. Use for: update order,
  semi-implicit Euler, and why damped systems blow up with a naive integrator.
- [Article: "Fix Your Timestep!" by Glenn Fiedler (Gaffer On Games)](https://gafferongames.com/post/fix_your_timestep/)
  Explains the accumulator pattern that turns continuous elapsed time into whole fixed steps. Use
  for: the emission accumulator (`emitAccumulator`) rationale and frame-rate independence.
- [MDN: Canvas API tutorial — Basic animations](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_animations)
  Official reference for the clear/draw loop and `requestAnimationFrame`. Use for: Canvas 2D
  animation fundamentals.
- [MDN: Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)
  Official performance guidance, including DPR scaling, `clearRect` vs `fillRect`, pre-rendering
  repeating objects onto an offscreen canvas (`drawImage`), and avoiding costly per-frame
  operations. Use for: Canvas 2D sizing, offscreen sprite caches, and performance questions.
- [MDN: OffscreenCanvas.transferToImageBitmap()](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/transferToImageBitmap)
  Synchronous conversion of an `OffscreenCanvas` to a GPU-friendly `ImageBitmap`, plus the
  requirement to call `ImageBitmap.close()` after non-consuming uses like `drawImage()`. Use for:
  DOM-free sprite caches and explicit graphics resource cleanup.
- [MDN: CanvasRenderingContext2D.globalCompositeOperation](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation)
  Official reference for Canvas 2D compositing modes, including `source-over` (default) and
  `lighter` (additive blending). Use for: luminous fire, sparks, and glow effects.
- [WebGL Fundamentals: "Drawing Without Data"](https://webglfundamentals.org/webgl/lessons/webgl-drawing-without-data.html)
  Shows points, `gl_PointSize`, hash-based pseudo-randomness, and the caveats of `gl.POINTS`. Use
  for: moving particles to the GPU and vertex-shader-driven effects.
- [WebGL Fundamentals: "WebGL Rendering to a Texture"](https://webglfundamentals.org/webgl/lessons/webgl-render-to-texture.html)
  Explains creating a target texture, attaching it to a framebuffer, setting `gl.viewport` for
  each target, and checking framebuffer completeness. Use for: lesson 11's offscreen trail target
  and any later post-processing pass (bloom, blur).
- [WebGL Fundamentals: "WebGL Tips"](https://webglfundamentals.org/webgl/lessons/webgl-tips.html)
  Covers `preserveDrawingBuffer`, why it is costly, and why rendering to a texture is the proper
  way to keep pixels across frames. Use for: explaining why trails use a framebuffer instead of
  preserving the default drawing buffer.
- [Chrome DevTools: Performance panel overview](https://developer.chrome.com/docs/devtools/performance/overview)
  Official guide to recording runtime profiles, reading frame timing, and locating main-thread
  bottlenecks. Use for: going beyond the in-app debug HUD when fps/frame time reveal a problem.
- [Book chapter: _The Nature of Code_ — Chapter 5, Autonomous Agents (Flow Fields) by Daniel Shiffman](https://natureofcode.com/autonomous-agents/#flow-fields)
  Explains how autonomous agents sample a vector field at their own position and follow it,
  with an interactive p5.js example and a clear treatment of resolution, magnitude scaling,
  and `lookup`. Use for: the intuition, visualization, and CPU structure of lesson 10's
  additive force field.
- [Paper: "Curl-Noise for Procedural Fluid Flow" by Robert Bridson, Jim Hourihan & Marcus Nordenstam (SIGGRAPH 2007)](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf)
  Shows how taking the curl of a potential built from Perlin noise yields a divergence-free
  velocity field for fluid-like motion. Use for: why lesson 10's sine flow has zero
  divergence and how to extend it toward organic curl noise without sources or sinks.
- [WebGL2 Fundamentals: "Instanced Drawing"](https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html)
  Explains `vertexAttribDivisor`, per-instance attributes and `drawArraysInstanced` to collapse
  many copies into one draw call. Use for: the WebGL2 particle renderer (lesson 08) and instanced
  quad geometry.
- [WebGL Fundamentals: "WebGL and Alpha"](https://webglfundamentals.org/webgl/lessons/webgl-and-alpha.html)
  Explains premultiplied alpha, blending and the opaque canvas context. Use for: mapping
  `lighter` / `source-over` presets to `blendFunc` and `clearColor` in WebGL2.
- [MDN: `HTMLCanvasElement.getContext()`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext)
  Reference for context creation and the rule that a canvas keeps a single context type. Use for:
  the renderer-switch caveat (remount the `<canvas>` with a React `key`).
- [MDN: `WebGL2RenderingContext.transformFeedbackVaryings()`](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/transformFeedbackVaryings)
  Official reference for capturing vertex-shader outputs into buffers, `INTERLEAVED_ATTRIBS` vs
  `SEPARATE_ATTRIBS`, and the requirement to call it before linking the program. Use for: the GPU
  particle update pass (`v_state`, `v_meta`).
- [MDN: `WebGL2RenderingContext.beginTransformFeedback()`](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/beginTransformFeedback)
  Official reference for `beginTransformFeedback`/`endTransformFeedback`, the primitives it
  accepts, and the active-program requirement. Use for: the transform feedback draw call sequence
  and `RASTERIZER_DISCARD`.
- [WebGL2 Fundamentals: "GPGPU"](https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html)
  Explains ping-pong buffers/textures and transform feedback, with a particle update example
  (`in vec2 oldPosition; in vec2 velocity; out vec2 newPosition;`) and the rule that a buffer being
  written cannot stay bound elsewhere. Use for: simulating particles on the GPU in WebGL2 — the
  primary source for lesson 09's transform feedback ping-pong.
- [GPU Gems 3, Chapter 23: "High-Speed, Off-Screen Particles"](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles)
  Classic production technique for rendering large particle counts efficiently. Use for: advanced
  GPU particle rendering architecture (later).
- [The Book of Shaders by Patricio Gonzalez Vivo & Jen Lowe](https://thebookofshaders.com/)
  Gentle step-by-step shader primer. Use for: refreshing GLSL fundamentals before the shader
  phase.
- [LearnOpenGL: Particles](https://learnopengl.com/In-Practice/2D-Game/Particles)
  Clear explanation of emitters, particle life, respawning from a pool, and additive blending. Use
  for: the emitter/particle-pool concepts and additive blending (OpenGL examples, concepts
  transfer to WebGL).
- [React docs: "Separating Events from Effects"](https://react.dev/learn/separating-events-from-effects)
  Official explanation of Effect Events and why reading latest props/state inside an effect without
  making them reactive dependencies matters. Use for: the hook facade (`useEffectEvent` to read
  `preset`/`wind` in the animation loop without restarting lifecycle).
- [React docs: "Synchronizing with Effects"](https://react.dev/learn/synchronizing-with-effects)
  Official guide to effect lifecycle, setup/cleanup symmetry and StrictMode double-invocation. Use
  for: canvas mount/unmount cleanup (rAF cancel, ResizeObserver disconnect, renderer dispose).
- [React docs: `useEffectEvent` reference](https://react.dev/reference/react/useEffectEvent)
  API reference for non-reactive Effect Events. Use for: exact call rules inside effect-owned
  callbacks (such as a requestAnimationFrame tick).
- [React docs: `StrictMode` reference](https://react.dev/reference/react/StrictMode)
  Explains development-only re-running of effects to surface missing cleanup. Use for: validating
  resource disposal and why loops must be idempotent under double mount.

## Wisdom (Communities)

- [r/GraphicsProgramming](https://www.reddit.com/r/GraphicsProgramming/)
  Well-moderated subreddit with experienced graphics programmers. Use for: architecture and
  performance critique, debugging approaches.
- [Stack Overflow — `webgl` tag](https://stackoverflow.com/questions/tagged/webgl)
  High-signal Q&A for concrete WebGL/GLSL problems. Use for: specific API or shader bugs after
  reducing them to a minimal example.
- [Shader.zone](https://shader.zone/) (The Book of Shaders community)
  Discord community linked from The Book of Shaders. Use for: shader feedback and creative-coding
  peers.

## Gaps

- No French-language primary source found yet; lessons are written in French from the English
  sources above.
- No dedicated high-trust resource yet on Canvas 2D object pools and `ImageBitmap` batching at
  scale; MDN Optimizing canvas covers offscreen sprite pre-rendering, and WebGL GPGPU covers the
  GPU path.
- No verified local community or meetup recorded yet.
