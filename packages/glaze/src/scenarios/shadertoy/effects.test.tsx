// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { Engine } from '../../core/engine/Engine.ts';
import { Clock } from '../../core/time/Clock.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';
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

describe('Shadertoy effects', () => {
    it('recreates the Engine while retaining controller state when effects change', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const clock = new Clock();

        clock.advance(0);
        clock.advance(1000);
        clock.pause();
        let engine: Engine | null = null;

        function CaptureEngine() {
            engine = useEngine();

            return null;
        }

        function Harness() {
            const [isEffectsEnabled, setIsEffectsEnabled] = useState(false);

            return (
                <GlazeProvider clock={clock} view={null}>
                    <Controls
                        isEffectsEnabled={isEffectsEnabled}
                        onEffectsEnabledChange={setIsEffectsEnabled}
                    />
                    <Scene isEffectsEnabled={isEffectsEnabled} />
                    <CaptureEngine />
                </GlazeProvider>
            );
        }

        render(<Harness />);

        if (!engine) {
            throw new Error('Expected a published Engine.');
        }

        const initialEngine = engine;
        const initialElapsedSeconds = clock.elapsedSeconds;

        fireEvent.click(screen.getByRole('checkbox', { name: 'Effects' }));

        expect(engine).not.toBeNull();
        expect(engine).not.toBe(initialEngine);
        expect(clock.elapsedSeconds).toBe(initialElapsedSeconds);
        expect(clock.isPaused).toBe(true);
        expect(screen.getByRole('checkbox', { name: 'Effects' })).toHaveProperty('checked', true);
    });

    it('resets time and invalidates the paused Engine', () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);
        const clock = new Clock();

        clock.advance(0);
        clock.advance(1000);
        clock.pause();
        let engine: Engine | null = null;

        function CaptureEngine() {
            engine = useEngine();

            return null;
        }

        render(
            <GlazeProvider clock={clock} view={null}>
                <Controls isEffectsEnabled={false} onEffectsEnabledChange={() => {}} />
                <GlazeCanvas pipeline={{ passes: [] }} />
                <CaptureEngine />
            </GlazeProvider>,
        );

        if (!engine) {
            throw new Error('Expected a published Engine.');
        }

        const invalidate = vi.spyOn(engine, 'invalidate');

        fireEvent.click(screen.getByRole('button', { name: 'Reset time' }));

        expect(clock.elapsedSeconds).toBe(0);
        expect(clock.tickCount).toBe(0);
        expect(clock.isPaused).toBe(true);
        expect(invalidate).toHaveBeenCalledOnce();
    });
});
