// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2, installAnimationFrames, installCanvas } from '../tests/webgl2Mock.ts';
import { Scenario as Conway } from './conway/Scenario.tsx';
import { Scenario as Fractal } from './fractal/Scenario.tsx';
import { Scenario as PostProcess } from './post-process/Scenario.tsx';
import { Scenario as Shadertoy } from './shadertoy/Scenario.tsx';
import { Scenario as SpeedLab } from './speedlab/Scenario.tsx';
import type { ScenarioProps } from './types.ts';

const SCENARIOS = [
    ['Conway', Conway],
    ['Fractal', Fractal],
    ['Shadertoy', Shadertoy],
    ['SpeedLab', SpeedLab],
    ['post-process', PostProcess],
] as const satisfies readonly [string, React.ComponentType<ScenarioProps>][];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('scenario smoke', () => {
    it.each(SCENARIOS)('%s constructs, reports setup errors, and disposes', (_name, Scenario) => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        const mock = createMockWebGl2();

        installCanvas(mock.gl);

        const firstMount = render(<Scenario selector={null} />);

        expect(firstMount.container.querySelector('canvas')).not.toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();
        const programCount = mock.calls.filter(({ method }) => method === 'createProgram').length;

        expect(programCount).toBeGreaterThan(0);

        firstMount.unmount();
        expect(mock.deletions.programs).toHaveLength(programCount);

        installCanvas(null);
        const failedMount = render(<Scenario selector={null} />);

        expect(screen.getByRole('alert').textContent).toMatch(/WebGL2/u);
        failedMount.unmount();
    });
});
