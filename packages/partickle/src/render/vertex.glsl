#version 300 es
in vec2 a_corner;
in vec4 a_particle; // x, y, radius, unused
in vec4 a_color; // r, g, b, a in 0..1
uniform vec2 u_resolution; // CSS pixels
out vec2 v_corner;
out vec4 v_color;

void main() {
    vec2 center = vec2(
            a_particle.x / u_resolution.x * 2.0 - 1.0,
            1.0 - a_particle.y / u_resolution.y * 2.0
        );
    vec2 offset = a_corner * a_particle.z
            * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);
    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = a_color;
}
