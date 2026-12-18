// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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

    it('writes vignette intensity through the Uniforms store', () => {
        const uniforms = new Uniforms({ uIntensity: 1 });

        render(
            <GlazeProvider uniforms={uniforms} pointer={null}>
                <Controls />
            </GlazeProvider>,
        );

        fireEvent.change(screen.getByRole('slider', { name: 'Vignette intensity' }), {
            target: { value: '0.4' },
        });

        expect(uniforms.get('uIntensity')).toBe(0.4);
    });

    it('reflects external vignette intensity changes in the slider', () => {
        const uniforms = new Uniforms({ uIntensity: 1 });

        render(
            <GlazeProvider uniforms={uniforms} pointer={null}>
                <Controls />
            </GlazeProvider>,
        );

        act(() => {
            uniforms.set('uIntensity', 0.4);
        });

        expect(screen.getByRole('slider', { name: 'Vignette intensity' })).toHaveProperty(
            'value',
            '0.4',
        );
    });
});
