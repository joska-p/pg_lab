#version 300 es
precision highp float;

uniform sampler2D uState;
uniform vec2 uGridDims;

out vec4 fragColor;

float cellAt(vec2 offset) {
    vec2 coordinates = (gl_FragCoord.xy + offset) / uGridDims;
    return texture(uState, coordinates).r;
}

void main() {
    ivec2 cell = ivec2(gl_FragCoord.xy);
    float neighbours =
        cellAt(vec2(-1.0, -1.0)) + cellAt(vec2(0.0, -1.0)) + cellAt(vec2(1.0, -1.0)) +
            cellAt(vec2(-1.0, 0.0)) + cellAt(vec2(1.0, 0.0)) +
            cellAt(vec2(-1.0, 1.0)) + cellAt(vec2(0.0, 1.0)) + cellAt(vec2(1.0, 1.0));

    bool alive = cellAt(vec2(0.0)) > 0.5;
    bool survives = alive && (abs(neighbours - 2.0) < 0.5 || abs(neighbours - 3.0) < 0.5);
    bool born = !alive && abs(neighbours - 3.0) < 0.5;
    float next = (survives || born) ? 1.0 : 0.0;

    fragColor = vec4(vec3(next), 1.0);
}
