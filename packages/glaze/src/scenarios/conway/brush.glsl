#version 300 es
precision highp float;

uniform sampler2D uState;
uniform vec2 uGridSize;
uniform float uBrushRadius; // rayon du pinceau, en cellules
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

    // Le pinceau couvre le segment parcouru depuis la frame précédente : même à cadence lente,
    // le trait reste continu au lieu de laisser des trous entre deux positions.
    // uBrushRadius est exprime en cellules ; la scene occupe [-1, 1], donc 1 cellule = 2 / uGridSize.
    vec2 world = 2.0 * gl_FragCoord.xy / uGridSize - 1.0;
    float brushRadius = uBrushRadius * 2.0 / uGridSize.x;

    // Le pointeur est fourni en coordonnees ecran, independantes de la view. On lui applique la
    // meme transformation que la passe display pour le ramener dans l'espace de la grille.
    vec2 pointer = uViewCenter + uPointerPosition / uViewZoom;
    vec2 previousPointer = uViewCenter + uPointerPreviousPosition / uViewZoom;

    bool paints =
        uPointerPressed > 0.5 &&
            distanceToSegment(world, previousPointer, pointer) < brushRadius;

    fragColor = vec4(vec3(paints ? 1.0 : alive), 1.0);
}
