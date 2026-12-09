#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;

// Motif : index doit correspondre à `./patterns.ts` (PATTERN_ENTRIES) :
//   0 = rosette (tour à rose), 1 = clous de Paris, 2 = soleil
uniform float uPattern;
// Profondeur de la gravure (0 = métal nu)
uniform float uDepth;
// Fréquence spatiale du motif
uniform float uFrequency;
// Torsion appliquée aux rayons du soleil
uniform float uTwist;
// Force du reflet métallique anisotropique
uniform float uAnisotropy;
// Couche d'émail flinqué (0 = aucun)
uniform float uFlinque;
// Teinte de l'émail, 0..1 tour de roue des couleurs
uniform float uEnamelHue;

out vec4 fragColor;

const float TWO_PI = 6.283185307179586;

// --- OKLCH → sRGB (teinte de l'émail flinqué) ---
vec3 oklchToRgb(vec3 oklch) {
    float L = oklch.x;
    float C = oklch.y;
    float h = oklch.z;
    float a = C * cos(h);
    float b = C * sin(h);

    float l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    float m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    float s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    float l = l_ * l_ * l_;
    float m = m_ * m_ * m_;
    float s = s_ * s_ * s_;

    vec3 linearRgb;
    linearRgb.r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    linearRgb.g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    linearRgb.b = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

    vec3 lowPart = linearRgb * 12.92;
    vec3 highPart = 1.055 * pow(max(linearRgb, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    vec3 rgb = mix(highPart, lowPart, lessThanEqual(linearRgb, vec3(0.0031308)));

    return clamp(rgb, 0.0, 1.0);
}

// --- Motifs ---

// Rosace de tour à rose : le rayon est modulé par une came (sinusoïde de l'angle)
// avec une onde secondaire pour créer de l'interférence moiré.
float patternRosette(vec2 uv, float frequency, float time) {
    float r = length(uv);
    float theta = atan(uv.y, uv.x);
    float petals = 5.0 + frequency * 6.0;   // nombre de pétales de la came
    float phase = time * 0.12;              // rotation lente du tour

    float thetaTurned = theta + phase;
    float cam = 0.12 * sin(petals * thetaTurned);
    float wave = 0.04 * sin(r * 22.0 + thetaTurned * 3.0 + time);
    float rMod = r + cam + wave;

    // Sillons là où le rayon modulé croise un disque de référence.
    float grooves = 1.0 - smoothstep(0.0, 0.025, abs(fract(rMod * 9.0) - 0.5) - 0.49);
    return grooves;
}

// Clous de Paris : pyramides sur une grille carrée, rainurées aux jonctions.
float patternClousDeParis(vec2 uv, float frequency) {
    vec2 cell = fract(uv * frequency) - 0.5;
    float d = max(abs(cell.x), abs(cell.y));
    float pyramid = 1.0 - smoothstep(0.0, 0.5, d);

    float gx = abs(fract(uv.x * frequency) - 0.5) - 0.495;
    float gy = abs(fract(uv.y * frequency) - 0.5) - 0.495;
    float joints =
        1.0 - smoothstep(0.0, 0.03, gx) * (1.0 - smoothstep(0.0, 0.03, gy));

    return mix(pyramid, joints, 0.5);
}

// Soleil : rayons fins partant du centre, avec torsion logarithmique du tour.
float patternSoleil(vec2 uv, float frequency, float twist, float time) {
    float r = length(uv);
    float theta = atan(uv.y, uv.x);
    float twisted = theta + twist * log(r + 0.01) + time * 0.08;
    float rays = 10.0 + frequency * 8.0;
    float ray = cos(rays * twisted);
    float mask = 1.0 - smoothstep(0.0, 0.03, abs(ray) - 0.90);
    mask *= smoothstep(0.0, 0.4, r); // disparition douce vers le centre
    return mask;
}

// Hauteur de gravure [0..1] selon le motif sélectionné.
float heightmap(
    vec2 uv,
    float pattern,
    float frequency,
    float twist,
    float time
) {
    if (pattern < 0.5) {
        return patternRosette(uv, frequency, time);
    }
    if (pattern < 1.5) {
        return patternClousDeParis(uv, frequency);
    }
    return patternSoleil(uv, frequency, twist, time);
}

void main() {
    // Coordonnées centrées et corrigées du ratio d'aspect.
    // L'espace polaire (radius = length(uv), angle = atan(uv.y, uv.x)) est
    // utilisé à l'intérieur des motifs.
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / uResolution.y;

    // 1. Heightmap procédurale de la gravure.
    float height = heightmap(uv, uPattern, uFrequency, uTwist, uTime);
    float depth = height * uDepth;

    // 2. Normales de surface par dérivées d'écran (dFdx/dFdy).
    vec3 normal = normalize(vec3(-dFdx(depth), -dFdy(depth), 1.0));

    // 3. Éclairage.
    vec3 lightDir = normalize(vec3(0.35 * sin(uTime * 0.1), 0.6, 1.0));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfDir = normalize(lightDir + viewDir);

    float diffuse = max(dot(normal, lightDir), 0.0);

    // Reflet métallique anisotropique : étiré le long de la tangente au sillon,
    // c'est-à-dire perpendiculaire au gradient de hauteur.
    vec3 tangent = normalize(vec3(-dFdy(depth), dFdx(depth), 0.0));
    float specular = pow(max(dot(halfDir, tangent), 0.0), 12.0 + uAnisotropy * 180.0);

    // 4. Couleur métal de base.
    vec3 metal = vec3(0.72, 0.76, 0.80);
    vec3 color = metal * 0.15 + metal * diffuse * 0.75 + vec3(1.0) * specular * 0.55;

    // 5. Option "Flinqué" : émail coloré semi-transparent déposé dans les creux.
    if (uFlinque > 0.0) {
        vec3 enamel = oklchToRgb(vec3(0.60, 0.14, uEnamelHue * TWO_PI));
        color = mix(color, enamel, depth * uFlinque * 0.7);
    }

    fragColor = vec4(color, 1.0);
}
