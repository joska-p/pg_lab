import type { PassDescription, PipelineDescription } from '../../core/pipeline/types.ts';
import { wrapShadertoyFragment } from '../../core/shadertoy/wrap.ts';

const DEFAULT_FRAGMENT_SHADER = `
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec3 color = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0.0, 2.0, 4.0));
    fragColor = vec4(color, 1.0);
}
`;

const EFFECT_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_source;
uniform vec2 uTargetResolution;

out vec4 fragColor;

void main() {
    vec2 uv = gl_FragCoord.xy / uTargetResolution;
    vec4 source = texture(u_source, uv);
    fragColor = vec4(1.0 - source.rgb, source.a);
}
`;

/** Builds the scenario-owned direct or single-effect Shadertoy chain. */
export function buildShadertoyPipeline(isEffectsEnabled: boolean): PipelineDescription {
    const passes: PassDescription[] = [
        {
            id: 'shadertoy-main',
            cadence: 'frame',
            fragmentShader: wrapShadertoyFragment(DEFAULT_FRAGMENT_SHADER),
            target: isEffectsEnabled ? { resource: 'main' } : 'screen',
        },
    ];

    if (isEffectsEnabled) {
        passes.push({
            id: 'invert-effect',
            cadence: 'frame',
            fragmentShader: EFFECT_FRAGMENT_SHADER,
            reads: [{ uniform: 'u_source', resource: 'main' }],
            target: 'screen',
        });
    }

    return {
        resources: isEffectsEnabled
            ? [{ id: 'main', canvasMatched: true, wrap: 'clamp' }]
            : undefined,
        passes,
    };
}

export const SHADERTOY_DIRECT_PIPELINE = buildShadertoyPipeline(false);
export const SHADERTOY_EFFECTS_PIPELINE = buildShadertoyPipeline(true);
