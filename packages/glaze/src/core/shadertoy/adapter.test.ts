import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { FrameContext } from '../engine/types.ts';
import { createShadertoyAdapter } from './adapter.ts';

function createFrameContext(overrides: Partial<FrameContext> = {}): FrameContext {
    return {
        timestampMilliseconds: 0,
        deltaSeconds: 0,
        elapsedSeconds: 0,
        ticksDue: 0,
        frameIndex: 0,
        width: 800,
        height: 600,
        view: null,
        pointer: null,
        ...overrides,
    };
}

afterEach(() => {
    vi.useRealTimers();
});

describe('createShadertoyAdapter', () => {
    it('creates a single screen pass without effects', () => {
        const adapter = createShadertoyAdapter({
            fragmentShader: 'void mainImage(out vec4 color, in vec2 point) {}',
            passId: 'artwork',
        });

        expect(adapter.description.resources).toBeUndefined();
        expect(adapter.description.passes).toHaveLength(1);
        expect(adapter.description.passes[0]).toMatchObject({
            id: 'artwork',
            cadence: 'frame',
            target: 'screen',
        });
        expect(adapter.description.passes[0]?.fragmentShader).toContain('#version 300 es');
        expect(adapter.description.passes[0]?.fragmentShader).toContain('mainImage');
    });

    it('requires intermediate dimensions when post-processing is enabled', () => {
        expect(() =>
            createShadertoyAdapter({
                fragmentShader: '',
                effects: [{ id: 'grain', fragmentShader: '' }],
            }),
        ).toThrow(/width and height are required/);
    });

    it('routes the source and post-processing effects through the main resource', () => {
        const adapter = createShadertoyAdapter({
            fragmentShader: 'source',
            width: 320,
            height: 200,
            effects: [
                { id: 'grain', fragmentShader: 'grain-source' },
                { id: 'vignette', fragmentShader: 'vignette-source' },
            ],
        });

        expect(adapter.description.resources).toEqual([
            { id: 'main', width: 320, height: 200, wrap: 'clamp' },
        ]);
        expect(adapter.description.passes).toEqual([
            expect.objectContaining({
                id: 'shadertoy-main',
                cadence: 'frame',
                target: { resource: 'main' },
            }),
            {
                id: 'effect-grain',
                cadence: 'frame',
                fragmentShader: 'grain-source',
                reads: [{ uniform: 'u_source', resource: 'main' }],
                target: { resource: 'main' },
            },
            {
                id: 'effect-vignette',
                cadence: 'frame',
                fragmentShader: 'vignette-source',
                reads: [{ uniform: 'u_source', resource: 'main' }],
                target: 'screen',
            },
        ]);
    });

    it('maps frame context and local wall time to Shadertoy uniforms', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2024, 0, 2, 3, 4, 5, 678));
        const adapter = createShadertoyAdapter({ fragmentShader: '' });

        expect(
            adapter.frameUniforms(
                createFrameContext({
                    deltaSeconds: 1 / 30,
                    elapsedSeconds: 12.5,
                    frameIndex: 7,
                }),
            ),
        ).toEqual({
            iResolution: [800, 600, 1],
            iTime: 12.5,
            iTimeDelta: 1 / 30,
            iFrameRate: 60,
            iFrame: 7,
            iDate: [2024, 0, 2, 11_045.678],
        });
    });

    it('averages frame rate over half-second windows and resets its history', () => {
        const adapter = createShadertoyAdapter({ fragmentShader: '' });

        expect(adapter.frameUniforms(createFrameContext({ deltaSeconds: 0.25 })).iFrameRate).toBe(
            60,
        );
        expect(adapter.frameUniforms(createFrameContext({ deltaSeconds: 0.25 })).iFrameRate).toBe(
            4,
        );

        adapter.reset();
        expect(adapter.frameUniforms(createFrameContext({ deltaSeconds: 0.25 })).iFrameRate).toBe(
            60,
        );
    });
});
