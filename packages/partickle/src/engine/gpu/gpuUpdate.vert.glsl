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
uniform int u_lifecycle;

uniform float u_time;
uniform vec2 u_pointer;
uniform float u_pointerActive;
const int MAX_FORCE_SOURCES = 8;
const int FORCE_KIND_VORTEX = 1;
const int FORCE_KIND_FLOW = 2;
const int FORCE_KIND_POINTER = 3;
const int FORCE_KIND_NOISE = 4;
uniform int u_forceCount;
uniform vec4 u_forceSources[MAX_FORCE_SOURCES];

out vec4 v_state;
out vec4 v_meta;

float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
}

// Permutation table for seed 0x51f15e, matching the CPU implementation byte for byte.
const float PERMUTATION[256] = float[256](
    0.0,38.0,14.0,58.0,64.0,132.0,68.0,76.0,
    90.0,54.0,30.0,48.0,36.0,92.0,24.0,22.0,
    26.0,126.0,175.0,222.0,176.0,72.0,32.0,137.0,
    8.0,215.0,28.0,206.0,16.0,42.0,170.0,116.0,
    146.0,184.0,40.0,188.0,190.0,66.0,2.0,123.0,
    35.0,232.0,244.0,156.0,213.0,98.0,186.0,125.0,
    44.0,227.0,55.0,75.0,11.0,253.0,172.0,104.0,
    84.0,113.0,130.0,80.0,138.0,171.0,162.0,217.0,
    160.0,78.0,228.0,25.0,224.0,21.0,6.0,194.0,
    67.0,88.0,136.0,201.0,204.0,192.0,94.0,182.0,
    203.0,87.0,46.0,209.0,118.0,23.0,13.0,112.0,
    240.0,83.0,214.0,148.0,100.0,124.0,178.0,102.0,
    241.0,27.0,141.0,166.0,34.0,168.0,127.0,93.0,
    202.0,61.0,235.0,180.0,18.0,164.0,133.0,218.0,
    226.0,107.0,39.0,144.0,74.0,59.0,216.0,185.0,
    158.0,29.0,142.0,49.0,193.0,221.0,50.0,163.0,
    47.0,105.0,7.0,57.0,52.0,1.0,242.0,143.0,
    51.0,239.0,152.0,89.0,131.0,9.0,236.0,159.0,
    145.0,155.0,33.0,173.0,119.0,205.0,245.0,45.0,
    198.0,71.0,79.0,211.0,128.0,183.0,151.0,223.0,
    200.0,115.0,212.0,189.0,220.0,135.0,69.0,196.0,
    97.0,195.0,174.0,210.0,10.0,199.0,229.0,207.0,
    4.0,167.0,230.0,247.0,140.0,250.0,91.0,191.0,
    154.0,53.0,117.0,248.0,86.0,179.0,108.0,252.0,
    134.0,77.0,208.0,81.0,157.0,43.0,12.0,254.0,
    70.0,111.0,63.0,129.0,114.0,3.0,96.0,149.0,
    120.0,65.0,169.0,17.0,106.0,147.0,234.0,246.0,
    60.0,95.0,150.0,197.0,110.0,238.0,62.0,5.0,
    20.0,231.0,237.0,121.0,177.0,15.0,249.0,85.0,
    82.0,251.0,56.0,243.0,41.0,103.0,99.0,181.0,
    139.0,73.0,122.0,161.0,19.0,187.0,225.0,255.0,
    165.0,153.0,219.0,233.0,101.0,31.0,109.0,37.0
);

float permute(float index) {
    return PERMUTATION[int(mod(index, 256.0))];
}

