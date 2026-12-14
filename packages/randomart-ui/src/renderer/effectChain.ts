import type { PassDescription, PipelineDescription } from '@repo/glaze/core/pipeline/types';
import { wrapShadertoyFragment } from '@repo/glaze/core/shadertoy/wrap';

import { POST_PROCESS_EFFECTS } from '../postProcessing/effects';
import type { ActivePostProcessEffects } from '../postProcessing/effects';

/** Builds the randomart source and post-processing pipeline shared by live and exported frames. */
export function buildEffectChain(
    fragmentShader: string,
    activeEffects: ActivePostProcessEffects,
): PipelineDescription {
    const effects = POST_PROCESS_EFFECTS.filter(
        (effect) => activeEffects[effect.id] === true,
    ).toSorted((left, right) => left.order - right.order);
    const hasEffects = effects.length > 0;
    const passes: PassDescription[] = [
        {
            id: 'shadertoy-main',
            cadence: 'frame',
            fragmentShader: wrapShadertoyFragment(fragmentShader),
            target: hasEffects ? { resource: 'main' } : 'screen',
        },
    ];

    for (const [index, effect] of effects.entries()) {
        passes.push({
            id: `effect-${effect.id}`,
            cadence: 'frame',
            fragmentShader: effect.fragmentShader,
            reads: [{ uniform: 'u_source', resource: 'main' }],
            target: index === effects.length - 1 ? 'screen' : { resource: 'main' },
        });
    }

    return {
        resources: hasEffects ? [{ id: 'main', canvasMatched: true, wrap: 'clamp' }] : undefined,
        passes,
    };
}
