#version 300 es
precision highp float;

in vec4 a_state;
in vec4 a_meta;

uniform float u_dt;
uniform vec2 u_resolution;
uniform float u_originY;
uniform float u_cycle;
uniform float u_gravity;
uniform float u_drag;
uniform float u_wind;
uniform float u_angle;
uniform float u_spread;
uniform vec2 u_speed;
uniform vec2 u_lifetime;
uniform float u_originSpreadX;

uniform float u_time;
uniform vec2 u_pointer;
uniform float u_pointerActive;
const int MAX_FORCE_SOURCES = 8;
uniform int u_forceCount;
uniform vec4 u_forceSources[MAX_FORCE_SOURCES];

out vec4 v_state;
out vec4 v_meta;

float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
}

void spawn(inout vec4 state, inout vec4 meta, float seed) {
    float angle = u_angle + (hash(seed + 17.0) - 0.5) * u_spread;
    float speed = mix(u_speed.x, u_speed.y, hash(seed + 41.0));
    float lifetime = mix(u_lifetime.x, u_lifetime.y, hash(seed + 73.0));

    state = vec4(
            u_resolution.x * 0.5 + (hash(seed + 1.0) - 0.5) * u_originSpreadX,
            u_resolution.y * u_originY,
            cos(angle) * speed,
            sin(angle) * speed
        );
    meta = vec4(0.0, lifetime, seed, 0.0);
}

vec2 fieldForce(vec2 p) {
    vec2 force = vec2(0.0);
    vec2 center = u_resolution * 0.5;

    for (int i = 0; i < MAX_FORCE_SOURCES; i++) {
        if (i >= u_forceCount) {
            break;
        }

        vec4 source = u_forceSources[i];
        int kind = int(source.x + 0.5);
        float strength = source.y;

        if (kind == 1) {
            vec2 d = p - center;
            float dist = length(d);
            float falloff = max(0.0, 1.0 - dist / max(source.z, 1.0));
            force += vec2(-d.y, d.x) * (strength * falloff * falloff / max(dist, 1.0));
        } else if (kind == 2) {
            float a = p.x * source.z + u_time * source.w;
            float b = p.y * source.z + u_time * source.w * 0.7;
            force += -strength * vec2(sin(a) * sin(b), cos(a) * cos(b));
        } else if (kind == 3 && u_pointerActive > 0.5) {
            vec2 pd = u_pointer - p;
            float pdist = length(pd);
            float pfalloff = max(0.0, 1.0 - pdist / max(source.z, 1.0));
            force += pd * (strength * pfalloff * pfalloff / max(pdist, 1.0));
        }
    }

    return force;
}

void main() {
    vec4 state = a_state;
    vec4 meta = a_meta;
    float age = meta.x + u_dt;
    float seed = meta.z;

    if (age >= u_cycle) {
        age -= u_cycle;
        seed = mod(seed + 1.0, 4096.0);
        spawn(state, meta, seed);
    }
    meta.x = age;

    if (age >= 0.0 && age < meta.y) {
        vec2 field = fieldForce(state.xy);
        float damping = exp(-u_drag * u_dt);
        state.z = state.z * damping + (u_wind + field.x) * u_dt;
        state.w = state.w * damping + (u_gravity + field.y) * u_dt;
        state.x += state.z * u_dt;
        state.y += state.w * u_dt;
    }

    v_state = state;
    v_meta = meta;
}
