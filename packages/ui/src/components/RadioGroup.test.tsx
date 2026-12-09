// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { RadioGroup } from './RadioGroup';

function radio(name: string): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>('radio', { name });
}

afterEach(() => {
    cleanup();
});

describe('RadioGroup', () => {
    it('rend des boutons radio natifs dans un groupe', () => {
        render(
            <RadioGroup
                label="Précision"
                options={['float16', 'float32', 'float64']}
                onValueChange={vi.fn<() => void>()}
            />,
        );

        expect(screen.getByRole('radiogroup')).toBeDefined();
        expect(radio('float16')).toBeDefined();
        expect(radio('float32')).toBeDefined();
        expect(radio('float64')).toBeDefined();
    });

    it('sélectionne la valeur par défaut et la signale au changement', () => {
        const onValueChange = vi.fn<() => void>();
        render(
            <RadioGroup
                label="Précision"
                options={[
                    { value: 'float16', label: '16 bits' },
                    { value: 'float32', label: '32 bits' },
                ]}
                defaultValue="float32"
                onValueChange={onValueChange}
            />,
        );

        expect(radio('32 bits').checked).toBe(true);

        fireEvent.click(screen.getByLabelText('16 bits'));
        expect(onValueChange).toHaveBeenCalledWith('float16');
        expect(radio('16 bits').checked).toBe(true);
    });

    it('reste piloté par la valeur externe', () => {
        const { rerender } = render(
            <RadioGroup
                label="Précision"
                options={['float16', 'float32']}
                value="float16"
                onValueChange={vi.fn<() => void>()}
            />,
        );
        expect(radio('float16').checked).toBe(true);

        rerender(
            <RadioGroup
                label="Précision"
                options={['float16', 'float32']}
                value="float32"
                onValueChange={vi.fn<() => void>()}
            />,
        );
        expect(radio('float32').checked).toBe(true);
    });

    it('désactive tous les boutons', () => {
        render(<RadioGroup label="Précision" options={['float16', 'float32']} disabled={true} />);

        expect(radio('float16').disabled).toBe(true);
        expect(radio('float32').disabled).toBe(true);
    });
});
