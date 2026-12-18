// @vitest-environment jsdom

import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { useErrorAnnouncer } from '../hooks/useErrorAnnouncer';
import { ErrorAnnouncerProvider } from './ErrorAnnouncerProvider';
import { liveRegionCount, liveRegionText } from './liveRegionAssertions';

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

const announceRef: { current: ((message: string) => void) | null } = {
    current: null,
};

/** Renders nothing but captures the announcer so tests can drive it directly. */
function AnnouncerProbe(): null {
    const { announce } = useErrorAnnouncer();

    useEffect(() => {
        announceRef.current = announce;
    });

    return null;
}

function getAnnounce(): (message: string) => void {
    if (announceRef.current === null) {
        throw new Error('announcer was not captured');
    }

    return announceRef.current;
}

describe('ErrorAnnouncerProvider', () => {
    it('creates exactly one polite visually-hidden live region per page', () => {
        render(
            <ErrorAnnouncerProvider>
                <div />
            </ErrorAnnouncerProvider>,
        );

        expect(liveRegionCount()).toBe(1);

        const region = document.querySelector<HTMLElement>('[aria-live="polite"].visually-hidden');

        expect(region).not.toBeNull();
        expect(region?.getAttribute('class')).toBe('visually-hidden');
        expect(region?.getAttribute('aria-live')).toBe('polite');
        expect(region?.getAttribute('aria-atomic')).toBe('true');
    });

    it('reuses the existing region under StrictMode instead of duplicating it', () => {
        // React 19 StrictMode mounts, unmounts, then remounts the provider.
        // With the region never torn down, the remount must reuse it, so the
        // total stays at exactly one.
        render(
            <StrictMode>
                <ErrorAnnouncerProvider>
                    <div />
                </ErrorAnnouncerProvider>
            </StrictMode>,
        );

        expect(liveRegionCount()).toBe(1);
    });

    it('announces a message through the live region', () => {
        render(
            <ErrorAnnouncerProvider>
                <AnnouncerProbe />
            </ErrorAnnouncerProvider>,
        );

        act(() => {
            getAnnounce()('Merci de corriger ce champ.');
        });

        expect(liveRegionText()).toBe('Merci de corriger ce champ.');
    });

    it('updates the live region when a new message is announced', () => {
        const { rerender } = render(
            <ErrorAnnouncerProvider>
                <AnnouncerProbe />
            </ErrorAnnouncerProvider>,
        );

        act(() => {
            rerender(
                <ErrorAnnouncerProvider>
                    <AnnouncerProbe />
                </ErrorAnnouncerProvider>,
            );
            getAnnounce()('Encore.');
        });

        expect(liveRegionText()).toBe('Encore.');
    });
});
