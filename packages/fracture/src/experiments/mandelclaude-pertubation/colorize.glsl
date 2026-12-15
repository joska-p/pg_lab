#version 300 es
precision highp float;
precision highp sampler2D;

// Dernière passe : histogram coloring + habillage par distance estimation.
uniform sampler2D uField; // RGBA32F : r = compte lissé (-1 = intérieur), g = distance en px
uniform sampler2D uCdf;   // R32F BINS x 1
uniform sampler2D uRange; // RG32F 1x1 : [min, max]
out vec4 fragColor;

// Réglages d'identité visuelle (à exposer en uniforms si ta lib le permet)
const float CYCLES     = 3.0;  // tours de palette sur tout l'histogramme
const float EDGE_WIDTH = 1.5;  // largeur (px) de l'assombrissement du bord
const float GLOW       = 0.6;  // halo autour de l'ensemble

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

// Texel i = borne haute du bin i -> on interpole à x = u·BINS - 1 (avec cdf(-1) = 0).
float cdf(float s) {
    vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
    int bins = textureSize(uCdf, 0).x;
    float u = clamp((s - range.x) / (range.y - range.x), 0.0, 1.0);
    float x = u * float(bins) - 1.0;
    int i = int(floor(x));
    return mix(cdfAt(i, bins - 1), cdfAt(i + 1, bins - 1), x - float(i));
}

void main() {
    vec4 data = texelFetch(uField, ivec2(gl_FragCoord.xy), 0);

    if (data.r < 0.0) { // intérieur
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
