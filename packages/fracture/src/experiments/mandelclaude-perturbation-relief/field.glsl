#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

// Target size supplied per pass by the runtime (the canvas-matched field resource).
uniform vec2 uTargetResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;

uniform sampler2D uRefOrbit;
uniform int uRefLength;
uniform int uMaxIterations;

// Height field consumed by the relief pass:
//   r = boundary-distance relief height
//   g = smoothed-iteration terrain height
//   b = interior mask
out vec4 fragColor;

const float ESCAPE_RADIUS_SQUARED = 65536.0;
const float DERIVATIVE_REBASE_LIMIT = 1e30;
const float DERIVATIVE_EXPONENT_STEP = 40.0;
// Screen-pixel falloff of the boundary-distance ridge into the exterior plain.
const float DISTANCE_FALLOFF_PX = 42.0;

vec2 fetchOrbitPoint(int index) {
    int rowWidth = textureSize(uRefOrbit, 0).x;
    return texelFetch(uRefOrbit, ivec2(index % rowWidth, index / rowWidth), 0).rg;
}

vec2 multiplyComplex(vec2 left, vec2 right) {
    return vec2(left.x * right.x - left.y * right.y, left.x * right.y + left.y * right.x);
}

void main() {
    float halfScale = 0.5 * min(uTargetResolution.x, uTargetResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uTargetResolution) / halfScale;
    vec2 dc = uViewCenter + scene / uViewZoom;

    vec2 delta = vec2(0.0);
    vec2 z = vec2(0.0);
    vec2 derivative = vec2(0.0);
    float derivativeExponent = 0.0;
    int orbitIndex = 0;
    int iteration = 0;
    float magnitudeSquared = 0.0;
    bool escaped = false;

    for (int step = 0; step < uMaxIterations; step++) {
        // True derivative = mantissa * 2^exponent; rescaling prevents float32 overflow.
        derivative =
            2.0 * multiplyComplex(z, derivative) + vec2(exp2(-derivativeExponent), 0.0);
        if (dot(derivative, derivative) > DERIVATIVE_REBASE_LIMIT) {
            derivative *= exp2(-DERIVATIVE_EXPONENT_STEP);
            derivativeExponent += DERIVATIVE_EXPONENT_STEP;
        }

        vec2 referencePoint = fetchOrbitPoint(orbitIndex);
        delta =
            2.0 * multiplyComplex(referencePoint, delta) +
            multiplyComplex(delta, delta) +
            dc;
        orbitIndex++;
        iteration++;
        z = fetchOrbitPoint(orbitIndex) + delta;

        magnitudeSquared = dot(z, z);
        if (magnitudeSquared > ESCAPE_RADIUS_SQUARED) {
            escaped = true;
            break;
        }

        bool referenceExhausted = orbitIndex >= uRefLength - 1;
        if (magnitudeSquared < dot(delta, delta) || referenceExhausted) {
            delta = z;
            orbitIndex = 0;
        }
    }

    if (!escaped) {
        // Interior: max-height plateau in distance mode, canyon floor in iteration mode.
        fragColor = vec4(1.0, 0.0, 1.0, 1.0);
        return;
    }

    float smoothIteration = float(iteration) + 2.0 - log2(log2(magnitudeSquared));

    float radius = sqrt(magnitudeSquared);
    float log2Distance =
        log2(0.5 * radius * log(radius)) -
        log2(length(derivative)) -
        derivativeExponent +
        log2(halfScale * uViewZoom);
    float distancePx = exp2(min(log2Distance, 20.0));

    float distanceHeight = exp(-distancePx / DISTANCE_FALLOFF_PX);

    float iterationRange = max(log2(1.0 + float(max(uMaxIterations, 1))), 1.0);
    float normalizedIteration =
        clamp(log2(1.0 + max(smoothIteration, 0.0)) / iterationRange, 0.0, 1.0);
    float iterationHeight = 1.0 - normalizedIteration;

    fragColor = vec4(distanceHeight, iterationHeight, 0.0, 1.0);
}
