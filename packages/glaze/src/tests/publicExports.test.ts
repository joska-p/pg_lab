/// <reference types="node" />

import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { API } from 'typescript/unstable/sync';
import { describe, expect, it } from 'vite-plus/test';

import packageJson from '../../package.json';

interface PublicModule {
    readonly path: string;
    readonly namedExports: readonly string[];
}

const PUBLIC_MODULES = [
    {
        path: 'core/errors.ts',
        namedExports: ['GlazeFaultPhase', 'GlazeFault', 'toError', 'flattenErrors'],
    },
    {
        path: 'core/engine/Engine.ts',
        namedExports: ['ViewControlsOptions', 'EngineOptions', 'Engine'],
    },
    { path: 'core/engine/EngineStore.ts', namedExports: ['EngineStore'] },
    { path: 'core/engine/types.ts', namedExports: ['FrameContext'] },
    {
        path: 'core/input/InputManager.ts',
        namedExports: ['WheelHandler', 'PointerHandler', 'InputManager'],
    },
    { path: 'core/pipeline/PipelineRuntime.ts', namedExports: ['PipelineRuntime'] },
    {
        path: 'core/pipeline/Uniforms.ts',
        namedExports: ['UniformValue', 'UniformChangeListener', 'Uniforms'],
    },
    {
        path: 'core/pipeline/types.ts',
        namedExports: [
            'PassCadence',
            'ResourceWrap',
            'ResourceFilter',
            'RenderTargetFormat',
            'ResourceFormat',
            'FixedResourceDescription',
            'CanvasMatchedResourceDescription',
            'ResourceDescription',
            'PassRead',
            'PassTarget',
            'PassBlend',
            'PassPointsDraw',
            'PassDescription',
            'PipelineDescription',
            'PipelineRuntimeOptions',
        ],
    },
    { path: 'core/pointer/Pointer.ts', namedExports: ['Pointer'] },
    { path: 'core/pointer/types.ts', namedExports: ['PointerChangeListener'] },
    { path: 'core/shadertoy/wrap.ts', namedExports: ['wrapShadertoyFragment'] },
    {
        path: 'core/time/Clock.ts',
        namedExports: ['ClockOptions', 'ClockStep', 'ClockChangeListener', 'Clock'],
    },
    { path: 'core/time/FrameScheduler.ts', namedExports: ['FrameScheduler'] },
    { path: 'core/time/types.ts', namedExports: ['FrameInfo', 'FrameSchedulerOptions'] },
    { path: 'core/view/View.ts', namedExports: ['View'] },
    {
        path: 'core/view/coordinates.ts',
        namedExports: [
            'screenToScene',
            'clientToCanvasPoint',
            'clientToScenePoint',
            'clientDeltaToSceneDelta',
        ],
    },
    {
        path: 'core/view/types.ts',
        namedExports: ['Point2D', 'ViewportSize', 'ViewOptions', 'ViewChangeListener'],
    },
    {
        path: 'react/CameraControls.tsx',
        namedExports: ['CameraControlsProps', 'CameraControls'],
    },
    { path: 'react/Fps.tsx', namedExports: ['FpsProps', 'Fps'] },
    { path: 'react/GlazeCanvas.tsx', namedExports: ['GlazeCanvas'] },
    { path: 'react/GlazeProvider.tsx', namedExports: ['GlazeProvider'] },
    {
        path: 'react/hooks.ts',
        namedExports: [
            'GlazeContext',
            'useGlazeControllers',
            'useView',
            'usePointer',
            'useClock',
            'useUniforms',
            'useSyncUniforms',
            'useNumberUniform',
            'useEngineStore',
            'useEngine',
        ],
    },
] as const satisfies readonly PublicModule[];

const PUBLIC_DIRECTORIES = [
    { path: 'core/engine', extension: '.ts' },
    { path: 'core/input', extension: '.ts' },
    { path: 'core/pipeline', extension: '.ts' },
    { path: 'core/pointer', extension: '.ts' },
    { path: 'core/shadertoy', extension: '.ts' },
    { path: 'core/time', extension: '.ts' },
    { path: 'core/view', extension: '.ts' },
    { path: 'react', extension: '.tsx' },
] as const;

function sourcePath(path: string): string {
    return fileURLToPath(new URL(`../${path}`, import.meta.url));
}

function readPublicModules(directory: string, extension: '.ts' | '.tsx'): string[] {
    return readdirSync(directory, { encoding: 'utf8', recursive: true })
        .filter((file) => file.endsWith(extension) && !file.includes('.test.'))
        .map((file) => file.split(sep).join('/'));
}

describe('public package exports', () => {
    it('matches the final package export map', () => {
        expect(packageJson.exports).toEqual({
            './react/*': './src/react/*.tsx',
            './react/hooks': './src/react/hooks.ts',
            './core/engine/*': './src/core/engine/*.ts',
            './core/input/*': './src/core/input/*.ts',
            './core/pipeline/*': './src/core/pipeline/*.ts',
            './core/pointer/*': './src/core/pointer/*.ts',
            './core/shadertoy/*': './src/core/shadertoy/*.ts',
            './core/time/*': './src/core/time/*.ts',
            './core/view/*': './src/core/view/*.ts',
            './core/errors': './src/core/errors.ts',
        });
    });

    it('discovers nested public modules recursively', () => {
        const directory = mkdtempSync(join(tmpdir(), 'glaze-public-'));

        try {
            mkdirSync(join(directory, 'nested'));
            writeFileSync(join(directory, 'nested', 'Foo.ts'), 'export {};\n');
            writeFileSync(join(directory, 'nested', 'Foo.test.ts'), 'export {};\n');
            writeFileSync(join(directory, 'Ignored.tsx'), 'export {};\n');

            expect(readPublicModules(directory, '.ts')).toEqual(['nested/Foo.ts']);
        } finally {
            rmSync(directory, { force: true, recursive: true });
        }
    });

    it('exposes exactly the final public modules', () => {
        const modules = PUBLIC_DIRECTORIES.flatMap(({ path, extension }) =>
            readPublicModules(sourcePath(`${path}/`), extension).map((file) => `${path}/${file}`),
        );

        expect([...modules, 'react/hooks.ts', 'core/errors.ts'].toSorted()).toEqual(
            PUBLIC_MODULES.map(({ path }) => path).toSorted(),
        );
    });

    it('exposes exactly the final named exports', () => {
        // Module `keyof` queries omit type-only exports; the compiler's symbol table includes both.
        const api = new API();

        try {
            const snapshot = api.updateSnapshot({ openFiles: [sourcePath('core/errors.ts')] });

            try {
                const project = snapshot.getDefaultProjectForFile(sourcePath('core/errors.ts'));

                if (project === undefined) {
                    throw new Error('Unable to open the Glaze TypeScript project.');
                }

                for (const { path, namedExports } of PUBLIC_MODULES) {
                    const source = project.program.getSourceFile(sourcePath(path));
                    const symbol =
                        source === undefined
                            ? undefined
                            : project.checker.getSymbolAtLocation(source);

                    if (symbol === undefined) {
                        throw new Error(`Unable to inspect public module: ${path}`);
                    }

                    const actualExports = [...symbol.getExports().keys()].toSorted((left, right) =>
                        left.localeCompare(right),
                    );

                    expect(actualExports).toEqual(
                        namedExports.toSorted((left, right) => left.localeCompare(right)),
                    );
                }
            } finally {
                snapshot.dispose();
            }
        } finally {
            api.close();
        }
    });
});
