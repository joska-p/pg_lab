#version 300 es
precision highp float;

uniform sampler2D uState;

out vec4 fragColor;

void main() {
    // This 128² torus starts with a mirrored R-pentomino, equivalent by symmetry; its gliders
    // wrap around the edges and re-enter as the pattern evolves toward stability.
    vec2 pattern[5] = vec2[5](
            vec2(0.0, 0.0),
            vec2(1.0, 0.0),
            vec2(-1.0, 1.0),
            vec2(0.0, 1.0),
            vec2(0.0, 2.0)
        );

    vec2 origin = floor(0.5 * vec2(textureSize(uState, 0)));
    vec2 cell = floor(gl_FragCoord.xy) - origin;
    float alive = 0.0;

    for (int index = 0; index < 5; index++) {
        if (all(equal(cell, pattern[index]))) {
            alive = 1.0;
        }
    }

    fragColor = vec4(vec3(alive), 1.0);
}
