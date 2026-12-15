#version 300 es
precision highp float;
precision highp sampler2D;

// Histogramme cumulé -> ressource 'cdf' (BINS x 1, R32F).
// Le texel i vaut la fraction des pixels dont le compte lissé est <= borne haute du bin i.
// Pas besoin de passe de cumul : chaque texel compte directement "tout ce qui est en dessous".
uniform sampler2D uField;
uniform sampler2D uRange;
out vec4 fragColor;

const int G = 64;
const float BINS = 256.0; // doit correspondre à la largeur de la ressource 'cdf'

void main() {
    vec2 range = texelFetch(uRange, ivec2(0), 0).rg;
    float threshold = range.x + (floor(gl_FragCoord.x) + 1.0) / BINS * (range.y - range.x);

    vec2 size = vec2(textureSize(uField, 0));
    float below = 0.0;
    float total = 0.0;
    for (int j = 0; j < G; j++) {
        for (int i = 0; i < G; i++) {
            ivec2 p = ivec2((vec2(float(i), float(j)) + 0.5) / float(G) * size);
            float s = texelFetch(uField, p, 0).r;
            if (s >= 0.0) {
                total += 1.0;
                below += step(s, threshold);
            }
        }
    }
    fragColor = vec4(total > 0.0 ? below / total : 0.0, 0.0, 0.0, 1.0);
}
