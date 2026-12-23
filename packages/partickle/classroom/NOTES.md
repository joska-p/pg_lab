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
  (`gravity`, `drag`), `Math.exp(-drag * dt)` (note: `vx` still needs `* damping` in
  `src/core/particle.ts`), `isDead(next)` fixed, rising ember scenario in `exercise03/`.
  Leçon 04 delivered: life curves (`lerp`, `lerpRgb`, `rgbToCss`) and additive blending
  (`globalCompositeOperation = 'lighter'`), `exercise04/` scaffolded.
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
- **Known fix noted**: `stepParticles` in `src/core/particle.ts` checked `isDead(particle)`
  instead of `isDead(next)` (off-by-one lifetime); flagged in lesson 03 practice.
- **Classroom access**: the `classroom` scenario (`Cours & références`) is an index of lesson
  pages (each paired with its exercise) and references. Lesson/reference links navigate inside
  the scenario; exercise links switch to the matching `exerciseNN` scenario. Documents are plain
  TSX components; styles live in the scoped `classroom.css` file.
- **Workspace location**: agent-facing teaching files live in `packages/partickle/classroom/`
  (`MISSION.md`, `NOTES.md`, `RESOURCES.md`, `learning-records/`). They are not part of the app;
  only lessons and references are rendered in `src/scenarios/classroom/`.
