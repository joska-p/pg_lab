// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { Slider } from './Slider';

afterEach(() => {
    cleanup();
});

describe('Slider', () => {
    function range(): HTMLInputElement {
        return screen.getByRole<HTMLInputElement>('slider');
    }

    it('rend un <input type="range"> natif relié à son label et à son output', () => {
        render(<Slider label="Gain" min={0} max={100} onValueChange={vi.fn<() => void>()} />);

        const input = range();
        expect(input.type).toBe('range');
        expect(input.id).toBe(screen.getByLabelText('Gain').id);
        // Valeur par défaut = min, affichée dans l'output.
        screen.getByText('0');
    });

    it('met à jour aria-valuenow, valuemin, valuemax, valuetext et le texte affiché', () => {
        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                step={1}
                defaultValue={25}
                onValueChange={vi.fn<() => void>()}
            />,
        );

        const input = range();
        expect(input.getAttribute('aria-valuemin')).toBe('0');
        expect(input.getAttribute('aria-valuemax')).toBe('100');
        expect(input.getAttribute('aria-valuenow')).toBe('25');
        expect(input.getAttribute('aria-valuetext')).toBe('25');
        screen.getByText('25');
    });

    it('remonte la valeur, clampée aux bornes', () => {
        const onValueChange = vi.fn<() => void>();
        render(<Slider label="Gain" min={0} max={100} step={10} onValueChange={onValueChange} />);

        fireEvent.input(range(), { target: { value: '37' } });
        expect(onValueChange).toHaveBeenCalledWith(37);

        fireEvent.input(range(), { target: { value: '150' } });
        expect(onValueChange).toHaveBeenCalledWith(100);
    });

    it('reste piloté par la valeur externe', () => {
        const { rerender } = render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                value={30}
                onValueChange={vi.fn<() => void>()}
            />,
        );
        expect(range().getAttribute('aria-valuenow')).toBe('30');

        rerender(
            <Slider
                label="Gain"
                min={0}
                max={100}
                value={70}
                onValueChange={vi.fn<() => void>()}
            />,
        );
        expect(range().getAttribute('aria-valuenow')).toBe('70');
    });

    it('désactive le contrôle natif', () => {
        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                disabled={true}
                onValueChange={vi.fn<() => void>()}
            />,
        );
        expect(range().disabled).toBe(true);
    });
});
