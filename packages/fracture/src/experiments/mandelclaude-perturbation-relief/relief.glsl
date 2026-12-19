#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

// Field written by the field pass:
//   r = boundary-distance relief height, g = smoothed-iteration terrain height, b = interior mask
uniform sampler2D uField;
// 0 = boundary-distance relief, 1 = smoothed-iteration terrain.
uniform int uHeightMode;

out vec4 fragColor;

const int HEIGHT_MODE_DISTANCE = 0;

// Screen-space vertical scale: one height unit spans this many pixels.
const float HEIGHT_SCALE = 52.0;
const int NORMAL_RADIUS = 2;

const vec3 LIGHT_DIRECTION = vec3(-0.45, 0.55, 0.70);

const int AO_RADII[3] = int[3](4, 12, 28);
const float AO_WEIGHTS[3] = float[3](0.55, 0.30, 0.15);
const float AO_STRENGTH = 2.6;
const float AO_MIN = 0.22;

const int SHADOW_STEPS = 16;
const float SHADOW_SOFTNESS = 3.2;
const float SHADOW_BIAS = 0.012;

const vec3 INK = vec3(0.075, 0.066, 0.058);
const vec3 LOW_UMBER = vec3(0.22, 0.15, 0.09);
const vec3 AMBER = vec3(0.82, 0.55, 0.17);
const vec3 IVORY = vec3(0.95, 0.90, 0.76);

const vec3 AMBIENT_LIGHT = vec3(0.34, 0.29, 0.25);
const vec3 SUNLIGHT = vec3(1.0, 0.88, 0.68);

float heightAt(ivec2 pixel) {
    ivec2 maxPixel = textureSize(uField, 0) - ivec2(1);
    vec4 field = texelFetch(uField, clamp(pixel, ivec2(0), maxPixel), 0);
    return (uHeightMode == HEIGHT_MODE_DISTANCE) ? field.r : field.g;
}

float ringOcclusion(ivec2 pixel, int radius, float centerHeight) {
    const ivec2 OFFSETS[8] = ivec2[8](
        ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1),
        ivec2(1, 1), ivec2(-1, 1), ivec2(1, -1), ivec2(-1, -1)
    );
    float occlusion = 0.0;
    for (int index = 0; index < 8; index++) {
        occlusion += max(0.0, heightAt(pixel + OFFSETS[index] * radius) - centerHeight);
    }
    return occlusion * 0.125;
}

float ambientOcclusion(ivec2 pixel, float centerHeight) {
    float occlusion = 0.0;
    for (int index = 0; index < 3; index++) {
        occlusion += AO_WEIGHTS[index] * ringOcclusion(pixel, AO_RADII[index], centerHeight);
    }
    return clamp(1.0 - occlusion * AO_STRENGTH, AO_MIN, 1.0);
}

float castShadow(ivec2 pixel, float centerHeight, vec3 lightDirection) {
    vec2 horizontal = lightDirection.xy;
    float horizontalLength = length(horizontal);

    if (horizontalLength < 1e-4) {
        return 0.0;
    }

    vec2 marchDirection = horizontal / horizontalLength;
    float rayRisePerPixel = lightDirection.z / (horizontalLength * HEIGHT_SCALE);
    float shadow = 0.0;

    for (int step = 1; step <= SHADOW_STEPS; step++) {
        float distancePx = float(step) * float(step) * 0.4;
        ivec2 samplePixel = pixel + ivec2(round(marchDirection * distancePx));
        float terrainHeight = heightAt(samplePixel);
        float rayHeight = centerHeight + distancePx * rayRisePerPixel;
        float penetration = terrainHeight - rayHeight - SHADOW_BIAS;

        shadow = max(shadow, clamp(penetration * SHADOW_SOFTNESS, 0.0, 1.0));
    }

    return shadow;
}

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    ivec2 maxPixel = textureSize(uField, 0) - ivec2(1);
    vec4 centerField = texelFetch(uField, clamp(pixel, ivec2(0), maxPixel), 0);
    float centerHeight = (uHeightMode == HEIGHT_MODE_DISTANCE) ? centerField.r : centerField.g;

    float heightLeft = heightAt(pixel + ivec2(-NORMAL_RADIUS, 0));
    float heightRight = heightAt(pixel + ivec2(NORMAL_RADIUS, 0));
    float heightDown = heightAt(pixel + ivec2(0, -NORMAL_RADIUS));
    float heightUp = heightAt(pixel + ivec2(0, NORMAL_RADIUS));
    float gradientScale = HEIGHT_SCALE / (2.0 * float(NORMAL_RADIUS));
    vec2 gradient = vec2(heightRight - heightLeft, heightUp - heightDown) * gradientScale;
    vec3 normal = normalize(vec3(-gradient, 1.0));

    vec3 lightDirection = normalize(LIGHT_DIRECTION);
    float diffuse = max(dot(normal, lightDirection), 0.0);
    float occlusion = ambientOcclusion(pixel, centerHeight);
    float shadow = castShadow(pixel, centerHeight, lightDirection);

    vec3 albedo = mix(LOW_UMBER, AMBER, smoothstep(0.05, 0.55, centerHeight));
    albedo = mix(albedo, IVORY, smoothstep(0.65, 1.0, centerHeight));
    // The set stays ink-dark in both height modes so the relief reads.
    albedo = mix(albedo, INK, centerField.b * 0.85);

    vec3 ambient = AMBIENT_LIGHT * occlusion;
    vec3 direct = SUNLIGHT * (0.92 * diffuse * (1.0 - 0.78 * shadow) * mix(0.4, 1.0, occlusion));
    vec3 color = albedo * (ambient + direct);
    color = color / (1.0 + color * 0.22);

    fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
