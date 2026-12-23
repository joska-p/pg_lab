# Mission: Build a particle system in `packages/partickle`

## Why

Learn how particle systems work by building one from scratch in the scaffolded `partickle`
experiment: understand the fundamentals, shape the code into a reusable package, reproduce a
recognizable visual effect, and grow into GPU-based rendering starting from a Canvas 2D base.

## Success looks like

- Explain and implement the whole particle pipeline: emission, integration over `dt`, lifetime,
  rendering, and removal of dead particles.
- `packages/partickle` renders a Canvas 2D particle effect whose parameters are controllable from
  the ControlPanel.
- A reusable particle core with a small public API lives in `partickle`, tested on its key logic.
- The same system runs on the GPU with WebGL shaders, handling thousands of particles at 60 fps.
- At least one recognizable effect (fire, smoke, sparks, …) is reproduced and tunable.

## Constraints

- Start with Canvas 2D, then move to WebGL shaders for performance. No WebGPU for now.
- Build inside the existing `partickle` mini-app and follow PG_LAB conventions: pure core,
  imperative shell, no premature abstraction.
- Short lessons with a visual or interactive feedback loop. The user verifies experiments in the
  browser; no Playwright/e2e tests.
- Lessons and explanations are in French; code identifiers and comments stay in English.

## Out of scope

- WebGPU compute shaders.
- Full fluid simulation (Navier–Stokes) for now.
- Using a 3D engine (Three.js, Babylon) instead of building the system.
