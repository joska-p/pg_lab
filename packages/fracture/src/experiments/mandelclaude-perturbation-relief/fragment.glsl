#version 300 es
precision highp float;
precision highp sampler2D;

uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;

uniform sampler2D uRefOrbit;
uniform int uRefLength;
uniform int uMaxIterations;

out vec4 fragColor;

const float ESCAPE_RADIUS_SQUARED = 65536.0;
const float DERIVATIVE_REBASE_LIMIT = 1e30;
const float DERIVATIVE_SCALE = 9.094947e-13; // 2^-40
const float DERIVATIVE_EXPONENT_STEP = 40.0;

vec2 fetchOrbitPoint(int index) {
    int rowWidth = textureSize(uRefOrbit, 0).x;
    return texelFetch(uRefOrbit, ivec2(index % rowWidth, index / rowWidth), 0).rg;
}

vec2 multiplyComplex(vec2 left, vec2 right) {
    return vec2(left.x * right.x - left.y * right.y, left.x * right.y + left.y * right.x);
}

vec3 reliefPalette(float t) {
    vec3 center = vec3(0.50, 0.46, 0.48);
    vec3 amplitude = vec3(0.48, 0.44, 0.38);
    vec3 frequency = vec3(1.00, 1.00, 0.82);
    vec3 phase = vec3(0.82, 0.12, 0.28);
    return center + amplitude * cos(6.2831853 * (frequency * t + phase));
}

void main() {
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
    vec2 dc = uViewCenter + scene / uViewZoom;

    vec2 delta = vec2(0.0);
    vec2 z = vec2(0.0);
    vec2 derivative = vec2(0.0);
    float derivativeExponent = 0.0;
    int orbitIndex = 0;
    int iteration = 0;
    bool escaped = false;

    for (int step = 0; step < uMaxIterations; step++) {
        // True derivative = mantissa * 2^exponent; rescaling prevents float32 overflow.
        derivative =
            2.0 * multiplyComplex(z, derivative) + vec2(exp2(-derivativeExponent), 0.0);
        if (dot(derivative, derivative) > DERIVATIVE_REBASE_LIMIT) {
            derivative *= DERIVATIVE_SCALE;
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

        float magnitudeSquared = dot(z, z);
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
        fragColor = vec4(0.035, 0.045, 0.075, 1.0);
        return;
    }

    float magnitudeSquared = dot(z, z);
    float smoothIteration = float(iteration) + 2.0 - log2(log2(magnitudeSquared));

    float radius = sqrt(magnitudeSquared);
    float log2Distance =
        log2(0.5 * radius * log(radius)) -
        log2(length(derivative)) -
        derivativeExponent +
        log2(halfScale * uViewZoom);
    float distancePx = exp2(min(log2Distance, 20.0));

    float tone = log2(1.0 + smoothIteration) * 0.85;
    float body = 1.0 - exp(-distancePx / 80.0);
    float ridge = exp(-distancePx / 28.0);

    vec3 color = reliefPalette(tone) * (0.18 + 0.82 * body);
    color += reliefPalette(tone + 0.18) * ridge * 0.32;
    fragColor = vec4(color, 1.0);
}
