// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { Engine } from '../../core/engine/Engine.ts';
import { Clock } from '../../core/time/Clock.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { useEngine } from '../../react/hooks.ts';
import { createMockWebGl2, installAnimationFrames, installCanvas } from '../../tests/webgl2Mock.ts';
import { Controls } from './Controls.tsx';
import { Scene } from './Scene.tsx';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('SpeedLab controls', () => {
    it('round-trips the tick rate in hertz', () => {
        const clock = new Clock({ tickIntervalSeconds: 1 / 8 });

        render(
            <GlazeProvider clock={clock} pointer={null} view={null}>
                <Controls />
            </GlazeProvider>,
        );

        const slider = screen.getByRole('slider', { name: 'Tick rate (Hz)' });

        if (!(slider instanceof HTMLInputElement)) {
            throw new Error('Expected the tick rate input.');
        }

        expect(slider.value).toBe('8');
        expect(slider.min).toBe('1');
        expect(slider.max).toBe('30');
        expect(slider.step).toBe('1');

        fireEvent.change(slider, { target: { value: '12' } });

        expect(clock.tickIntervalSeconds).toBe(1 / 12);
        expect(slider.value).toBe('12');
    });

    it('resets time and explicitly invalidates a paused Engine', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const clock = new Clock({ tickIntervalSeconds: 1 / 8 });

        clock.advance(0);
        clock.advance(1000);
        clock.pause();
        let engine: Engine | null = null;

        function CaptureEngine() {
            engine = useEngine();

            return null;
        }

        render(
            <GlazeProvider clock={clock} pointer={null} view={null}>
                <Controls />
                <Scene />
                <CaptureEngine />
            </GlazeProvider>,
        );

        if (!engine) {
            throw new Error('Expected a published Engine.');
        }

        const invalidate = vi.spyOn(engine, 'invalidate');

        expect(clock.tickCount).toBe(8);
        expect(clock.elapsedSeconds).toBe(1);

        fireEvent.click(screen.getByRole('button', { name: 'Reset time' }));

        expect(clock.tickCount).toBe(0);
        expect(clock.elapsedSeconds).toBe(0);
        expect(clock.isPaused).toBe(true);
        expect(clock.tickIntervalSeconds).toBe(1 / 8);
        expect(invalidate).toHaveBeenCalledOnce();
    });
});
