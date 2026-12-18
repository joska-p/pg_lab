type Vec2 = readonly [number, number];

interface VignetteMath<V, S> {
    readonly subtract: (value: V, scalar: number) => V;
    readonly multiply: (left: V, right: V) => V;
    readonly minComponents: (value: V) => S;
    readonly divide: (value: V, divisor: S) => V;
    readonly length: (value: V) => S;
}

function computeVignetteDistance<V, S>(uv: V, resolution: V, math: VignetteMath<V, S>): S {
    const centered = math.subtract(uv, 0.5);
    const scaled = math.multiply(centered, resolution);

    return math.length(math.divide(scaled, math.minComponents(resolution)));
}

const NUMERIC_MATH: VignetteMath<Vec2, number> = {
    subtract: ([x, y], scalar) => [x - scalar, y - scalar],
    multiply: ([leftX, leftY], [rightX, rightY]) => [leftX * rightX, leftY * rightY],
    minComponents: ([x, y]) => Math.min(x, y),
    divide: ([x, y], divisor) => [x / divisor, y / divisor],
    length: ([x, y]) => Math.hypot(x, y),
};

const GLSL_MATH: VignetteMath<string, string> = {
    subtract: (value, scalar) => `(${value} - ${scalar})`,
    multiply: (left, right) => `(${left} * ${right})`,
    minComponents: (value) => `min(${value}.x, ${value}.y)`,
    divide: (value, divisor) => `(${value} / ${divisor})`,
    length: (value) => `length(${value})`,
};

/** Returns the vignette distance in units of the canvas's smallest physical dimension. */
export function getVignetteDistance(uv: Vec2, resolution: Vec2): number {
    return computeVignetteDistance(uv, resolution, NUMERIC_MATH);
}

/** The same vignette formula as the unit-tested numeric projection, emitted for the shader. */
export const VIGNETTE_DISTANCE_GLSL = computeVignetteDistance('uv', 'uResolution', GLSL_MATH);
