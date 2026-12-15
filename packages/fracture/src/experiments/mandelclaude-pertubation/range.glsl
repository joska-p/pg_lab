#version 300 es
precision highp float;
precision highp sampler2D;

// Range reduction -> 'range' resource (1x1 RGBA32F): [min, max] of the smoothed
// count over exterior pixels (r >= 0 only; r < 0 is the interior sentinel and
// never enters the statistics). Samples a regular G x G grid of the field,
// which is enough for colour statistics. An empty or uniform sample falls
// back to [0, 1] so the span downstream stays positive.
uniform sampler2D uField;
out vec4 fragColor;

const int G = 64;

void main() {
    vec2 size = vec2(textureSize(uField, 0));
    float mn = 1e30;
    float mx = -1e30;
    for (int j = 0; j < G; j++) {
        for (int i = 0; i < G; i++) {
            ivec2 p = ivec2((vec2(float(i), float(j)) + 0.5) / float(G) * size);
            float s = texelFetch(uField, p, 0).r;
            if (s >= 0.0) {
                mn = min(mn, s);
                mx = max(mx, s);
            }
        }
    }
    if (!(mx > mn)) { mn = 0.0; mx = 1.0; } // empty or uniform image
    fragColor = vec4(mn, mx, 0.0, 1.0);
}
