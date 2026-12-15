#version 300 es
precision highp float;
precision highp int;

// builtin
uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;

// custom
uniform int uIterBase; // itérations au zoom 1
uniform float uIterPerOctave; // itérations ajoutées quand le zoom double
uniform int uAA; // échantillons par axe
uniform float uBailout; // rayon d'échappement au carré (>= 4)
uniform float uColorDensity; // cycles de couleur
uniform vec3 uPhase; // déphasage R, V, B
uniform float uEdgeWidth; // largeur du bord sombre, en pixels
uniform float uEdgeGamma; // dureté de la transition

out vec4 fragColor;

const int ITER_CAP = 2000; // garde-fou pour le GPU
const vec3 INSIDE = vec3(0.04, 0.05, 0.08);
const float FAR = 1e9; // "distance" des points qui n'ont pas besoin d'AA

int maxIterations() {
    float octaves = max(log2(uViewZoom), 0.0);
    return min(uIterBase + int(uIterPerOctave * octaves), ITER_CAP);
}

// retourne (rgb, distance au bord de l'ensemble en pixels)
vec4 shade(vec2 c, float pixel, int maxIter) {
    // 1) test analytique : cardioïde principale et bulbe de période 2.
    //    Ces points sont à l'intérieur de l'ensemble : inutile d'itérer.
    float c2 = dot(c, c);
    if (256.0 * c2 * c2 - 96.0 * c2 + 32.0 * c.x - 3.0 < 0.0) return vec4(INSIDE, FAR);
    if (16.0 * (c2 + 2.0 * c.x + 1.0) - 1.0 < 0.0) return vec4(INSIDE, FAR);

    vec2 z = vec2(0.0);
    vec2 dz = vec2(0.0); // dérivée de z par rapport à c
    float x2 = 0.0; // z.x² et z.y² gardés d'une itération à l'autre
    float y2 = 0.0;

    for (int i = 0; i < maxIter; i++) {
        // on fige dz avant qu'il ne dépasse la capacité d'un float
        // (le compilateur en fait un simple select, pas un vrai saut)
        if (dot(dz, dz) < 1e30) {
            dz = 2.0 * vec2(z.x * dz.x - z.y * dz.y, z.x * dz.y + z.y * dz.x) + vec2(1.0, 0.0);
        }

        // 2) z² + c en réutilisant x2 / y2 : 3 multiplications au lieu de 5
        z.y = 2.0 * z.x * z.y + c.y;
        z.x = x2 - y2 + c.x;
        x2 = z.x * z.x;
        y2 = z.y * z.y;

        float m2 = x2 + y2;
        if (m2 > uBailout) {
            float smoothCount = float(i + 1) - log2(log2(m2)) + 4.0;
            float t = uColorDensity * log(1.0 + max(smoothCount, 0.0));
            vec3 color = 0.5 + 0.5 * cos(t + uPhase);

            float dist = 0.5 * sqrt(m2 / dot(dz, dz)) * log(m2);
            float distPx = dist / pixel;
            float edge = clamp(distPx / max(uEdgeWidth, 1e-6), 0.0, 1.0);
            return vec4(mix(INSIDE, color, pow(edge, uEdgeGamma)), distPx);
        }
    }
    return vec4(INSIDE, FAR);
}

void main() {
    int maxIter = maxIterations();
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    float pixel = 1.0 / (halfScale * uViewZoom); // taille d'un pixel dans le plan complexe
    vec2 origin = uViewCenter + (gl_FragCoord.xy - 0.5 * uResolution) * pixel;

    // 3) un seul échantillon d'abord
    vec4 s = shade(origin, pixel, maxIter);
    vec3 color = s.rgb;

    // 4) AA seulement dans la bande proche du bord (là où ça aliase vraiment).
    //    Loin du bord les couleurs sont lisses ; à l'intérieur, tout est INSIDE.
    if (uAA > 1 && s.a < uEdgeWidth + 1.0) {
        vec3 sum = vec3(0.0);
        for (int x = 0; x < uAA; x++) {
            for (int y = 0; y < uAA; y++) {
                vec2 offset = (vec2(x, y) + 0.5) / float(uAA) - 0.5;
                sum += shade(origin + offset * pixel, pixel, maxIter).rgb;
            }
        }
        color = sum / float(uAA * uAA);
    }

    fragColor = vec4(color, 1.0);
}
