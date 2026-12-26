# Notes

- **Language**: discuss and teach in French. Lesson and reference components are written in
  French; code identifiers and comments stay in English (repo convention).
- **Starting point**: the user scaffolded `packages/partickle` (Vite+ React mini-app with
  `Experiment`, `Scene`, `Controls`). They have a little experience with Canvas 2D / animation
  loops and a little with WebGL / shaders.
- **Direction**: Canvas 2D first, then shaders for performance. Not WebGPU.
- **Goals (all four)**: understand fundamentals, end with a reusable library, reproduce a visual
  effect, progress in graphics/GPU rendering.
- **Teaching format**: short lessons, visual feedback in the browser, interactive checks with
  immediate feedback. Avoid adding Playwright/e2e tests.
- **Mission**: see `MISSION.md`.
- **Progress**: Leçon 01 (single particle, `dt`, pure core/shell) completed. Leçon 02 delivered
  and completed: emitter rate + `emitAccumulator`, `stepParticles` population/removal,
  `Math.random` stays in the shell. Leçon 03 delivered and completed: `ParticleForces`
  (`gravity`, `drag`), `Math.exp(-drag * dt)`, `vx *= damping` and `isDead(next)` fixed in
  `src/core/particle.ts`, rising ember scenario in `exercise03/`.
  Leçon 04 delivered and completed: `src/core/color.ts` (`lerp`, `lerpRgb`, `sampleGradient`,
  `rgbToCss`, `cssToRgb`) and additive blending (`globalCompositeOperation = 'lighter'`) with
  controllable dark background in `exercise04/`.
  Leçon 05 delivered and completed: pre-rendered offscreen radial sprite palette (`OffscreenCanvas`
    - `transferToImageBitmap()` + `ImageBitmap.close()` chosen by the user), pure `paletteIndex`
      helper, and smooth fade-in/fade-out envelope in `exercise05/`. User subsequently fixed both
      `drawImage` width/height and single-mount palette creation via `useEffectEvent` (only the
      leftover `<h1>` above `<canvas>` remains in `exercise05/Scene.tsx`).
      Leçon 06 delivered and completed: polar cone emission (`EmitterConfig`,
      `spawnFromEmitter` with injected `rand`), backwards-compatible `wind?: number` in
      `ParticleForces`, and three declarative effect presets (`fire`, `smoke`, `sparks`) with unified
      `lerp(startRadius, endRadius, t)` and `blendMode` (`lighter` vs `source-over`) in `exercise06/`.
      Leçon 07 delivered and completed: `src/core/preset.ts` (`EffectPresetDefinition<TId>` with
      `originY`, generic IDs derived via `satisfies`), `src/runtime/particleSystem.ts`,
      `src/render/canvas2DRenderer.ts` behind `ParticleRenderer`, and
      `src/react/useParticleCanvas.ts` (`useEffectEvent` for live config, lifecycle tied to canvas).
      Old exercises 01–06 now import their frozen `lessonNN` snapshots. Known follow-ups: `blendMode`
      is typed `GlobalCompositeOperation` (DOM leak) and `exercise07/sprite.ts` is unused.
      Leçon 08 delivered (awaiting user practice): add a WebGL2 renderer behind the same
      `ParticleRenderer` contract. Target: shared `src/render/renderer.ts` (`RendererKind` +
      `ParticleRenderer`), closed `BlendMode` union in `core/preset.ts`, pure `hexToRgb` in
      `core/color.ts`, `src/render/webglRenderer.ts` (instanced quad, GLSL 300 es, one
      `drawArraysInstanced`, GPU disposal), and `renderer?: 'canvas2d' | 'webgl'` in
      `useParticleCanvas` (effect dependency on `rendererKind`, canvas remounted with `key`).
      `src/scenarios/exercise08/` starts as a working Canvas 2D scene with the Rendu toggle already
      in `Controls.tsx` and a high-count `Brasier` preset (~2 000 particles); `WebGLDemo` compares
      Canvas 2D vs WebGL2 fps/particles/draw calls across a density slider.
- **Setup validated**: one selectable exercise scenario per lesson in
  `src/scenarios/exerciseNN/`, shared pure core in `src/core/`, teaching pages as React
  components in `src/scenarios/classroom/`. Lessons and references are in-app documents;
  exercises are selectable scenarios interleaved with them. Completed lesson code stays archived
  in its exercise folder; new lessons add a scaffold placeholder and the user does the practice
  in `src/`.
- **Snapshots**: lessons never import `src/core`. Each lesson's demos read a frozen model snapshot
  in `src/scenarios/classroom/snapshots/lessonNN.ts` that mirrors the core state at the end of
  that lesson. When the core API evolves, leave old snapshots untouched and add a new snapshot
  for the next lesson.
- **Known fixes resolved**: both `isDead(next)` and `vx *= damping` are now fixed in
  `src/core/particle.ts`.
- **Classroom access**: the `classroom` scenario (`Cours & références`) is an index of lesson
  pages (each paired with its exercise) and references. Lesson/reference links navigate inside
  the scenario; exercise links switch to the matching `exerciseNN` scenario. Documents are plain
  TSX components; styles live in the scoped `classroom.css` file.
- **Workspace location**: agent-facing teaching files live in `packages/partickle/classroom/`
  (`MISSION.md`, `NOTES.md`, `RESOURCES.md`, `learning-records/`). They are not part of the app;
  only lessons and references are rendered in `src/scenarios/classroom/`.
