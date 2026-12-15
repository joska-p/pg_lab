// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';

afterEach(cleanup);

describe('post-process controls', () => {
    it('describes the real frame pipeline without stateful reset or Step controls', () => {
        render(
            <GlazeProvider uniforms={new Uniforms({ uIntensity: 1 })} pointer={null}>
                <Controls />
            </GlazeProvider>,
        );

        expect(screen.queryByRole('button', { name: 'Step' })).toBeNull();
        expect(screen.queryByRole('button', { name: /reset/iu })).toBeNull();
        expect(screen.getByText('render-source → apply-vignette → display')).toBeTruthy();
        expect(screen.getByText('Every pass runs once per frame.')).toBeTruthy();
        expect(screen.getByText(/fixed at 512 × 512 pixels/u)).toBeTruthy();
    });
});
