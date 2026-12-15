type Vec2 = readonly [number, number];

/** Returns the vignette distance in units of the canvas's smallest physical dimension. */
export function getVignetteDistance(uv: Vec2, resolution: Vec2): number {
    const minimum = Math.min(...resolution);

    return Math.hypot(
        ((uv[0] - 0.5) * resolution[0]) / minimum,
        ((uv[1] - 0.5) * resolution[1]) / minimum,
    );
}
