import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

import { ErrorAnnouncerContext } from '../hooks/useErrorAnnouncer';

/**
 * A single `aria-live="polite"` live region per page, exposed through context so fields can
 * announce errors to assistive technologies without adding visible UI.
 *
 * The region is created at most once per page: on mount we query for an existing one (e.g. left
 * over from a StrictMode pass) and reuse it, so no duplicate is ever created. The region is never
 * torn down on unmount, which is what makes the StrictMode guard real — React may unmount and
 * remount the provider, but the live region survives.
 */

const LIVE_REGION_SELECTOR = '[aria-live="polite"].visually-hidden';

export function ErrorAnnouncerProvider({ children }: { children: ReactNode }) {
    const regionRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        // Verify an existing region before creating one: this is the
        // StrictMode double-creation guard.
        let region = document.querySelector<HTMLElement>(LIVE_REGION_SELECTOR);

        if (!region) {
            region = document.createElement('div');
            region.className = 'visually-hidden';
            region.setAttribute('aria-live', 'polite');
            region.setAttribute('aria-atomic', 'true');
            document.body.append(region);
        }

        regionRef.current = region;

        // Intentional: do not remove the region on unmount. A StrictMode
        // remount must find and reuse the same region, not create a second.
    }, []);

    /**
     * Set the live region text so the error is announced once. Clearing first makes a repeated
     * message re-announce.
     */
    const announce = (message: string) => {
        const region = regionRef.current;

        if (!region || !message) {
            return;
        }

        region.textContent = '';
        void region.getBoundingClientRect();
        region.textContent = message;
    };

    return (
        <ErrorAnnouncerContext.Provider value={{ announce }}>
            {children}
        </ErrorAnnouncerContext.Provider>
    );
}
