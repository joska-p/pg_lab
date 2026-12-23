#version 300 es
precision highp float;

uniform sampler2D uState;
uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;
uniform vec2 uGridDims; // [cols, rows]
uniform vec2 uCellSize; // taille physique d'une cellule en px

out vec4 fragColor;

void main() {
    // Espace scène normalisé [-1, 1] sur le petit côté pour conserver le pan/zoom.
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
    vec2 world = uViewCenter + scene / uViewZoom;

    // Position en pixels monde (à zoom = 1), centrée sur la grille.
    vec2 worldPx = world * halfScale;

    // Index de la cellule courante (en texels de la texture state)
    vec2 cell = floor(worldPx / uCellSize + 0.5 * uGridDims);

    // Hors de la grille -> transparent
    if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, uGridDims))) {
        fragColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Échantillonnage de l'état
    ivec2 icell = ivec2(cell);
    float alive = texelFetch(uState, icell, 0).r;

    vec3 background = vec3(0.04, 0.05, 0.08);
    vec3 cellColor = vec3(0.55, 0.9, 0.75);
    vec3 color = mix(background, cellColor, step(0.5, alive));

    fragColor = vec4(color, 1.0);
}
