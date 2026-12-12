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

int maxIterations() {
    float octaves = max(log2(uViewZoom), 0.0);
    return min(uIterBase + int(uIterPerOctave * octaves), ITER_CAP);
}

vec3 shade(vec2 fragCoord, int maxIter) {
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 c = uViewCenter + (fragCoord - 0.5 * uResolution) / halfScale / uViewZoom;
    float pixel = 1.0 / (halfScale * uViewZoom);

    vec2 z = vec2(0.0);
    vec2 dz = vec2(0.0); // dérivée de z par rapport à c

    for (int i = 0; i < maxIter; i++) {
        // on fige dz avant qu'il ne dépasse la capacité d'un float
        if (dot(dz, dz) < 1e30) {
            dz = 2.0 * vec2(z.x * dz.x - z.y * dz.y, z.x * dz.y + z.y * dz.x) + vec2(1.0, 0.0);
        }
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;

        float m2 = dot(z, z);
        if (m2 > uBailout) {
            float smoothCount = float(i + 1) - log2(log2(m2)) + 4.0;
            float t = uColorDensity * log(1.0 + max(smoothCount, 0.0));
            vec3 color = 0.5 + 0.5 * cos(t + uPhase);

            float dist = 0.5 * sqrt(m2 / dot(dz, dz)) * log(m2);
            float edge = clamp(dist / (pixel * uEdgeWidth), 0.0, 1.0);
            return mix(INSIDE, color, pow(edge, uEdgeGamma));
        }
    }
    return INSIDE;
}

void main() {
    int maxIter = maxIterations();
    vec3 sum = vec3(0.0);

    for (int x = 0; x < uAA; x++) {
        for (int y = 0; y < uAA; y++) {
            vec2 offset = (vec2(x, y) + 0.5) / float(uAA) - 0.5;
            sum += shade(gl_FragCoord.xy + offset, maxIter);
        }
    }
    fragColor = vec4(sum / float(uAA * uAA), 1.0);
}
