// @vitest-environment jsdom

import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { Controls } from './Controls';

afterEach(cleanup);

describe('equalizer controls', () => {
    it('uses Uniforms as the source of truth for sliders', () => {
        const uniforms = new Uniforms({ uDivisions: 5, uLightness: 0.7, uChroma: 0.15 });

        render(
            <GlazeProvider uniforms={uniforms} clock={null}>
                <Controls />
            </GlazeProvider>,
        );

        expect(screen.getByRole('slider', { name: 'Divisions' })).toHaveProperty('value', '5');
        expect(screen.getByRole('slider', { name: 'Chroma' })).toHaveProperty('value', '0.15');
        expect(screen.getByRole('slider', { name: 'Lightness' })).toHaveProperty('value', '0.7');

        fireEvent.change(screen.getByRole('slider', { name: 'Divisions' }), {
            target: { value: '12' },
        });
        expect(uniforms.get('uDivisions')).toBe(12);

        act(() => {
            uniforms.set('uChroma', 0.25);
        });
        expect(screen.getByRole('slider', { name: 'Chroma' })).toHaveProperty('value', '0.25');
    });
});
