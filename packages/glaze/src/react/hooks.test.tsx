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
        expect(captured?.view).toBe(firstControllers?.view);
        expect(captured?.pointer).toBe(firstControllers?.pointer);
        expect(captured?.clock).toBe(firstControllers?.clock);
        expect(captured?.uniforms).toBe(firstControllers?.uniforms);
    });

    it('retains unrelated default controllers when one override changes', () => {
        const firstUniforms = new Uniforms();
        const secondUniforms = new Uniforms();
        let captured: GlazeControllers | undefined;
        const capture = (value: GlazeControllers) => (captured = value);
        const { rerender } = render(
            <GlazeProvider uniforms={firstUniforms}>
                <CaptureControllers onCapture={capture} />
            </GlazeProvider>,
        );
        const firstControllers = captured;

        rerender(
            <GlazeProvider uniforms={secondUniforms}>
                <CaptureControllers onCapture={capture} />
            </GlazeProvider>,
        );

        expect(firstControllers?.view).toBeInstanceOf(View);
        expect(captured).not.toBe(firstControllers);
        expect(captured?.uniforms).toBe(secondUniforms);
        expect(captured?.view).toBe(firstControllers?.view);
        expect(captured?.pointer).toBe(firstControllers?.pointer);
        expect(captured?.clock).toBe(firstControllers?.clock);
    });

    it('parks a default controller and resumes the same stateful instance', () => {
        const suppliedView = new View({ zoom: 4 });
        let captured: GlazeControllers | undefined;
        const capture = (value: GlazeControllers) => (captured = value);
        const { rerender } = render(
            <GlazeProvider>
                <CaptureControllers onCapture={capture} />
            </GlazeProvider>,
        );
        const defaultView = captured?.view;

        defaultView?.zoomAt(2, { x: 0, y: 0 });

        rerender(
            <GlazeProvider view={suppliedView}>
                <CaptureControllers onCapture={capture} />
            </GlazeProvider>,
        );
        expect(captured?.view).toBe(suppliedView);

        rerender(
            <GlazeProvider view={null}>
                <CaptureControllers onCapture={capture} />
            </GlazeProvider>,
        );
        expect(captured?.view).toBeNull();

        rerender(
            <GlazeProvider>
                <CaptureControllers onCapture={capture} />
            </GlazeProvider>,
        );
        expect(captured?.view).toBe(defaultView);
        expect(captured?.view?.zoom).toBe(2);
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
        ).toThrow(/useView: controller is disabled/u);
        expect(() =>
            render(
                <GlazeProvider pointer={null}>
                    <PointerProbe />
                </GlazeProvider>,
            ),
        ).toThrow(/usePointer: controller is disabled/u);
        expect(() =>
            render(
                <GlazeProvider clock={null}>
                    <ClockProbe />
                </GlazeProvider>,
            ),
        ).toThrow(/useClock: controller is disabled/u);
    });

    it('rejects controller access outside a provider', () => {
        expect(() => render(<ControllersProbe />)).toThrow(
            /Glaze hooks must be called inside a <GlazeProvider>/u,
        );
    });
});
