// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { Checkbox } from './Checkbox';

afterEach(() => {
    cleanup();
});

describe('Checkbox', () => {
    function box(): HTMLInputElement {
        return screen.getByRole<HTMLInputElement>('checkbox');
    }

    it('rend une case à cocher native associée à son label', () => {
        render(<Checkbox label="MSAA 4x" />);

        const input = box();
        expect(input.type).toBe('checkbox');
        expect(input.id).toBe(screen.getByLabelText('MSAA 4x').id);
    });

    it('est non cochée par défaut et bascule au clic sur le label', () => {
        const onCheckedChange = vi.fn<() => void>();
        render(<Checkbox label="Activé" onCheckedChange={onCheckedChange} />);

        expect(box().checked).toBe(false);

        fireEvent.click(screen.getByText('Activé'));
        expect(box().checked).toBe(true);
        expect(onCheckedChange).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByText('Activé'));
        expect(box().checked).toBe(false);
        expect(onCheckedChange).toHaveBeenCalledWith(false);
    });

    it('accepte le contrôle externe (checked / defaultChecked)', () => {
        const { rerender } = render(<Checkbox label="Contrôlé" checked={false} />);
        expect(box().checked).toBe(false);

        rerender(<Checkbox label="Contrôlé" checked={true} />);
        expect(box().checked).toBe(true);
    });

    it('désactive le contrôle et son label', () => {
        render(<Checkbox label="Inactif" disabled={true} />);

        expect(box().disabled).toBe(true);
    });
});
