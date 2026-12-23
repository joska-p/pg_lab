// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { Slider } from './Slider';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function stubCoarsePointer() {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(pointer: coarse)',
        media: query,
        onchange: null,
        addEventListener: vi.fn<() => void>(),
        removeEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => void>(),
    }));
}

function range(): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>('slider');
}

function valueField(name = 'Gain value'): HTMLInputElement {
    return screen.getByRole<HTMLInputElement>('textbox', { name });
}

describe('Slider', () => {
    it('renders a native range linked to its label and an editable value field', () => {
        render(<Slider label="Gain" min={0} max={100} onValueChange={vi.fn<() => void>()} />);

        const input = range();
        const value = valueField();

        expect(input.type).toBe('range');
        expect(input.id).toBe(screen.getByLabelText('Gain').id);
        expect(value.type).toBe('text');
        expect(value.value).toBe('0');
    });

    it('reflects aria value attributes and the displayed value', () => {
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
        expect(valueField().value).toBe('25');
    });

    it('reports dragged values clamped to the bounds', () => {
        const onValueChange = vi.fn<() => void>();

        render(<Slider label="Gain" min={0} max={100} step={10} onValueChange={onValueChange} />);

        fireEvent.input(range(), { target: { value: '37' } });
        expect(onValueChange).toHaveBeenCalledWith(37);

        fireEvent.input(range(), { target: { value: '150' } });
        expect(onValueChange).toHaveBeenCalledWith(100);
    });

    it('follows the external value when controlled', () => {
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
        expect(valueField().value).toBe('30');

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
        expect(valueField().value).toBe('70');
    });

    it('disables both the range and the value field', () => {
        render(
            <Slider label="Gain" min={0} max={100} disabled onValueChange={vi.fn<() => void>()} />,
        );

        expect(range().disabled).toBe(true);
        expect(valueField().disabled).toBe(true);
    });

    it('commits typed values on Enter and clamps them on blur', () => {
        const onValueChange = vi.fn<() => void>();

        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                defaultValue={10}
                onValueChange={onValueChange}
            />,
        );

        const value = valueField();

        act(() => {
            value.focus();
        });
        fireEvent.change(value, { target: { value: '42' } });
        expect(onValueChange).not.toHaveBeenCalled();

        fireEvent.keyDown(value, { key: 'Enter' });
        expect(onValueChange).toHaveBeenCalledExactlyOnceWith(42);
        expect(value.value).toBe('42');

        fireEvent.change(value, { target: { value: '150' } });
        fireEvent.blur(value);
        expect(onValueChange).toHaveBeenLastCalledWith(100);
        expect(value.value).toBe('100');
    });

    it('reverts invalid drafts and cancels editing on Escape', () => {
        const onValueChange = vi.fn<() => void>();

        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                defaultValue={25}
                onValueChange={onValueChange}
            />,
        );

        const value = valueField();

        fireEvent.change(value, { target: { value: 'nope' } });
        fireEvent.blur(value);
        expect(value.value).toBe('25');
        expect(onValueChange).not.toHaveBeenCalled();

        fireEvent.change(value, { target: { value: '60' } });
        fireEvent.keyDown(value, { key: 'Escape' });
        expect(value.value).toBe('25');
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('accepts a decimal comma while typing', () => {
        const onValueChange = vi.fn<() => void>();

        render(<Slider label="Gain" min={0} max={1} step={0.01} onValueChange={onValueChange} />);

        const value = valueField();

        fireEvent.change(value, { target: { value: '0,55' } });
        fireEvent.blur(value);

        expect(onValueChange).toHaveBeenCalledExactlyOnceWith(0.55);
        expect(value.value).toBe('0.55');
    });

    it('steps the value with ArrowUp and ArrowDown in the value field', () => {
        const onValueChange = vi.fn<() => void>();

        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                step={5}
                defaultValue={25}
                onValueChange={onValueChange}
            />,
        );

        const value = valueField();

        fireEvent.keyDown(value, { key: 'ArrowUp' });
        expect(onValueChange).toHaveBeenLastCalledWith(30);
        expect(value.value).toBe('30');

        fireEvent.keyDown(value, { key: 'ArrowDown' });
        expect(onValueChange).toHaveBeenLastCalledWith(25);
        expect(value.value).toBe('25');
    });

    it('replaces the range with a stepper on coarse pointers', () => {
        stubCoarsePointer();
        const onValueChange = vi.fn<() => void>();

        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                step={5}
                defaultValue={25}
                onValueChange={onValueChange}
            />,
        );

        expect(screen.queryByRole('slider')).toBeNull();

        const value = valueField('Gain');
        const decrease = screen.getByRole<HTMLButtonElement>('button', { name: 'Decrease Gain' });
        const increase = screen.getByRole<HTMLButtonElement>('button', { name: 'Increase Gain' });

        expect(value.id).toBe(screen.getByLabelText('Gain').id);
        expect(value.value).toBe('25');

        fireEvent.click(increase);
        expect(onValueChange).toHaveBeenLastCalledWith(30);
        expect(value.value).toBe('30');

        fireEvent.click(decrease);
        expect(onValueChange).toHaveBeenLastCalledWith(25);
        expect(value.value).toBe('25');
    });

    it('commits an in-progress draft before stepping on coarse pointers', () => {
        stubCoarsePointer();
        const onValueChange = vi.fn<() => void>();

        render(
            <Slider
                label="Gain"
                min={0}
                max={100}
                step={5}
                defaultValue={25}
                onValueChange={onValueChange}
            />,
        );

        const value = valueField('Gain');
        const increase = screen.getByRole<HTMLButtonElement>('button', { name: 'Increase Gain' });

        act(() => {
            value.focus();
        });
        fireEvent.change(value, { target: { value: '50' } });

        act(() => {
            increase.focus();
        });
        fireEvent.click(increase);

        expect(onValueChange).toHaveBeenLastCalledWith(55);
        expect(value.value).toBe('55');
    });

    it('disables the steppers at the bounds on coarse pointers', () => {
        stubCoarsePointer();

        render(<Slider label="Gain" min={0} max={10} step={5} defaultValue={10} />);

        const decrease = screen.getByRole<HTMLButtonElement>('button', { name: 'Decrease Gain' });
        const increase = screen.getByRole<HTMLButtonElement>('button', { name: 'Increase Gain' });

        expect(increase.disabled).toBe(true);
        expect(decrease.disabled).toBe(false);

        fireEvent.click(decrease);
        expect(increase.disabled).toBe(false);
        expect(decrease.disabled).toBe(false);
    });
});
