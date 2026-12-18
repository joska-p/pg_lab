// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { ErrorAnnouncerProvider } from '../components/ErrorAnnouncerProvider';
import { liveRegionText } from '../components/liveRegionAssertions';
import { useFieldInvalid } from './useFieldInvalid';

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

function renderFieldInvalid(initial: { invalid: boolean; errorId?: string }) {
    return renderHook(
        ({ invalid, errorId }: { invalid: boolean; errorId?: string }) =>
            useFieldInvalid({ invalid, errorId }),
        {
            initialProps: initial,
            wrapper: ({ children }: { children: ReactNode }) => (
                <ErrorAnnouncerProvider>{children}</ErrorAnnouncerProvider>
            ),
        },
    );
}

describe('useFieldInvalid', () => {
    it('starts aria-invalid at false and describes nothing before interaction', () => {
        const { result } = renderFieldInvalid({
            invalid: true,
            errorId: 'field-1-error',
        });

        expect(result.current.ariaInvalid).toBe(false);
        expect(result.current.describedby).toBeUndefined();
    });

    it('does not announce before interaction', () => {
        vi.useFakeTimers({ toFake: ['setTimeout'] });

        const errorId = 'field-1-error';
        const message = document.createElement('span');

        message.id = errorId;
        message.textContent = 'Ce champ est obligatoire.';
        document.body.append(message);

        renderFieldInvalid({ invalid: true, errorId });

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(liveRegionText()).toBe('');
    });

    it('sets aria-invalid true and announces once after interaction', () => {
        vi.useFakeTimers({ toFake: ['setTimeout'] });

        const errorId = 'field-1-error';
        const message = document.createElement('span');

        message.id = errorId;
        message.textContent = 'Ce champ est obligatoire.';
        document.body.append(message);

        const { result, rerender } = renderFieldInvalid({
            invalid: false,
            errorId,
        });

        act(() => {
            result.current.markTouched();
        });

        // Interacted but valid: aria-invalid stays false, nothing announced.
        expect(result.current.ariaInvalid).toBe(false);
        expect(liveRegionText()).toBe('');

        // Become invalid after interaction: aria-invalid flips true, announce fires.
        act(() => {
            rerender({ invalid: true, errorId });
        });

        expect(result.current.ariaInvalid).toBe(true);
        expect(result.current.describedby).toBe(errorId);

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(liveRegionText()).toBe('Ce champ est obligatoire.');

        // Announce once: advancing time further must not repeat it.
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(liveRegionText()).toBe('Ce champ est obligatoire.');
    });

    it('clears aria-invalid when the field becomes valid again after interaction', () => {
        const { result, rerender } = renderFieldInvalid({
            invalid: false,
            errorId: 'field-1-error',
        });

        act(() => {
            result.current.markTouched();
        });

        act(() => {
            rerender({ invalid: true, errorId: 'field-1-error' });
        });
        expect(result.current.ariaInvalid).toBe(true);

        act(() => {
            rerender({ invalid: false, errorId: 'field-1-error' });
        });
        expect(result.current.ariaInvalid).toBe(false);
        expect(result.current.describedby).toBeUndefined();
    });

    it('re-arms the announcement on a valid -> invalid cycle', () => {
        vi.useFakeTimers({ toFake: ['setTimeout'] });

        const errorId = 'field-1-error';
        const message = document.createElement('span');

        message.id = errorId;
        message.textContent = 'Ce champ est obligatoire.';
        document.body.append(message);

        const { result, rerender } = renderFieldInvalid({
            invalid: false,
            errorId,
        });

        act(() => {
            result.current.markTouched();
        });

        act(() => {
            rerender({ invalid: true, errorId });
        });
        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(liveRegionText()).toBe('Ce champ est obligatoire.');

        act(() => {
            rerender({ invalid: false, errorId });
            rerender({ invalid: true, errorId });
        });
        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(liveRegionText()).toBe('Ce champ est obligatoire.');
    });

    it('describes nothing when there is no error message even if invalid', () => {
        const { result } = renderFieldInvalid({
            invalid: true,
        });

        act(() => {
            result.current.markTouched();
        });

        expect(result.current.ariaInvalid).toBe(true);
        expect(result.current.describedby).toBeUndefined();
    });
});
