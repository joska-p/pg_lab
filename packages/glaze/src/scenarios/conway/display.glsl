#version 300 es
precision highp float;

uniform sampler2D uState;
uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;

out vec4 fragColor;

void main() {
    // La grille reste carrée et centrée : elle occupe [-1, 1] sur le plus petit côté de l'écran.
    // La view déplace et zoome la scène affichée (uViewCenter / uViewZoom).
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
    vec2 world = uViewCenter + scene / uViewZoom;
    vec2 gridCoordinates = 0.5 * world + 0.5;

    bool inside =
        all(greaterThanEqual(gridCoordinates, vec2(0.0))) &&
            all(lessThanEqual(gridCoordinates, vec2(1.0)));

    ivec2 gridSize = textureSize(uState, 0);
    ivec2 cell = clamp(ivec2(gridCoordinates * vec2(gridSize)), ivec2(0), gridSize - 1);
    float alive = inside ? texelFetch(uState, cell, 0).r : 0.0;

    vec3 background = vec3(0.04, 0.05, 0.08);
    vec3 cellColor = vec3(0.55, 0.9, 0.75);
    vec3 color = mix(background, cellColor, step(0.5, alive));

    fragColor = vec4(color, 1.0);
}
