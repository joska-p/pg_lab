# Notes

- **Language**: discuss and teach in French. Lesson HTML and reference pages are written in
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
- **Progress**: Leçon 01 (single particle, `dt`, pure core/shell) completed. Leçon 02 delivered:
  emitter rate + `emitAccumulator`, `stepParticles` population/removal, `Math.random` stays in the
  shell.
- **Workspace location**: all teaching workspace files live inside `packages/partickle/classroom`
  (`MISSION.md`, `NOTES.md`, `RESOURCES.md`, `lessons/`, `reference/`, `learning-records/`,
  `assets/`).
