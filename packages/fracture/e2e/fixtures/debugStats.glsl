#version 300 es
precision highp float;
precision highp sampler2D;

// E2E fixture (#62): statistics debug overlay, alpha-blended over the
// debug-field view. Only the E4 harness renders it: the colorize pass replaced
// both debug passes in the Experiment pipeline (#63).
// It paints only the bottom band of the screen (alpha 0 above the band).
// Left half: the CDF curve (x = bin, y = cumulative fraction of exterior
// counts). Right half: the range as two bars — the max bar always spans the
// half-width, the min bar is the min as a fraction of the max.
// Display scaling only: the range and CDF magnitudes are proven by float
// readback in the statistics E4 harness, not by this view.

uniform vec2 uTargetResolution;
uniform sampler2D uRange; // RGBA32F 1x1: [min, max] of exterior smoothed counts
uniform sampler2D uCdf;   // RGBA16F BINS x 1: cumulative fraction per bin
out vec4 fragColor;

const float BAND_FRACTION = 0.30;

void main() {
    vec2 uv = gl_FragCoord.xy / uTargetResolution;
    if (uv.y >= BAND_FRACTION) {
        fragColor = vec4(0.0);
        return;
    }
    float bandY = uv.y / BAND_FRACTION; // 0 at the bottom of the screen, 1 at the band top.
    vec3 color = vec3(0.03, 0.04, 0.07); // Opaque band background.

    if (uv.x < 0.5) {
        int bins = textureSize(uCdf, 0).x;
        int bin = min(int(uv.x * 2.0 * float(bins)), bins - 1);
        float value = texelFetch(uCdf, ivec2(bin, 0), 0).r;
        if (bandY <= value) {
            color = vec3(0.15, 0.75, 0.85);
        }
        if (abs(bandY - 0.5) < 0.01) {
            color = mix(color, vec3(1.0), 0.35);
        }
    } else {
        vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
        float localX = uv.x * 2.0 - 1.0;
        float minFraction = range.y > 0.0 ? clamp(range.x / range.y, 0.0, 1.0) : 0.0;
        bool inMinBar = bandY > 0.12 && bandY < 0.38;
        bool inMaxBar = bandY > 0.58 && bandY < 0.84;
        if (inMaxBar) {
            color = vec3(0.95, 0.55, 0.15);
        }
        if (inMinBar) {
            color = localX <= minFraction ? vec3(0.35, 0.85, 0.45) : vec3(0.18);
        }
    }

    if (uv.y > BAND_FRACTION - 0.004) {
        color = vec3(0.8);
    }
    fragColor = vec4(color, 1.0);
}
