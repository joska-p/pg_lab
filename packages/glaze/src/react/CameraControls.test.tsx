// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { PipelineDescription } from '../core/pipeline/types.ts';
import { View } from '../core/view/View.ts';
import { installAnimationFrames } from '../tests/animationFrames.ts';
import { installCanvas } from '../tests/reactCanvas.ts';
import { createMockWebGl2 } from '../tests/webgl2Mock.ts';
import { CameraControls } from './CameraControls.tsx';
import { GlazeCanvas } from './GlazeCanvas.tsx';
import { GlazeProvider } from './GlazeProvider.tsx';

const EMPTY_PIPELINE: PipelineDescription = { passes: [] };

function installEngineEnvironment() {
    vi.stubGlobal('devicePixelRatio', 1);
    installAnimationFrames();
    installCanvas(createMockWebGl2().gl);
}

function canvasElement(container: HTMLElement): HTMLCanvasElement {
    const canvas = container.querySelector('canvas');
    if (!canvas) {
        throw new Error('Expected a mounted GlazeCanvas.');
    }
    return canvas;
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('CameraControls', () => {
    it('drives the provider view through wheel zoom and middle-button pan', () => {
        installEngineEnvironment();
        const view = new View();
        const { container } = render(
            <GlazeProvider view={view}>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} />
                <CameraControls />
            </GlazeProvider>,
        );
        const canvas = canvasElement(container);

        canvas.dispatchEvent(
            new WheelEvent('wheel', {
                deltaY: -100,
                clientX: 150,
                clientY: 50,
                bubbles: true,
                cancelable: true,
            }),
        );
        expect(view.zoom).toBeCloseTo(1.1);
        expect(view.center.x).toBeCloseTo(1 - 1 / 1.1);
        expect(view.center.y).toBeCloseTo(0);

        canvas.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 1,
                pointerId: 1,
                clientX: 150,
                clientY: 50,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointermove', {
                button: 1,
                pointerId: 1,
                clientX: 200,
                clientY: 75,
            }),
        );

        expect(view.center.x).toBeCloseTo(1 - 2 / 1.1);
        expect(view.center.y).toBeCloseTo(0.5 / 1.1);
    });

    it('prefers an explicit view over the provider view', () => {
        installEngineEnvironment();
        const contextView = new View({ zoom: 2 });
        const explicitView = new View();
        const { container } = render(
            <GlazeProvider view={contextView}>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} />
                <CameraControls view={explicitView} />
            </GlazeProvider>,
        );

        canvasElement(container).dispatchEvent(
            new WheelEvent('wheel', {
                deltaY: -100,
                clientX: 100,
                clientY: 50,
                bubbles: true,
                cancelable: true,
            }),
        );

        expect(explicitView.zoom).toBeCloseTo(1.1);
        expect(contextView.zoom).toBe(2);
    });

    it('leaves the view untouched when both interactions are disabled', () => {
        installEngineEnvironment();
        const view = new View();
        const { container } = render(
            <GlazeProvider view={view}>
                <GlazeCanvas pipeline={EMPTY_PIPELINE} />
                <CameraControls enablePan={false} enableZoom={false} />
            </GlazeProvider>,
        );
        const canvas = canvasElement(container);

        canvas.dispatchEvent(
            new WheelEvent('wheel', {
                deltaY: -100,
                clientX: 150,
                clientY: 50,
                bubbles: true,
                cancelable: true,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointerdown', {
                button: 1,
                pointerId: 2,
                clientX: 100,
                clientY: 50,
            }),
        );
        canvas.dispatchEvent(
            new PointerEvent('pointermove', {
                button: 1,
                pointerId: 2,
                clientX: 150,
                clientY: 75,
            }),
        );

        expect(view.center).toEqual({ x: 0, y: 0 });
        expect(view.zoom).toBe(1);
    });
});