float noiseFade(float t) {
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

float noiseGradient(float hash, float x, float y, float z) {
    float h = mod(hash, 16.0);
    float u = h < 8.0 ? x : y;
    float v = z;

    if (h < 4.0) {
        v = y;
    } else if (h == 12.0 || h == 14.0) {
        v = x;
    }

    return (mod(h, 2.0) == 0.0 ? u : -u) + (mod(h, 4.0) < 2.0 ? v : -v);
}

// Same Perlin evaluation as the CPU sampler in core/noise.ts: identical permutation
// seed, gradient weights and clamping, so both paths agree on the force field.
float perlinNoise(vec3 p) {
    vec3 floorP = floor(p);
    vec3 f = p - floorP;
    // Wrap like the CPU's & 255 so negative and overflowing coordinates agree.
    float X = mod(floorP.x, 256.0);
    float Y = mod(floorP.y, 256.0);
    float Z = mod(floorP.z, 256.0);
    float u = noiseFade(f.x);
    float v = noiseFade(f.y);
    float w = noiseFade(f.z);

    float A = permute(X) + Y;
    float AA = permute(A) + Z;
    float AB = permute(A + 1.0) + Z;
    float B = permute(X + 1.0) + Y;
    float BA = permute(B) + Z;
    float BB = permute(B + 1.0) + Z;

    float x1 = mix(
        mix(noiseGradient(permute(AA), f.x, f.y, f.z), noiseGradient(permute(BA), f.x - 1.0, f.y, f.z), u),
        mix(noiseGradient(permute(AB), f.x, f.y - 1.0, f.z), noiseGradient(permute(BB), f.x - 1.0, f.y - 1.0, f.z), u),
        v
    );
    float x2 = mix(
        mix(noiseGradient(permute(AA + 1.0), f.x, f.y, f.z - 1.0), noiseGradient(permute(BA + 1.0), f.x - 1.0, f.y, f.z - 1.0), u),
        mix(noiseGradient(permute(AB + 1.0), f.x, f.y - 1.0, f.z - 1.0), noiseGradient(permute(BB + 1.0), f.x - 1.0, f.y - 1.0, f.z - 1.0), u),
        v
    );

    return clamp(mix(x1, x2, w), -1.0, 1.0);
}

vec2 sampleNoiseForce(vec2 p, float scale, float speed, float strength) {
    vec2 n = p * scale;
    float nz = u_time * speed;
    float angle = perlinNoise(vec3(n, nz)) * 6.2831853;
    float magnitude = perlinNoise(vec3(n.x + 19.7, n.y - 11.3, nz + 7.1));

    return vec2(cos(angle), sin(angle)) * (magnitude * strength);
}

// Lifetime encoding in meta.y: 0 = free slot, < 0 = persistent, > 0 = timed lifetime.
// Timed slots with a negative age are pre-warmed but not yet on screen.
bool isAlive(vec4 meta) {
    if (meta.y == 0.0) {
        return false;
    }

    return meta.y < 0.0 || (meta.x >= 0.0 && meta.x < meta.y);
}

void spawn(inout vec4 state, inout vec4 meta, float seed) {
    float angle = u_angle + (hash(seed + 17.0) - 0.5) * u_spread;
    float speed = mix(u_speed.x, u_speed.y, hash(seed + 41.0));
    float lifetime = u_lifecycle == 1 ? -1.0 : mix(u_lifetime.x, u_lifetime.y, hash(seed + 73.0));

    state = vec4(
            u_resolution.x * 0.5 + (hash(seed + 1.0) - 0.5) * u_originSpreadX,
            u_resolution.y * u_originY,
            cos(angle) * speed,
            sin(angle) * speed
        );
    meta = vec4(0.0, lifetime, seed, meta.w);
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

        if (kind == FORCE_KIND_VORTEX) {
            vec2 d = p - center;
            float dist = length(d);
            float falloff = max(0.0, 1.0 - dist / max(source.z, 1.0));
            force += vec2(-d.y, d.x) * (strength * falloff * falloff / max(dist, 1.0));
        } else if (kind == FORCE_KIND_FLOW) {
            float a = p.x * source.z + u_time * source.w;
            float b = p.y * source.z + u_time * source.w * 0.7;
            force += -strength * vec2(sin(a) * sin(b), cos(a) * cos(b));
        } else if (kind == FORCE_KIND_NOISE) {
            force += sampleNoiseForce(p, source.z, source.w, strength);
        } else if (kind == FORCE_KIND_POINTER && u_pointerActive > 0.5) {
            vec2 pd = u_pointer - p;
            float pdist = length(pd);
            float pfalloff = max(0.0, 1.0 - pdist / max(source.z, 1.0));
            force += pd * (strength * pfalloff * pfalloff / max(pdist, 1.0));
        }
    }

    return force;
}

void integrate(inout vec4 state) {
    vec2 field = fieldForce(state.xy);
    float damping = exp(-u_drag * u_dt);
    state.z = state.z * damping + (u_wind + field.x) * u_dt;
    state.w = state.w * damping + (u_gravity + field.y) * u_dt;
    state.x += state.z * u_dt;
    state.y += state.w * u_dt;
}

void main() {
    vec4 state = a_state;
    vec4 meta = a_meta;

    if (u_lifecycle == 1) {
        // Persistent particles live until they leave the viewport. Bursts and continuous
        // emission place new particles into free slots from the CPU side.
        if (isAlive(meta)) {
            integrate(state);
            meta.x += u_dt;

            if (
                state.x < 0.0 ||
                state.y < 0.0 ||
                state.x > u_resolution.x ||
                state.y > u_resolution.y
            ) {
                meta.y = 0.0;
            }
        }
    } else {
        // Timed slots keep their original per-slot cycle, but refuse to respawn over a
        // particle that is still alive.
        meta.x += u_dt;

        if (meta.x >= u_cycle && !isAlive(meta)) {
            float seed = mod(meta.z + 1.0, 4096.0);
            spawn(state, meta, seed);
        }

        if (isAlive(meta)) {
            integrate(state);
        }
    }

    v_state = state;
    v_meta = meta;
}
