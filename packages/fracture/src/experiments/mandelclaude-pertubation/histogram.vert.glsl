#version 300 es
precision highp float;
precision highp sampler2D;

uniform vec2 uTargetResolution;
uniform sampler2D uField;
uniform sampler2D uRange;

void main() {
    gl_PointSize = 1.0;

    ivec2 size = textureSize(uField, 0);
    ivec2 pixel = ivec2(gl_VertexID % size.x, gl_VertexID / size.x);
    float count = texelFetch(uField, pixel, 0).r;
    vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
    float span = range.y - range.x;
    bool hasValidRange =
        span > 0.0 && !isnan(range.x) && !isnan(range.y) && !isinf(range.x) && !isinf(range.y);
    if (!(count >= 0.0) || !hasValidRange) {
        // Clip the point instead of letting an interior texel contribute a count.
        gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
        return;
    }

    int binCount = int(uTargetResolution.x);
    float normalized = clamp((count - range.x) / span, 0.0, 1.0);
    // Bin i contains values <= min + (i + 1) / BINS * span. In particular,
    // the minimum belongs to bin 0 and the maximum to the last bin.
    int bin = clamp(int(ceil(normalized * float(binCount))) - 1, 0, binCount - 1);
    float x = (float(bin) + 0.5) / float(binCount) * 2.0 - 1.0;
    gl_Position = vec4(x, 0.0, 0.0, 1.0);
}
