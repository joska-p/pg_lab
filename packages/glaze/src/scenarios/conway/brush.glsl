#version 300 es
precision highp float;

uniform sampler2D uState;
uniform float uBrushRadius;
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

    // The brush covers the segment traveled since the previous frame, keeping strokes continuous
    // even at low frame rates. uBrushRadius is in cells; scene coordinates span [-1, 1].
    vec2 gridSize = vec2(textureSize(uState, 0));
    vec2 world = 2.0 * gl_FragCoord.xy / gridSize - 1.0;
    float brushRadius = uBrushRadius * 2.0 / gridSize.x;

    // Pointer positions are supplied in scene coordinates, independent of the view. Apply the
    // same view transform as the display pass to bring them into grid space.
    vec2 pointer = uViewCenter + uPointerPosition / uViewZoom;
    vec2 previousPointer = uViewCenter + uPointerPreviousPosition / uViewZoom;

    bool paints =
        uPointerPressed > 0.5 &&
            distanceToSegment(world, previousPointer, pointer) < brushRadius;

    float next = paints ? (uBrushErase > 0.5 ? 0.0 : 1.0) : alive;
    fragColor = vec4(vec3(next), 1.0);
}
