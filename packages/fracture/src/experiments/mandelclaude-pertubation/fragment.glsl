#version 300 es
precision highp float;
// Par défaut sampler2D est en lowp dans un fragment shader : on force highp pour lire les floats 32 bits.
precision highp sampler2D;

// Size of this pass's target (the field resource), supplied per pass by the runtime: the
// projection follows the viewport bound for the target, never the canvas size, so it stays
// correct whenever a target size differs from the drawing buffer.
uniform vec2 uTargetResolution;
// Décalage du centre de la vue par rapport à l'ancre BigInt (donc petit et précis en float).
uniform vec2 uViewCenter;
uniform float uViewZoom;

// Reference orbit Z_n computed in BigInt on the CPU, RG32F, laid out in rows of the texture's actual width.
uniform sampler2D uRefOrbit;
uniform int uRefLength; // nombre de points valides dans l'orbite (n + 1)
uniform int uMaxIterations;

// PASSE 1 : on ne colorie plus ici, on écrit des données dans une cible RGBA32F.
//   r = compte d'itérations lissé (-1.0 si le point est dans l'ensemble)
//   g = distance estimée au bord de l'ensemble, exprimée en PIXELS
out vec4 fragColor;

// Rayon d'échappement 256 (au carré) : bien plus grand que 2, ce qui lisse
// le compte d'itérations et stabilise l'estimation de distance.
const float BAILOUT2 = 65536.0;

vec2 ref(int n) {
    // Derived from the uploaded texture width: no duplicated constant can drift apart.
    int texW = textureSize(uRefOrbit, 0).x;
    return texelFetch(uRefOrbit, ivec2(n % texW, n / texW), 0).rg;
}

vec2 cmul(vec2 a, vec2 b) {
    return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

void main() {
    float halfScale = 0.5 * min(uTargetResolution.x, uTargetResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uTargetResolution) / halfScale;

    // c = C_ancre + dc, avec dc petit : seule cette différence est calculée en float.
    vec2 dc = uViewCenter + scene / uViewZoom;

    vec2 dz = vec2(0.0); // écart δ entre l'orbite du pixel et l'orbite de référence
    vec2 z = vec2(0.0);  // orbite complète du pixel : Z_n + δ_n
    int n = 0;           // index courant dans l'orbite de référence
    int iteration = 0;
    bool escaped = false;

    // Dérivée dz/dc de l'orbite complète, pour l'estimation de distance.
    // Elle croît de façon exponentielle : on la stocke "mantisse + exposant"
    // (der_vraie = der * 2^derExp) pour ne jamais déborder des float 32 bits,
    // même très profond dans le zoom.
    vec2 der = vec2(0.0);
    float derExp = 0.0;

    for (int i = 0; i < uMaxIterations; i++) {
        // z'_{n+1} = 2·z_n·z'_n + 1   (le "+1" est mis à l'échelle de la mantisse)
        der = 2.0 * cmul(z, der) + vec2(exp2(-derExp), 0.0);
        if (dot(der, der) > 1e30) {
            der *= 9.094947e-13; // 2^-40
            derExp += 40.0;
        }

        // δ_{n+1} = 2·Z_n·δ_n + δ_n² + dc
        dz = 2.0 * cmul(ref(n), dz) + cmul(dz, dz) + dc;
        n++;
        iteration++;
        z = ref(n) + dz;

        float zz = dot(z, z);
        if (zz > BAILOUT2) {
            escaped = true;
            break;
        }

        // Rebasing : si l'orbite du pixel devient plus petite que l'écart, ou si la référence
        // est épuisée, on repart de la référence au début avec δ = z.
        // (z et der décrivent l'orbite complète : le rebasing ne les modifie pas.)
        if (zz < dot(dz, dz) || n >= uRefLength - 1) {
            dz = z;
            n = 0;
        }
    }

    if (!escaped) {
        fragColor = vec4(-1.0, 0.0, 0.0, 1.0);
        return;
    }

    float zz = dot(z, z);
    float smoothCount = float(iteration) + 2.0 - log2(log2(zz));

    // Estimation de distance : d = 0.5·|z|·ln|z| / |z'|  (unités du plan complexe).
    // Calculée en log2 pour rester stable quelle que soit l'échelle, puis
    // convertie en pixels : 1 pixel = 1 / (halfScale · zoom) unités du plan.
    float zlen = sqrt(zz);
    float log2d = log2(0.5 * zlen * log(zlen)) - log2(length(der)) - derExp;
    float log2dPx = log2d + log2(halfScale * uViewZoom);
    float distPx = exp2(min(log2dPx, 20.0));

    fragColor = vec4(smoothCount, distPx, 0.0, 1.0);
}
