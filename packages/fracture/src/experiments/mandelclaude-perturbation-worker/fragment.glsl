#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform vec2 uTargetResolution;
// Offset between the view center and the BigInt anchor, small enough for float32.
uniform vec2 uViewCenter;
uniform float uViewZoom;

// Reference orbit Z_n computed in BigInt on the CPU and uploaded as RG32F texels.
uniform sampler2D uRefOrbit;
uniform int uRefLength;
uniform int uMaxIterations;

uniform int uAA; // samples per axis
uniform float uBailout; // squared escape radius (>= 4 for the naive look's range)
uniform float uColorDensity; // color cycles
uniform vec3 uPhase; // R, V, B phase offsets
uniform float uEdgeWidth; // dark edge width in pixels
uniform float uEdgeGamma; // edge transition hardness

out vec4 fragColor;

const vec3 INSIDE = vec3(0.04, 0.05, 0.08);
const float FAR = 1e9;
const float DERIVATIVE_REBASE_LIMIT = 1e30;
const float DERIVATIVE_EXPONENT_STEP = 40.0;
// Above this zoom, anchor + dc loses the fractional detail the analytic test needs.
const float ANALYTIC_MAX_ZOOM = 1e4;

vec2 fetchOrbitPoint(int index) {
    int rowWidth = textureSize(uRefOrbit, 0).x;
    return texelFetch(uRefOrbit, ivec2(index % rowWidth, index / rowWidth), 0).rg;
}

vec2 multiplyComplex(vec2 left, vec2 right) {
    return vec2(left.x * right.x - left.y * right.y, left.x * right.y + left.y * right.x);
}

bool isInAnalyticSet(vec2 c) {
    float c2 = dot(c, c);
    if (256.0 * c2 * c2 - 96.0 * c2 + 32.0 * c.x - 3.0 < 0.0) {
        return true;
    }
    return 16.0 * (c2 + 2.0 * c.x + 1.0) - 1.0 < 0.0;
}

// Returns (rgb, distance to the set boundary in pixels).
vec4 shade(vec2 dc, float pixel, float halfScale) {
    if (uViewZoom < ANALYTIC_MAX_ZOOM && isInAnalyticSet(fetchOrbitPoint(1) + dc)) {
        return vec4(INSIDE, FAR);
    }

    vec2 delta = vec2(0.0);
    vec2 z = vec2(0.0);
    vec2 derivative = vec2(0.0);
    float derivativeExponent = 0.0;
    int orbitIndex = 0;
    int iteration = 0;
    float magnitudeSquared = 0.0;
    bool escaped = false;

    for (int step = 0; step < uMaxIterations; step++) {
        // True derivative = mantissa * 2^exponent; rescaling avoids float32 overflow.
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
        if (magnitudeSquared > uBailout) {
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
        return vec4(INSIDE, FAR);
    }

    float smoothCount = float(iteration) + 4.0 - log2(log2(magnitudeSquared));
    float t = uColorDensity * log(1.0 + max(smoothCount, 0.0));
    vec3 color = 0.5 + 0.5 * cos(t + uPhase);

    // Distance estimate d = |z| ln|z| / |z'|, computed in log2 to stay stable at deep zoom.
    float radius = sqrt(magnitudeSquared);
    float log2Distance =
        log2(radius) +
        log2(log(radius)) -
        log2(length(derivative)) -
        derivativeExponent +
        log2(halfScale * uViewZoom);
    float distPx = exp2(min(log2Distance, 20.0));
    float edge = clamp(distPx / max(uEdgeWidth, 1e-6), 0.0, 1.0);

    return vec4(mix(INSIDE, color, pow(edge, uEdgeGamma)), distPx);
}

void main() {
    float halfScale = 0.5 * min(uTargetResolution.x, uTargetResolution.y);
    float pixel = 1.0 / (halfScale * uViewZoom);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uTargetResolution) / halfScale;
    vec2 origin = uViewCenter + scene / uViewZoom;

    vec4 centerSample = shade(origin, pixel, halfScale);
    vec3 color = centerSample.rgb;

    // Anti-aliasing only near the boundary, where aliasing actually shows.
    if (uAA > 1 && centerSample.a < uEdgeWidth + 1.0) {
        vec3 sum = vec3(0.0);
        for (int x = 0; x < uAA; x++) {
            for (int y = 0; y < uAA; y++) {
                vec2 offset = (vec2(x, y) + 0.5) / float(uAA) - 0.5;
                sum += shade(origin + offset * pixel, pixel, halfScale).rgb;
            }
        }
        color = sum / float(uAA * uAA);
    }

    fragColor = vec4(color, 1.0);
}
