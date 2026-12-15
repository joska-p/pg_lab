#version 300 es
precision highp float;
// Par défaut sampler2D est en lowp dans un fragment shader : on force highp pour lire les floats 32 bits.
precision highp sampler2D;

uniform vec2 uResolution;
// Décalage du centre de la vue par rapport à l'ancre BigInt (donc petit et précis en float).
uniform vec2 uViewCenter;
uniform float uViewZoom;

// Orbite de référence Z_n calculée en BigInt côté CPU, RG32F, rangée par lignes de la largeur réelle de la texture.
uniform sampler2D uRefOrbit;
uniform int uRefLength; // nombre de points valides dans l'orbite (n + 1)
uniform int uMaxIterations;

out vec4 fragColor;

vec2 ref(int n) {
    // Largeur dérivée de la texture uploadée : aucune constante dupliquée ne peut diverger.
    int texW = textureSize(uRefOrbit, 0).x;
    return texelFetch(uRefOrbit, ivec2(n % texW, n / texW), 0).rg;
}

vec2 cmul(vec2 a, vec2 b) {
    return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

void main() {
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;

    // c = C_ancre + dc, avec dc petit : seule cette différence est calculée en float.
    vec2 dc = uViewCenter + scene / uViewZoom;

    vec2 dz = vec2(0.0); // écart δ entre l'orbite du pixel et l'orbite de référence
    vec2 z = vec2(0.0);
    int n = 0; // index courant dans l'orbite de référence
    int iteration = 0;
    bool escaped = false;

    for (int i = 0; i < uMaxIterations; i++) {
        // δ_{n+1} = 2·Z_n·δ_n + δ_n² + dc
        dz = 2.0 * cmul(ref(n), dz) + cmul(dz, dz) + dc;
        n++;
        iteration++;
        z = ref(n) + dz;

        float zz = dot(z, z);
        if (zz > 4.0) {
            escaped = true;
            break;
        }

        // Rebasing : si l'orbite du pixel devient plus petite que l'écart, ou si la référence
        // est épuisée, on repart de la référence au début avec δ = z.
        if (zz < dot(dz, dz) || n >= uRefLength - 1) {
            dz = z;
            n = 0;
        }
    }

    if (!escaped) {
        fragColor = vec4(0.04, 0.05, 0.08, 1.0);
        return;
    }

    float smoothCount = float(iteration) - log2(log2(dot(z, z))) + 4.0;
    float t = smoothCount * 0.08;
    vec3 color = 0.5 + 0.5 * cos(t + vec3(0.0, 0.7, 1.4));
    fragColor = vec4(color, 1.0);
}
