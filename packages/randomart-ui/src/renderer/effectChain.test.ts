import { wrapShadertoyFragment } from '@repo/glaze/core/shadertoy/wrap';
import { describe, expect, it } from 'vite-plus/test';

import { GRAIN_FRAGMENT_SHADER } from '../postProcessing/grain';
import { SMAX_FRAGMENT_SHADER } from '../postProcessing/smooth';
import { buildEffectChain } from './effectChain';

describe('buildEffectChain', () => {
    it('renders the source directly to screen without active effects', () => {
        const description = buildEffectChain('source', {});

        expect(description.resources).toBeUndefined();
        expect(description.passes).toEqual([
            {
                id: 'shadertoy-main',
                cadence: 'frame',
                fragmentShader: wrapShadertoyFragment('source'),
                target: 'screen',
            },
        ]);
    });

    it('chains active effects in registry order through a canvas-matched resource', () => {
        const description = buildEffectChain('source', { grain: true, smax: true });

        expect(description.resources).toEqual([{ id: 'main', canvasMatched: true, wrap: 'clamp' }]);
        expect(description.passes).toEqual([
            {
                id: 'shadertoy-main',
                cadence: 'frame',
                fragmentShader: wrapShadertoyFragment('source'),
                target: { resource: 'main' },
            },
            {
                id: 'effect-grain',
                cadence: 'frame',
                fragmentShader: GRAIN_FRAGMENT_SHADER,
                reads: [{ uniform: 'u_source', resource: 'main' }],
                target: { resource: 'main' },
            },
            {
                id: 'effect-smax',
                cadence: 'frame',
                fragmentShader: SMAX_FRAGMENT_SHADER,
                reads: [{ uniform: 'u_source', resource: 'main' }],
                target: 'screen',
            },
        ]);
    });
});
