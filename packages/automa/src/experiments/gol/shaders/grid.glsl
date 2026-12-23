#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;
uniform vec2 uGridDims; // [cols, rows]
uniform vec2 uCellSize; // taille physique d'une cellule en px
uniform float uShowGrid;

out vec4 fragColor;

void main() {
    if (uShowGrid <= 0.5) {
        fragColor = vec4(0.0);
        return;
    }

    // Taille apparente d'une cellule à l'écran (en px physiques)
    vec2 cellSizePx = uCellSize * uViewZoom;
    float fade = smoothstep(1.5, 3.0, min(cellSizePx.x, cellSizePx.y));
    if (fade <= 0.0) {
        fragColor = vec4(0.0);
        return;
    }

    // Espace monde via la view (pan/zoom conservés)
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
    vec2 world = uViewCenter + scene / uViewZoom;
    vec2 worldPx = world * halfScale;
    vec2 cellPosition = worldPx / uCellSize + 0.5 * uGridDims;

    // Bornes : on dessine uniquement a l'interieur de la grille
    vec2 margin = 0.5 / cellSizePx;
    bool inside =
        all(greaterThanEqual(cellPosition, -margin)) &&
            all(lessThan(cellPosition, uGridDims + margin));
    if (!inside) {
        fragColor = vec4(0.0);
        return;
    }

    vec2 offsetPx = (cellPosition - floor(cellPosition + 0.5)) * cellSizePx;
    bool onLineX = offsetPx.x >= -0.5 && offsetPx.x < 0.5;
    bool onLineY = offsetPx.y >= -0.5 && offsetPx.y < 0.5;
    if (!onLineX && !onLineY) {
        fragColor = vec4(0.0);
        return;
    }

    fragColor = vec4(0.22, 0.34, 0.42, fade);
}
