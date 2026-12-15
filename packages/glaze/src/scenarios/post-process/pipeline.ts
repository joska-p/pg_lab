import type { PipelineDescription } from '../../core/pipeline/types.ts';

const SOURCE_SHADER = `#version 300 es
precision highp float;

uniform float uTime;
uniform vec2 uTargetResolution;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / uTargetResolution;
    vec3 color = 0.5 + 0.5 * cos(uTime + uv.xyx + vec3(0.0, 2.0, 4.0));
    fragColor = vec4(color, 1.0);
}
`;

const VIGNETTE_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uSource;
uniform float uIntensity;
uniform vec2 uTargetResolution;
uniform vec2 uResolution;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / uTargetResolution;
    vec4 color = texture(uSource, uv);

    // Scale both axes by the smallest canvas dimension so the vignette stays circular on screen.
    vec2 centered = (uv - 0.5) * uResolution / min(uResolution.x, uResolution.y);
    float dist = length(centered);
    float vignetteAmount = smoothstep(0.3, 0.8, dist) * uIntensity;

    fragColor = mix(color, vec4(0.0, 0.0, 0.0, 1.0), vignetteAmount);
}
`;

const DISPLAY_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uVignette;
uniform vec2 uTargetResolution;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / uTargetResolution;
    fragColor = texture(uVignette, uv);
}
`;

export const POST_PROCESS_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: 'source',
            width: 512,
            height: 512,
            wrap: 'clamp',
            filter: 'linear',
        },
        {
            id: 'vignette',
            width: 512,
            height: 512,
            wrap: 'clamp',
            filter: 'linear',
        },
    ],
    passes: [
        {
            id: 'render-source',
            cadence: 'frame',
            fragmentShader: SOURCE_SHADER,
            target: { resource: 'source' },
        },
        {
            id: 'apply-vignette',
            cadence: 'frame',
            fragmentShader: VIGNETTE_SHADER,
            reads: [{ uniform: 'uSource', resource: 'source' }],
            target: { resource: 'vignette' },
        },
        {
            id: 'display',
            cadence: 'frame',
            fragmentShader: DISPLAY_SHADER,
            reads: [{ uniform: 'uVignette', resource: 'vignette' }],
            target: 'screen',
        },
    ],
};
