#version 300 es
precision highp float;
precision highp sampler2D;

// Cumulative histogram -> 'cdf' resource (BINS x 1 RGBA16F, where BINS is this
// pass's target width, supplied as uTargetResolution): texel i is the fraction
// of exterior pixels whose smoothed count is <= the upper bound of bin i.
// Each texel counts everything below its own threshold directly, so no
// cumulative-sum pass is needed. Interior pixels (r < 0) are excluded from
// both the numerator and the total.
// A degenerate range (non-positive span, or a NaN/infinite bound) yields 0
// everywhere: the output stays finite and monotonic.
uniform vec2 uTargetResolution;
uniform sampler2D uField;
uniform sampler2D uRange;
out vec4 fragColor;

const int G = 64;

void main() {
    vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
    float span = range.y - range.x;
    if (!(span > 0.0) || isnan(range.x) || isnan(range.y) || isinf(range.x) || isinf(range.y)) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    float bins = uTargetResolution.x;
    float threshold = range.x + (floor(gl_FragCoord.x) + 1.0) / bins * span;

    vec2 size = vec2(textureSize(uField, 0));
    float below = 0.0;
    float total = 0.0;
    for (int j = 0; j < G; j++) {
        for (int i = 0; i < G; i++) {
            ivec2 p = ivec2((vec2(float(i), float(j)) + 0.5) / float(G) * size);
            float s = texelFetch(uField, p, 0).r;
            if (s >= 0.0) {
                total += 1.0;
                below += step(s, threshold);
            }
        }
    }
    fragColor = vec4(total > 0.0 ? below / total : 0.0, 0.0, 0.0, 1.0);
}
