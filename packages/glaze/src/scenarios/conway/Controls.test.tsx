// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { Uniforms } from '../../core/pipeline/Uniforms.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';

afterEach(cleanup);

function renderControls(uniforms: Uniforms): void {
    render(
        <GlazeProvider uniforms={uniforms} pointer={null} view={null}>
            <Controls />
        </GlazeProvider>,
    );
}

describe('Conway controls', () => {
    it('round-trips brush radius and grid visibility through the uniform store', () => {
        const uniforms = new Uniforms({ uBrushRadius: 1.5, uShowGrid: 0 });

        renderControls(uniforms);

        const slider = screen.getByRole('slider', { name: 'Brush radius' });

        fireEvent.change(slider, { target: { value: '2.5' } });
        expect(uniforms.get('uBrushRadius')).toBe(2.5);

        const checkbox = screen.getByRole('checkbox', { name: 'Show grid' });

        fireEvent.click(checkbox);
        expect(uniforms.get('uShowGrid')).toBe(1);
        fireEvent.click(checkbox);
        expect(uniforms.get('uShowGrid')).toBe(0);
    });

    it('round-trips the erase brush through the numeric uniform store', () => {
        const uniforms = new Uniforms({ uBrushErase: 0 });

        renderControls(uniforms);

        const checkbox = screen.getByRole('checkbox', { name: 'Erase brush' });

        if (!(checkbox instanceof HTMLInputElement)) {
            throw new Error('Expected the erase brush checkbox.');
        }

        expect(checkbox.checked).toBe(false);
        fireEvent.click(checkbox);
        expect(uniforms.get('uBrushErase')).toBe(1);
        expect(checkbox.checked).toBe(true);

        fireEvent.click(checkbox);
        expect(uniforms.get('uBrushErase')).toBe(0);
        expect(checkbox.checked).toBe(false);
    });
});
