# partickle — classroom & development setup

`packages/partickle` is a learning experiment: the user builds a particle system that will grow
into a reusable package. Lessons and the future library share the same codebase.

## Layout

- `classroom/` at the package root is the agent-facing `teach` workspace: `MISSION.md`,
  `NOTES.md`, `RESOURCES.md` and numbered `learning-records/NNNN-<slug>.md`. These files are not
  rendered in the app.
- `src/scenarios/classroom/` is the in-app teaching workspace, written as plain React TSX
  components (no MDX, no HTML bridge):
    - `lessons/LessonNN.tsx` — lessons with embedded demos and quizzes;
    - `references/` — printable reference sheets;
    - `snapshots/lessonNN.ts` — frozen model snapshots used by lesson demos (see below);
    - `components/` — shared `ClassroomLink` / `ExerciseLink`, `Quiz`, and the Canvas demos
      (`ParticleDemo`, `EmitterDemo`, `DragDemo`);
    - `documents.ts`, `types.ts`, `ClassroomIndex.tsx`, `navigation.ts`, `Scenario.tsx` — document
      registry, index and in-classroom navigation;
    - `classroom.css` — all classroom styles, scoped under `.classroom-root`.
- `src/core/` holds the pure particle domain logic shared by every scenario. No DOM, canvas,
  `requestAnimationFrame`, clocks, or `Math.random`; forces and config are explicit parameters.
- `src/scenarios/exerciseNN/` holds one selectable exercise scenario per lesson (`Scenario.tsx`,
  `Scene.tsx`, `Controls.tsx`). Register each exercise in `src/scenarios/registry.ts` using the
  existing `as const satisfies` pattern. `store.ts` keeps the selected scenario id; `Scenario.tsx`
  wires the selector and the active scenario.
- `src/scenarios/exerciseNN/lib/` is that exercise's local working copy of the library at its
  lesson stage (the subset of `core/`, `runtime/`, `render/`, `engine/`, `react/` that existed when
  the lesson was completed). Exercises import their local copy only — never the shared library or
  `classroom/snapshots/`. The shared library in `src/{core,runtime,render,engine,react}/` changes
  only when a completed lesson brings a change; promote that change from the exercise's local copy
  instead of retroactively updating archived exercises.
- Lessons and references are documents in the `classroom` scenario; exercises are selectable
  scenarios interleaved with them. Lesson/reference links use `ClassroomLink` to navigate inside
  `classroom`; exercise links use `ExerciseLink` to switch to the matching `exerciseNN` scenario.

## Snapshots

Lessons never import `src/core/`. Each lesson's demos read the frozen model snapshot in
`src/scenarios/classroom/snapshots/lessonNN.ts` that mirrors the core state at the end of that
lesson (`lesson01`: gravity + `stepParticle`; `lesson02`: adds `stepParticles`; `lesson03`: adds
`ParticleForces` / `DEFAULT_FORCES` with drag). When the core API evolves, leave old snapshots
untouched and add a new snapshot for the next lesson. These snapshots are classroom-only: exercises
use their own `lib/` working copy instead.

## Conventions

- Completed lessons stay available as exercise scenarios in `src/scenarios/exerciseNN/`; keep
  their archived code for comparison and review. Do not replace or delete earlier exercise
  folders.
- New lessons add a new exercise scenario folder and register it in `registry.ts`; give the new
  scenario a placeholder `Scene.tsx` so it compiles before the user does the practice. The naming
  split is deliberate: **lesson** = teaching document (`lessons/LessonNN.tsx`, id `lessonNN` in
  classroom), **exercise** = selectable practice scenario (`exerciseNN`, label `Exercice NN`).
- Shared simulation code evolves in `src/core/`. Prefer backwards-compatible defaults (e.g.
  `DEFAULT_FORCES`) so older scenarios keep working; if a signature must break, update every
  scenario in the same change.
- Do not implement the user's practice exercise in `src/` ahead of time. The lesson TSX contains
  the target code and a collapsible solution; the user writes the change in the app and verifies
  it visually in the browser.
- After a lesson is delivered or completed, update `classroom/NOTES.md`; add a numbered
  `classroom/learning-records/NNNN-<slug>.md` entry; update `classroom/RESOURCES.md` with any new
  high-trust source. Follow the formats from the `teach` skill.
- Write lessons and references in French; keep code identifiers and comments in English. Internal
  links go through `ClassroomLink`; external links open a new tab with
  `target="_blank" rel="noopener noreferrer"`.
- No Playwright/e2e tests unless asked. Keep unit tests for key core logic only.
- Commands: `vp -C packages/partickle dev`, `vp check --fix`,
  `vp -C packages/partickle build`, and `pnpm ready` from the repo root.

## Teaching flow

1. Read `classroom/MISSION.md`, `classroom/NOTES.md`, the latest records in
   `classroom/learning-records/`, the relevant lesson and reference.
2. Pick the next step in the user's zone of proximal development, tied to the mission
   (fundamentals → reusable core → recognizable effect → WebGL shaders later).
3. Write `src/scenarios/classroom/lessons/LessonNN.tsx` in French, reusing the shared components
   and scoped CSS classes, with interactive feedback, citations and a link to a primary source.
   Create or update a reference TSX page when the lesson introduces reusable knowledge.
4. Add a snapshot `src/scenarios/classroom/snapshots/lessonNN.ts` for the new lesson's demos and
   wire its components to that snapshot instead of `src/core/`.
5. Scaffold the matching `src/scenarios/exerciseNN/` placeholder and register it in
   `registry.ts`; add the lesson entry to `documents.ts` (with `exerciseScenarioId`) and extend
   the `ClassroomDocumentId` union if needed.
6. Tell the user which lesson to open and what to implement; do not solve the exercise in `src/`
   for them.
