// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { useUniforms } from '../../react/hooks.ts';
import { createMockWebGl2, installAnimationFrames, installCanvas } from '../../tests/webgl2Mock.ts';
import BRUSH_FRAGMENT_SHADER from './brush.glsl?raw';
import DISPLAY_FRAGMENT_SHADER from './display.glsl?raw';
import GRID_FRAGMENT_SHADER from './grid.glsl?raw';
import { Scenario } from './Scenario.tsx';
import SEED_FRAGMENT_SHADER from './seed.glsl?raw';

function CaptureUniforms({ onCapture }: { onCapture: (uniforms: Uniforms) => void }) {
    onCapture(useUniforms());

    return null;
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('Conway scenario', () => {
    it('reseed restarts initialization and the paused frame passes without stepping', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        const frames = installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);
        let uniforms: Uniforms | undefined;

        render(
            <Scenario selector={<CaptureUniforms onCapture={(value) => (uniforms = value)} />} />,
        );
        expect(uniforms?.get('uBrushErase')).toBe(0);
        frames.runNext(0);
        mock.draws.length = 0;

        fireEvent.click(screen.getByRole('button', { name: 'Reseed' }));
        frames.runNext(16);

        expect(mock.draws.map((draw) => draw.shader)).toEqual([
            SEED_FRAGMENT_SHADER,
            BRUSH_FRAGMENT_SHADER,
            DISPLAY_FRAGMENT_SHADER,
            GRID_FRAGMENT_SHADER,
        ]);
    });
});
