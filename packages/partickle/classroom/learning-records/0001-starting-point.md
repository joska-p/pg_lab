# Starting point: some Canvas 2D and WebGL exposure, Canvas 2D first

The user disclosed a little experience with Canvas 2D / animation loops and a little with WebGL
shaders. They want to start with Canvas 2D and later move to shaders for performance, aiming at all
four goals: fundamentals, a reusable package, a recognizable effect, and GPU progress. Implication:
skip "what is a canvas" basics; start with the particle model, `dt`, and the pure-core/shell split,
then move to emitters and pools, and keep the WebGL phase grounded in the same particle state.
