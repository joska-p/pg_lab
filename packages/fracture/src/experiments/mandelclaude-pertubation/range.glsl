#version 300 es
precision highp float;
precision highp sampler2D;

// Réduction -> ressource 'range' (1x1, RG32F) : [min, max] du compte lissé hors intérieur.
// On échantillonne une grille régulière G x G de 'field' (suffisant pour des statistiques).
uniform sampler2D uField;
out vec4 fragColor;

const int G = 64;

void main() {
    vec2 size = vec2(textureSize(uField, 0));
    float mn = 1e30;
    float mx = -1e30;
    for (int j = 0; j < G; j++) {
        for (int i = 0; i < G; i++) {
            ivec2 p = ivec2((vec2(float(i), float(j)) + 0.5) / float(G) * size);
            float s = texelFetch(uField, p, 0).r;
            if (s >= 0.0) {
                mn = min(mn, s);
                mx = max(mx, s);
            }
        }
    }
    if (!(mx > mn)) { mn = 0.0; mx = 1.0; } // image vide ou uniforme
    fragColor = vec4(mn, mx, 0.0, 1.0);
}
