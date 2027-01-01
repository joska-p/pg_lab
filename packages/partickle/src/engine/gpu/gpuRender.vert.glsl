#version 300 es
precision highp float;

in vec2 a_corner;
in vec4 a_state;
in vec4 a_meta;

uniform vec2 u_resolution;
uniform float u_startRadius;
uniform float u_endRadius;
uniform float u_peakAlpha;
uniform sampler2D u_gradient;

out vec2 v_corner;
out vec4 v_color;

void main() {
    float age = a_meta.x;
    float lifetime = a_meta.y;
    bool isPersistent = lifetime < 0.0;
    bool alive = lifetime != 0.0 && (isPersistent || (age >= 0.0 && age < lifetime));
    float t = alive
            ? (isPersistent ? 0.5 : clamp(age / max(lifetime, 0.0001), 0.0, 1.0))
            : 1.0;
    float alpha = alive ? sin(t * 3.14159265) * u_peakAlpha : 0.0;
    float radius = alive ? mix(u_startRadius, u_endRadius, t) : 0.0;
    vec3 color = textureLod(u_gradient, vec2(t, 0.5), 0.0).rgb;

    vec2 center = vec2(
            a_state.x / u_resolution.x * 2.0 - 1.0,
            1.0 - a_state.y / u_resolution.y * 2.0
        );
    vec2 offset = a_corner * radius
            * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);

    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = vec4(color, alpha);
}
