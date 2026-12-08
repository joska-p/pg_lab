/**
 * Enveloppe un fragment shader au format ShaderToy (`void mainImage(out vec4 fragColor, in vec2
 * fragCoord)`) dans le contrat glaze : `#version 300 es`, uniforms temporels, `out vec4
 * glazeFragColor`, et un `void main()` qui appelle `mainImage`.
 *
 * C'est le seul endroit où le boilerplate GLSL de glaze est défini. Tout consommateur (adapter
 * ShaderToy, rendu offscreen, etc.) doit l'appeler plutôt que de le réécrire.
 */
export function wrapShadertoyFragment(source: string): string {
    return `#version 300 es
precision highp float;

uniform vec3 iResolution;
uniform float iTime;
uniform float iTimeDelta;
uniform float iFrameRate;
uniform int iFrame;
uniform vec4 iDate;

out vec4 glazeFragColor;

${source}

void main() {
    vec4 fragColor = vec4(0.0);
    mainImage(fragColor, gl_FragCoord.xy);
    glazeFragColor = vec4(fragColor.rgb, 1.0);
}
`;
}
