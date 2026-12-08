#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;

out vec4 fragColor;

vec2 repeatSpace(vec2 uv, float count) {
    return fract(uv * count) - 0.5;
}

vec3 cosinePalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
    return a + b * cos(6.28318 * (c * t + d));
}

void main() {
    vec2 uv = gl_FragCoord.xy / uResolution.xy - 0.5;
    vec2 uv0 = uv;
    vec3 finalColor = vec3(0.0);

    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.263, 0.416, 0.557);

    for (float i = 0.0; i < 3.0; i++) {
        uv = repeatSpace(uv, 1.5);

        float d_space = length(uv);
        d_space *= exp(-length(uv0));

        // 1/wave → thin bright peaks (neon glow)
        float wave = sin(d_space * 8.0 + uTime);
        wave = abs(wave);
        wave = 0.02 / wave;

        vec3 col = cosinePalette(length(uv0) + i * 0.4 + uTime * 0.4, a, b, c, d);

        finalColor += col * wave;
    }

    fragColor = vec4(finalColor, 1.0);
}
