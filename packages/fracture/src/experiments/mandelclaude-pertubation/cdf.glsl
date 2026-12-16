#version 300 es
precision highp float;
precision highp sampler2D;

// Prefix-sum the exact exterior histogram into a BINS x 1 RGBA16F CDF. Texel i
// is the fraction of exterior pixels in bins 0..i. The range uniform is also
// the validity guard: degenerate or non-finite bounds produce finite zeros.
uniform vec2 uTargetResolution;
uniform sampler2D uHistogram;
uniform sampler2D uRange;
out vec4 fragColor;

void main() {
    vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
    float span = range.y - range.x;
    if (!(span > 0.0) || isnan(range.x) || isnan(range.y) || isinf(range.x) || isinf(range.y)) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    int binCount = int(uTargetResolution.x);
    int bin = int(floor(gl_FragCoord.x));
    float below = 0.0;
    float total = 0.0;
    for (int index = 0; index < binCount; index++) {
        float count = texelFetch(uHistogram, ivec2(index, 0), 0).r;
        total += count;
        if (index <= bin) {
            below += count;
        }
    }
    fragColor = vec4(total > 0.0 ? below / total : 0.0, 0.0, 0.0, 1.0);
}
