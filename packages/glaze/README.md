# glaze

A small WebGL2 rendering toolkit for creative coding, built for the PG_LAB personal lab.

**Status: prototype.** There are no external consumers and no stable API. The code is the source
of truth. Expect the shape to change as experiments teach us what the toolkit should be.

## Context

PG_LAB is a personal creative-coding lab. The author explores generative art, data visualization,
simulations and visual tools. There is no external audience or public deployment.

glaze is the GPU rendering layer for that lab. Success means the environment disappears: experiments
load fast, switching ideas is instant, and the code stays understandable. The reference experiments
are Conway (a cellular automaton), Fractal (a Mandelbrot viewer), Shadertoy (an adapter smoke test)
and the SpeedLab frame-uniform prototyping lab.
