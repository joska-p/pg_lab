#version 300 es
precision highp float;

uniform sampler2D uState;
uniform vec2 uResolution;
uniform vec2 uGridDims;
uniform vec2 uCellSize;
uniform float uBrushRadius; // rayon du pinceau, en cellules
uniform float uBrushErase;
uniform vec2 uPointerPosition;
uniform vec2 uPointerPreviousPosition;
uniform float uPointerPressed;
uniform vec2 uViewCenter;
uniform float uViewZoom;

out vec4 fragColor;

float distanceToSegment(vec2 point, vec2 start, vec2 end) {
    vec2 segment = end - start;
    float segmentLengthSquared = dot(segment, segment);
    float projection = segmentLengthSquared > 0.0
        ? clamp(dot(point - start, segment) / segmentLengthSquared, 0.0, 1.0) : 0.0;
    return length(point - (start + projection * segment));
}

void main() {
    ivec2 cell = ivec2(gl_FragCoord.xy);
    float alive = texelFetch(uState, cell, 0).r;

    // Le pointeur est dans le repère scène ; on le ramène en coordonnées cellules.
    float halfScale = 0.5 * min(uResolution.x, uResolution.y);
    vec2 pointerWorld = uViewCenter + uPointerPosition / uViewZoom;
    vec2 previousPointerWorld = uViewCenter + uPointerPreviousPosition / uViewZoom;
    vec2 pointerCell = (pointerWorld * halfScale) / uCellSize + 0.5 * uGridDims;
    vec2 previousPointerCell = (previousPointerWorld * halfScale) / uCellSize + 0.5 * uGridDims;

    bool paints =
        uPointerPressed > 0.5 &&
            distanceToSegment(gl_FragCoord.xy, previousPointerCell, pointerCell) < uBrushRadius;

    float brushedValue = uBrushErase > 0.5 ? 0.0 : 1.0;
    fragColor = vec4(vec3(paints ? brushedValue : alive), 1.0);
}
