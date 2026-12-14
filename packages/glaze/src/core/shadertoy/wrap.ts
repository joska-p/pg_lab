/**
 * Wraps a minimal Shadertoy Image source that defines `void mainImage(out vec4 fragColor, in vec2
 * fragCoord)` and no WebGL entry point, version, precision, output declaration, or redeclaration of
 * the injected `u*` uniforms. The source is inserted verbatim; `fragCoord` receives pixel
 * `gl_FragCoord.xy` with its bottom-left origin, and the output alpha is always 1.
 *
 * Only `iResolution`, `iTime`, `iTimeDelta`, and `iFrame` are aliased from Glaze's `u*` built-ins.
 * `iTimeDelta` is the real, unscaled presentation delta, not a simulation timestep or a frame-rate
 * measurement. Other Shadertoy names are not supplied. A source may declare them as ordinary
 * uniforms: active declarations follow the pipeline's usual value/read validation and fail when
 * those requirements are unmet, while inactive declarations are ignored.
 */
export function wrapShadertoyFragment(source: string): string {
    return `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uFrameDelta;
uniform int uFrame;

vec3 iResolution;
float iTime;
float iTimeDelta;
int iFrame;

out vec4 glazeFragColor;

${source}

void main() {
    iResolution = vec3(uResolution, 1.0);
    iTime = uTime;
    iTimeDelta = uFrameDelta;
    iFrame = uFrame;
    vec4 fragColor = vec4(0.0);
    mainImage(fragColor, gl_FragCoord.xy);
    glazeFragColor = vec4(fragColor.rgb, 1.0);
}
`;
}
