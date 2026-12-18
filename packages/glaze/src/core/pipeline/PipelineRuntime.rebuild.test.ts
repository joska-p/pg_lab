import { describe, expect, it, vi } from 'vite-plus/test';
import type { Mock } from 'vite-plus/test';

import { createMockWebGl2 } from '../../tests/webgl2Mock.ts';
import type { MockWebGl2 } from '../../tests/webgl2Mock.ts';
import { PipelineRuntime } from './PipelineRuntime.ts';
import type { PipelineDescription } from './types.ts';
import { Uniforms } from './Uniforms.ts';

const FEEDBACK_PIPELINE: PipelineDescription = {
    resources: [
        { id: 'state', width: 4, height: 4, wrap: 'repeat' },
        { id: 'data', width: 2, height: 2, wrap: 'clamp', format: 'rg32f' },
    ],
    passes: [
        {
            id: 'seed',
            cadence: 'init',
            fragmentShader: 'uniform sampler2D uState;\nuniform float uSeedMarker;',
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: { resource: 'state' },
        },
        {
            id: 'step',
            cadence: 'frame',
            fragmentShader: 'uniform sampler2D uState;',
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: { resource: 'state' },
        },
        {
            id: 'draw',
            cadence: 'frame',
            fragmentShader: 'uniform sampler2D uData;',
            reads: [{ uniform: 'uData', resource: 'data' }],
            target: 'screen',
        },
    ],
};

type RebuildHarness = Omit<MockWebGl2, 'gl'> & {
    gl: WebGL2RenderingContext;
    uniforms: Uniforms;
    onInvalidate: Mock<() => void>;
};

function createRebuildRuntime(description: PipelineDescription = FEEDBACK_PIPELINE): {
    runtime: PipelineRuntime;
    harness: RebuildHarness;
} {
    const mock = createMockWebGl2();
    const uniforms = new Uniforms({ uSeedMarker: 0 });
    const onInvalidate: Mock<() => void> = vi.fn<() => void>();
    const runtime = new PipelineRuntime({
        gl: mock.gl,
        description,
        uniforms,
        onInvalidate,
    });

    return { runtime, harness: { ...mock, uniforms, onInvalidate } };
}

function callsFor(harness: RebuildHarness, method: string): number {
    return harness.calls.filter((call) => call.method === method).length;
}

describe('PipelineRuntime.rebuild', () => {
    it('recompiles every pass program with real sources and recreates the VAO in place', () => {
        const { runtime, harness } = createRebuildRuntime();
        const programsBefore = harness.deletions.programs.length;
        const shadersBefore = callsFor(harness, 'createShader');

        runtime.rebuild();

        // Every pass goes through shader creation again (E1 control flow; real compilation is E3).
        expect(callsFor(harness, 'createShader')).toBe(shadersBefore + 6);
        // The replaced programs are deleted, not leaked.
        expect(harness.deletions.programs).toHaveLength(programsBefore + 3);
        expect(callsFor(harness, 'createVertexArray')).toBe(2);
        expect(harness.deletions.vertexArrays).toHaveLength(1);
        expect(runtime.isDisposed).toBe(false);
    });

    it('recreates textures and framebuffers for render-target resources', () => {
        const { runtime, harness } = createRebuildRuntime();
        const texturesBefore = harness.deletions.textures.length;
        const framebuffersBefore = harness.deletions.framebuffers.length;

        runtime.rebuild();

        // The feedback pair is two textures + two framebuffers; the data resource one texture.
        expect(harness.deletions.textures).toHaveLength(texturesBefore + 3);
        expect(harness.deletions.framebuffers).toHaveLength(framebuffersBefore + 2);
        expect(callsFor(harness, 'createFramebuffer')).toBe(4);
    });

    it('re-uploads the retained CPU copy with the most recent data (last wins, C3)', () => {
        const { runtime, harness } = createRebuildRuntime();
        const latest = new Float32Array(2 * 2 * 2).fill(7);

        runtime.uploadResource('data', latest, 2, 2);

        runtime.rebuild();

        const dataUploads = harness.textureUploads.filter((upload) => upload.width === 2);

        expect(dataUploads.length).toBeGreaterThanOrEqual(2);
        const last = dataUploads.at(-1);

        expect(last?.data).toEqual(latest);
    });

    it('lets an upload during the loss window update the retained copy (C3/I4)', () => {
        const { runtime, harness } = createRebuildRuntime();
        const duringLoss = new Float32Array(2 * 2 * 2).fill(3);

        // GL state is dead but the retained copy must still record the write.
        runtime.uploadResource('data', duringLoss, 2, 2);
        runtime.rebuild();

        const dataUploads = harness.textureUploads.filter((upload) => upload.width === 2);
        const last = dataUploads.at(-1);

        expect(last?.data).toEqual(duringLoss);
    });

    it('re-arms init passes and notifies invalidation for the Reseed (C4)', () => {
        const { runtime, harness } = createRebuildRuntime();
        const { onInvalidate } = harness;

        runtime.render(0);

        const seedDrawsBefore = harness.draws.filter((draw) =>
            draw.shader.includes('uSeedMarker'),
        ).length;

        runtime.rebuild();
        runtime.render(0);

        // One extra seed-pass draw proves the init cadence re-ran.
        const seedDrawsAfter = harness.draws.filter((draw) =>
            draw.shader.includes('uSeedMarker'),
        ).length;

        expect(seedDrawsAfter).toBe(seedDrawsBefore + 1);
        expect(onInvalidate).toHaveBeenCalledWith();
    });

    it('keeps the uniforms.onChange subscription across a rebuild (I1)', () => {
        const { runtime, harness } = createRebuildRuntime();
        const { onInvalidate, uniforms } = harness;

        runtime.rebuild();
        onInvalidate.mockClear();
        uniforms.set('uAnything', 1);

        // Exactly one notification: the subscription is attached once in the constructor and must
        // survive the rebuild without being duplicated or dropped.
        expect(onInvalidate).toHaveBeenCalledOnce();
    });

    it('rolls back allocated GPU state when a recompile fails mid-rebuild', () => {
        const { runtime, harness } = createRebuildRuntime();

        runtime.rebuild();
        const programsBefore = harness.deletions.programs.length;
        const texturesBefore = harness.deletions.textures.length;

        harness.faults.onNextCall('linkProgram', new Error('link-boom'));
        expect(() => runtime.rebuild()).toThrow('link-boom');

        // The partially rebuilt programs are deleted; the previous passes were already released.
        expect(harness.deletions.programs.length).toBeGreaterThan(programsBefore);
        expect(harness.deletions.textures.length).toBeGreaterThan(texturesBefore);
    });

    it('stays a no-op after disposal', () => {
        const { runtime, harness } = createRebuildRuntime();

        runtime.dispose();
        const createShaderCalls = callsFor(harness, 'createShader');

        runtime.rebuild();

        expect(callsFor(harness, 'createShader')).toBe(createShaderCalls);
    });
});
