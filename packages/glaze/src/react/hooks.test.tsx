// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { Uniforms } from '../core/pipeline/Uniforms.ts';
import { Pointer } from '../core/pointer/Pointer.ts';
import { Clock } from '../core/time/Clock.ts';
import { View } from '../core/view/View.ts';
import { GlazeProvider } from './GlazeProvider.tsx';
import { useClock, useGlazeControllers, usePointer, useUniforms, useView } from './hooks.ts';
import type { GlazeControllers } from './types.ts';

function CaptureControllers({ onCapture }: { onCapture: (value: GlazeControllers) => void }) {
    onCapture(useGlazeControllers());
    return null;
}

function ViewProbe() {
    useView();
    return null;
}

function PointerProbe() {
    usePointer();
    return null;
}

function ClockProbe() {
    useClock();
    return null;
}

function ControllersProbe() {
    useGlazeControllers();
    return null;
}

function UniformsProbe() {
    const uniforms = useUniforms();
    return <output>{String(uniforms.get('uValue'))}</output>;
}

afterEach(() => {
    cleanup();
});

describe('Glaze React hooks', () => {
    it('creates shared default controllers that survive provider rerenders', () => {
        let captured: GlazeControllers | undefined;
        const { rerender } = render(
            <GlazeProvider>
                <CaptureControllers onCapture={(value) => (captured = value)} />
            </GlazeProvider>,
        );
        const firstControllers = captured;
        expect(firstControllers?.view).toBeInstanceOf(View);
        expect(firstControllers?.pointer).toBeInstanceOf(Pointer);
        expect(firstControllers?.clock).toBeInstanceOf(Clock);
        expect(firstControllers?.uniforms).toBeInstanceOf(Uniforms);

        rerender(
            <GlazeProvider>
                <CaptureControllers onCapture={(value) => (captured = value)} />
            </GlazeProvider>,
        );
        expect(captured).toBe(firstControllers);
    });

    it('honors explicit controllers and disabled controllers', () => {
        const view = new View({ zoom: 2 });
        const uniforms = new Uniforms({ uValue: 4 });
        let captured: GlazeControllers | undefined;

        render(
            <GlazeProvider view={view} pointer={null} clock={null} uniforms={uniforms}>
                <CaptureControllers onCapture={(value) => (captured = value)} />
                <UniformsProbe />
            </GlazeProvider>,
        );

        expect(captured).toEqual({ view, pointer: null, clock: null, uniforms });
        expect(uniforms.get('uValue')).toBe(4);
    });

    it('rejects access to disabled controllers with the hook name', () => {
        expect(() =>
            render(
                <GlazeProvider view={null}>
                    <ViewProbe />
                </GlazeProvider>,
            ),
        ).toThrow(/useView: controller is disabled/);
        expect(() =>
            render(
                <GlazeProvider pointer={null}>
                    <PointerProbe />
                </GlazeProvider>,
            ),
        ).toThrow(/usePointer: controller is disabled/);
        expect(() =>
            render(
                <GlazeProvider clock={null}>
                    <ClockProbe />
                </GlazeProvider>,
            ),
        ).toThrow(/useClock: controller is disabled/);
    });

    it('rejects controller access outside a provider', () => {
        expect(() => render(<ControllersProbe />)).toThrow(
            /Glaze hooks must be called inside a <GlazeProvider>/,
        );
    });
});
