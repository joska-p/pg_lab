#version 300 es
precision highp float;

flat in float count;
out vec4 fragColor;

void main() {
    // Negative counts are the interior sentinel; rejecting NaN as well keeps
    // one malformed texel from contaminating the whole MIN reduction.
    if (!(count >= 0.0)) {
        discard;
    }
    fragColor = vec4(count, -count, 0.0, 1.0);
}
