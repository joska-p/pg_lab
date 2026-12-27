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
      Leçon 08 delivered and completed: WebGL2 renderer behind `ParticleRenderer` with instanced
      quads, GLSL 300 es extracted into `.glsl?raw` files, `hexToRgb`, `RendererKind` and
      `renderer` option wired in `useParticleCanvas`/`exercise08`. Rendu toggle and `Brasier`
      preset work; review noted `exercise08/Scene.tsx` recreates the preset each render
      (`{ ...getEffectEntry(id), emitRate }`), resetting the system on every wind/emitRate move,
      and `BlendMode` still derived from DOM `GlobalCompositeOperation` (not exported).
      Leçon 09 delivered and completed: `ParticleEngine` contract moved to `src/engine/`
      (`particleEngine.ts`, `cpuParticleEngine.ts`, `gpuParticleEngine.ts` + `gpuUpdate.vert.glsl`,
      `gpuRender.vert.glsl`, `gpuRender.frag.glsl`), engines own their preset and accept
      `advance(dt, viewport, overrides)` with `resolveParticleFields`, and
      `useParticleCanvas` takes `overrides` (wind slider no longer resets the system).
      Transform-feedback ping-pong state buffers + GPU emission/rendering work; `exercise09`
      toggles CPU/GPU on `Brasier`. Every exercise now imports its local `lib/` copy only.
      Leçon 10 delivered (practice not started): `classroom/lessons/Lesson10.tsx` +
      `references/ForceFields.tsx` teach additive force fields (`core/forceField.ts` target:
      vortex around the viewport center, animated divergence-free sine flow, pointer
      attract/repel), CPU integration via optional `FieldStep`, GPU parity in
      `gpuUpdate.vert.glsl`, and pointer tracking through `useParticleCanvas` overrides.
      `snapshots/lesson10.ts` and the interactive `ForceFieldDemo` (arrow grid + particles)
      are classroom-only. `exercise10/` is a compiling placeholder: GPU `Nébuleuse` preset, wind
      slider, and Tourbillon/Flux/Curseur sliders present in `Controls.tsx` but not yet wired;
      `exercise10/lib/` mirrors the shared library at this lesson's start. Shared `src/` is
      intentionally untouched until the user completes the exercise.
      Leçon 10 terminée : champ dans `exercise10/lib/core/forceField.ts` (miroir promu dans
      `src/core/forceField.ts`), parité CPU/GPU vérifiée (uniformes `u_time`, `u_pointer`,
      `u_pointerActive`, `u_field*`), curseurs Tourbillon/Flux/Curseur branchés dans
      `exercise10/Scene.tsx`. Réorganisation de l'exercice : `presets.ts` expose
      `DEFAULT_PRESET` / `PresetId` / `getPreset` / `presetOptions`, et le store nomme
      uniformément `usePresetId` / `setPresetId` (plus clair que `getEffectEntry` /
      `useEffectPreset` dans l'extrait de la leçon 10). Le pointeur est suivi par le hook
      (`pointermove` / `pointerleave`) et fusionné dans les overrides sans relancer l'effet.
      Leçon 11 livrée (pratique pas commencée) : `classroom/lessons/Lesson11.tsx`,
      `references/TrailsAndDebug.tsx`, `components/TrailDemo.tsx` et
      `snapshots/lesson11.ts` enseignent la persistance `trail` (fondu exponentiel
      `exp(-dt / τ)` partagé CPU/GPU), la cible de rendu WebGL en ping-pong
      (`render/trailTarget.ts`), l'élargissement de `ParticleRenderer.draw(particles, dt, trail)`
      et un HUD de debug (`ParticleStats` émis à 4 Hz par `useParticleCanvas`, composant
      `DebugOverlay`). `exercise11/` est un squelette compilable repris de `exercise10` avec
      contrôles Traînée / Moteur / Rendu présents mais non branchés ; `exercise11/lib/` copie la
      bibliothèque partagée à la fin de la leçon 10. `src/` partagé reste intact jusqu'à ce que
      l'utilisateur termine l'exercice.
      Leçon 11 terminée : `trail` résolu dans `core/preset.ts`, `ParticleSystem.advance` renvoie
      les champs résolus, `ParticleRenderer.draw(particles, dt, trail)` et fondu `exp(-dt / τ)` en
      Canvas 2D, `TrailTarget` WebGL en ping-pong (`render/trailTarget.ts`) branché dans
      `webglRenderer.ts` et `gpuParticleEngine.ts`, `EngineStats`/`getStats` (vivantes exactes
      CPU, estimation + pool GPU), `ParticleStats` émis à 4 Hz par `useParticleCanvas`,
      `DebugOverlay.tsx`, `Scene.tsx` câblé (trail, moteur, renderer, `key`, overlay) et valeurs
      `trail` dans `presets.ts`. Validé visuellement (CPU Canvas 2D, CPU WebGL, GPU, HUD,
      redimensionnement) puis promu de `exercise11/lib/` vers `src/` (layout `render/` plat
      conservé côté partagé, avec `fragment.glsl`/`vertex.glsl`).
- **Setup validated**: one selectable exercise scenario per lesson in
  `src/scenarios/exerciseNN/`, shared pure core in `src/core/`, teaching pages as React
  components in `src/scenarios/classroom/`. Lessons and references are in-app documents;
  exercises are selectable scenarios interleaved with them. Completed lesson code stays archived
  in its exercise folder; new lessons add a scaffold placeholder and the user does the practice
  in `src/`.
- **Exercise local copies**: each `exerciseNN/lib/` is a self-contained working copy of the
  library at that lesson's stage. Exercises no longer import `classroom/snapshots/` or the shared
  `src/{core,runtime,render,engine,react}/`; the shared library is updated only when a completed
  lesson brings a change. Lesson snapshots remain classroom-only for now.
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
