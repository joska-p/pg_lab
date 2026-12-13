# glaze

A small WebGL2 rendering toolkit for creative coding, built for the PG_LAB personal lab.

**Status: functional library, under active development.** glaze powers the Workbench experiments
and has automated regression coverage across its core public seams, but its API is not frozen.
Expect the shape to evolve as new experiments teach us what the toolkit should be.

## Context

PG_LAB is a personal creative-coding lab. The author explores generative art, data visualization,
simulations and visual tools. There is no external audience or public deployment.

glaze is the GPU rendering layer for that lab. Success means the environment disappears: experiments
load fast, switching ideas is instant, and the code stays understandable. The reference experiments
are Conway (a cellular automaton), Fractal (a Mandelbrot viewer), Shadertoy (an adapter smoke test)
and the SpeedLab frame-uniform prototyping lab.

## React facade

A `GlazeProvider` owns the shared controllers and supports at most one `GlazeCanvas`. The canvas
owns one Engine and recreates it only when the canvas remounts, the pipeline identity changes, or
an active controller identity changes. After context loss, remount the canvas (for example with a
new React `key`) to request a fresh Engine and WebGL context.

A supplied `GlazeCanvas` `style` replaces the default full-size block style entirely; it is not
merged. Shared provider/canvas/context prop types intentionally have no public package subpath:
infer them with `React.ComponentProps<typeof GlazeProvider>` or `React.ComponentProps<typeof
GlazeCanvas>` when needed.

## Development

Run the package checks from the repository root:

```bash
vp -C packages/glaze test --run
vp -C packages/glaze check --fix
vp -C packages/glaze build
```
