// E3 + E1: the rebuild path re-executes the compile path over the production Conway shaders and
// the exact sources submitted during the simulated rebuild are compiled by the real GLSL compiler
// (`glslangValidator`). The mock GL can only prove which sources reach `compileShader` (E1); the
// E3 check below proves those sources compile. The pixel assertions are E1 control flow.
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vite-plus/test';

import BRUSH_FRAGMENT_SHADER from '../../scenarios/conway/brush.glsl?raw';
import DISPLAY_FRAGMENT_SHADER from '../../scenarios/conway/display.glsl?raw';
import GRID_FRAGMENT_SHADER from '../../scenarios/conway/grid.glsl?raw';
import SEED_FRAGMENT_SHADER from '../../scenarios/conway/seed.glsl?raw';
import STEP_FRAGMENT_SHADER from '../../scenarios/conway/step.glsl?raw';
import { createMockWebGl2 } from '../../tests/webgl2Mock.ts';
import { PipelineRuntime } from './PipelineRuntime.ts';
import type { PipelineDescription } from './types.ts';
import { Uniforms } from './Uniforms.ts';
import type { UniformValue } from './Uniforms.ts';

const FRAGMENT_SHADER = 0x8b30;

const CONWAY_PIPELINE: PipelineDescription = {
    resources: [{ id: 'state', width: 128, height: 128, wrap: 'repeat' }],
    passes: [
        {
            id: 'seed',
            cadence: 'init',
            fragmentShader: SEED_FRAGMENT_SHADER,
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: { resource: 'state' },
        },
        {
            id: 'brush',
            cadence: 'frame',
            fragmentShader: BRUSH_FRAGMENT_SHADER,
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: { resource: 'state' },
        },
        {
            id: 'step',
            cadence: 'tick',
            fragmentShader: STEP_FRAGMENT_SHADER,
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: { resource: 'state' },
        },
        {
            id: 'display',
            cadence: 'frame',
            fragmentShader: DISPLAY_FRAGMENT_SHADER,
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: 'screen',
        },
        {
            id: 'grid',
            cadence: 'frame',
            fragmentShader: GRID_FRAGMENT_SHADER,
            reads: [{ uniform: 'uState', resource: 'state' }],
            target: 'screen',
            blend: 'alpha',
        },
    ],
};

function compileConwayPipeline(): {
    runtime: PipelineRuntime;
    mock: ReturnType<typeof createMockWebGl2>;
} {
    const mock = createMockWebGl2();
    // uViewCenter / uViewZoom / uPointerPosition are Engine-reserved built-ins; only the
    // experiment-owned uniforms live in the store.
    const uniforms = new Uniforms({
        uBrushRadius: 4,
        uBrushErase: 0,
        uShowGrid: 1,
    });
    const runtime = new PipelineRuntime({
        gl: mock.gl,
        description: CONWAY_PIPELINE,
        uniforms,
    });

    return { runtime, mock };
}

function submittedFragmentSources(
    mock: ReturnType<typeof createMockWebGl2>,
    sinceCallIndex = 0,
): string[] {
    const sources: string[] = [];

    for (const call of mock.calls.slice(sinceCallIndex)) {
        if (call.method !== 'shaderSource' || typeof call.args[1] !== 'string') {
            continue;
        }

        const shader = call.args[0] as { readonly type?: number } | null;

        if (shader?.type === FRAGMENT_SHADER) {
            sources.push(call.args[1]);
        }
    }

    return sources;
}

const glslang = 'glslangValidator';

function glslangAvailable(): boolean {
    try {
        return spawnSync(glslang, ['--version'], { encoding: 'utf8' }).status === 0;
    } catch {
        return false;
    }
}

function requireGlslang(): boolean {
    if (glslangAvailable()) {
        return true;
    }

    if (process.env['CI']) {
        throw new Error(
            'glslangValidator is unavailable in CI. Install glslang-tools in the workflow so E3 suites run.',
        );
    }

    return false;
}

function compileFragmentWithGlslang(source: string): void {
    const result = spawnSync(glslang, ['--stdin', '-S', 'frag'], {
        input: source,
        encoding: 'utf8',
        timeout: 10000,
    });

    if (result.status !== 0) {
        console.error(source);
        console.error(result.stdout + result.stderr);
    }

    expect(result.status).toBe(0);
}

describe('Conway production GLSL through the rebuild path (E3, wave 1)', () => {
    it('submits all production fragment shaders to compilation on rebuild and glslang accepts them', () => {
        if (!requireGlslang()) {
            return;
        }

        const { runtime, mock } = compileConwayPipeline();
        const callsBeforeRebuild = mock.calls.length;

        runtime.rebuild();

        const submitted = submittedFragmentSources(mock, callsBeforeRebuild);

        // Each pass recompiled its fragment shader through the real rebuild path.
        expect(submitted).toHaveLength(5);
        expect(new Set(submitted)).toEqual(
            new Set([
                SEED_FRAGMENT_SHADER,
                BRUSH_FRAGMENT_SHADER,
                STEP_FRAGMENT_SHADER,
                DISPLAY_FRAGMENT_SHADER,
                GRID_FRAGMENT_SHADER,
            ]),
        );

        for (const source of submitted) {
            compileFragmentWithGlslang(source);
        }
    });

    it('renders the seeded pipeline after a simulated loss and rebuild', () => {
        const { runtime, mock } = compileConwayPipeline();
        // Engine-supplied built-ins for the brush pass, as the Engine's frame environment does.
        const pointerEnvironment = {
            uPointerPosition: [0, 0],
            uPointerPreviousPosition: [0, 0],
            uPointerPressed: 0,
            uPointerPresent: 0,
            uViewCenter: [0, 0],
            uViewZoom: 1,
            uResolution: [128, 128],
            uTime: 0,
            uFrameDelta: 0,
            uFrame: 0,
        } satisfies Record<string, UniformValue>;

        runtime.render(0, pointerEnvironment);
        const drawsBefore = mock.draws.length;

        // Simulated loss: the GPU state dies; the rebuild must not consult the old generation.
        runtime.rebuild();
        runtime.render(1, pointerEnvironment);

        // One init (seed) + 1 tick (step, 1 tick due) + 3 frame passes (brush/display/grid).
        expect(mock.draws).toHaveLength(drawsBefore + 5);
        // The seed pass ran again: the Reseed re-armed the init cadence.
        expect(
            mock.draws.slice(drawsBefore).some((draw) => draw.shader.includes('R-pentomino')),
        ).toBe(true);
        expect(
            mock.draws.filter((draw) => draw.shader.includes('uPointerPressed')).length,
        ).toBeGreaterThanOrEqual(2);
    });

    it('keeps the retained CPU copy out of the uniforms channel on rebuild (C19)', () => {
        const { runtime, mock } = compileConwayPipeline();

        runtime.rebuild();

        // No uniform store notification fired: rebuild re-uploads from retained CPU data, never
        // via uniforms.onChange.
        expect(mock.uniformUploads).toHaveLength(0);
    });
});
