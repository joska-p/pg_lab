#version 300 es
precision highp float;
precision highp sampler2D;

// Final pass (#63): histogram coloring from the CDF plus distance-based edge
// shading, with a dark interior. Display scaling only: the field texture
// itself is never clamped or modified here.
uniform sampler2D uField; // RGBA32F canvas-matched: r = smoothed count (-1 = interior), g = distance in px
uniform sampler2D uRange; // RGBA32F 1x1: [min, max] of exterior smoothed counts
uniform sampler2D uCdf;   // RGBA16F BINS x 1: cumulative fraction per bin
out vec4 fragColor;

const float CYCLES = 3.0;     // Palette turns across the whole histogram.
const float EDGE_WIDTH = 1.5; // Width (px) of the edge darkening.
const float GLOW = 0.6;       // Halo around the set.

vec3 palette(float t) {
    const vec3 a = vec3(0.50, 0.45, 0.50);
    const vec3 b = vec3(0.50, 0.45, 0.40);
    const vec3 c = vec3(1.00, 1.00, 0.80);
    const vec3 d = vec3(0.85, 0.10, 0.25);
    return a + b * cos(6.28318 * (c * t + d));
}

float cdfAt(int i, int last) {
    return i < 0 ? 0.0 : texelFetch(uCdf, ivec2(min(i, last), 0), 0).r;
}

// Texel i = upper bound of bin i -> interpolate at x = u*BINS - 1 (with cdf(-1) = 0).
// A degenerate or non-finite range yields an all-zero CDF (see cdf.glsl): return
// 0 directly instead of normalizing by a zero or infinite span.
float cdf(float s) {
    vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
    float span = range.y - range.x;
    if (!(span > 0.0) || isinf(span)) {
        return 0.0;
    }
    int bins = textureSize(uCdf, 0).x;
    float u = clamp((s - range.x) / span, 0.0, 1.0);
    float x = u * float(bins) - 1.0;
    int i = int(floor(x));
    return mix(cdfAt(i, bins - 1), cdfAt(i + 1, bins - 1), x - float(i));
}

void main() {
    vec4 data = texelFetch(uField, ivec2(gl_FragCoord.xy), 0);

    if (data.r < 0.0) { // Interior.
        fragColor = vec4(0.04, 0.05, 0.08, 1.0);
        return;
    }

    float distPx = data.g;
    float h = cdf(data.r);
    vec3 color = palette(h * CYCLES);

    color *= pow(clamp(distPx / EDGE_WIDTH, 0.0, 1.0), 0.5);
    color += GLOW * exp(-distPx / 30.0) * palette(h * CYCLES + 0.15) * 0.35;

    fragColor = vec4(color, 1.0);
}
