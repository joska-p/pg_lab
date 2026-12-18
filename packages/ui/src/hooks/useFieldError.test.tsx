// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { ErrorAnnouncerProvider } from '../components/ErrorAnnouncerProvider';
import { liveRegionText } from '../components/liveRegionAssertions';
import { useFieldError } from './useFieldError';

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

function renderFieldError(initial: { invalid: boolean; errorId: string }) {
    return renderHook(
        ({ invalid, errorId }: { invalid: boolean; errorId: string }) =>
            useFieldError({ invalid, errorId }),
        {
            initialProps: initial,
            wrapper: ({ children }: { children: ReactNode }) => (
                <ErrorAnnouncerProvider>{children}</ErrorAnnouncerProvider>
            ),
        },
    );
}

describe('useFieldError', () => {
    it('points aria-describedby at the error only while invalid', () => {
        const { result, rerender } = renderFieldError({
            invalid: true,
            errorId: 'field-1-error',
        });

        expect(result.current.describedby).toBe('field-1-error');

        rerender({ invalid: false, errorId: 'field-1-error' });

        expect(result.current.describedby).toBeUndefined();
    });

    it('does not announce before interaction', () => {
        vi.useFakeTimers({ toFake: ['setTimeout'] });

        const errorId = 'field-1-error';
        const message = document.createElement('span');

        message.id = errorId;
        message.textContent = 'Ce champ est obligatoire.';
        document.body.append(message);

        renderFieldError({ invalid: true, errorId });

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(liveRegionText()).toBe('');
    });

    it('announces once after interaction, then stays silent until the field becomes valid again', () => {
        vi.useFakeTimers({ toFake: ['setTimeout'] });

        const errorId = 'field-1-error';
        const message = document.createElement('span');

        message.id = errorId;
        message.textContent = 'Ce champ est obligatoire.';
        document.body.append(message);

        const { result, rerender } = renderFieldError({
            invalid: false,
            errorId,
        });

        act(() => {
            result.current.markTouched();
        });

        rerender({ invalid: true, errorId });

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(liveRegionText()).toBe('Ce champ est obligatoire.');

        // Announce once: advancing time further must not repeat it.
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(liveRegionText()).toBe('Ce champ est obligatoire.');

        // A valid -> invalid cycle re-arms the announcement.
        rerender({ invalid: false, errorId });
        rerender({ invalid: true, errorId });

        act(() => {
            vi.advanceTimersByTime(500);
        });
        expect(liveRegionText()).toBe('Ce champ est obligatoire.');
    });

    it('does not announce when the field never becomes invalid after interaction', () => {
        vi.useFakeTimers({ toFake: ['setTimeout'] });

        renderFieldError({ invalid: false, errorId: 'field-1-error' });

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(liveRegionText()).toBe('');
    });
});
