#version 300 es
precision highp float;
precision highp sampler2D;

// Final range texel: [min, max] of every exterior smoothed count. The scatter
// pass stores [min, -max]; a positive second channel is the untouched identity,
// meaning that the field contained no exterior pixel.
uniform sampler2D uRangeAccumulation;
out vec4 fragColor;

void main() {
    vec2 reduction = texelFetch(uRangeAccumulation, ivec2(0), 0).rg;
    if (!(reduction.y <= 0.0)) {
        fragColor = vec4(0.0, 1.0, 0.0, 1.0);
        return;
    }

    // Preserve a uniform field's degenerate [x, x] range. The histogram and
    // CDF guard that case explicitly instead of inventing a non-zero span.
    fragColor = vec4(reduction.x, -reduction.y, 0.0, 1.0);
}
