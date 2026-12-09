export const GRAIN_FRAGMENT_SHADER = /* glsl */ `
#version 300 es
precision highp float;

uniform vec2 uResolution;

out vec4 o_color;

uniform sampler2D u_source;

// A hash that gives the same result each time, based on where the pixel is on the screen.
float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    vec2 vUv = gl_FragCoord.xy / uResolution.xy;
    vec4 src = texture(u_source, vUv);
    vec2 pixel = vUv * uResolution.xy;
    float noise = (hash(pixel) - 0.5) * 0.10;
    o_color = vec4(clamp(src.rgb + noise, 0.0, 1.0), src.a);
}
`.trim();
