#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uViewCenter;
uniform float uViewZoom;
uniform sampler2D uState;
uniform float uShowGrid;

out vec4 fragColor;

void main() {
    if (uShowGrid <= 0.5) {
        fragColor = vec4(0.0);
        return;
    }

    vec2 gridSize = vec2(textureSize(uState, 0));
    vec2 cellSizePx = min(uResolution.x, uResolution.y) * uViewZoom / gridSize;
    float fade = smoothstep(1.5, 3.0, min(cellSizePx.x, cellSizePx.y));
    if (fade <= 0.0) {
        fragColor = vec4(0.0);
        return;
    }

    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
    vec2 world = uViewCenter + scene / uViewZoom;
    vec2 gridCoordinates = 0.5 * world + 0.5;
    vec2 cellPosition = gridCoordinates * gridSize;

    // Expand bounds by half a pixel so perimeter grid lines render at full 1 px width.
    vec2 margin = 0.5 / cellSizePx;
    bool inside =
        all(greaterThanEqual(cellPosition, -margin)) &&
            all(lessThan(cellPosition, gridSize + margin));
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
