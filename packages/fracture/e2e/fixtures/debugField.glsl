#version 300 es
precision highp float;
precision highp sampler2D;

// E2E fixture (#61): debug view drawing the raw field channels so the data pass
// can be checked directly. Only the E4 harnesses render it: the colorize pass
// replaced it in the Experiment pipeline (#63). The interior sentinel (r < 0)
// is drawn dark; exterior pixels cycle through a cosine palette by smoothed
// count, shaded by the pixel-distance channel (a saturating ratio, never a
// hard clamp) so both channels stay visible. This is display scaling only:
// the field texture itself is never clamped, and the magnitudes are proven by
// float readback in the E4 harness, not by this view.

uniform sampler2D uField; // RGBA32F canvas-matched: r = smoothed count (-1 = interior), g = distance in px
out vec4 fragColor;

void main() {
    vec4 field = texelFetch(uField, ivec2(gl_FragCoord.xy), 0);

    if (field.r < 0.0) {
        fragColor = vec4(0.02, 0.03, 0.10, 1.0);
        return;
    }

    float t = field.r * 0.08;
    vec3 color = 0.5 + 0.5 * cos(6.28318 * t + vec3(0.0, 0.7, 1.4));
    float edgeShade = field.g / (field.g + 4.0);
    color *= 0.25 + 0.75 * edgeShade;

    fragColor = vec4(color, 1.0);
}
