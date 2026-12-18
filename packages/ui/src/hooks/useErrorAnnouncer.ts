import { createContext, useContext } from 'react';

/**
 * A single `aria-live="polite"` live region per page, exposed through context so fields can
 * announce errors to assistive technologies without adding visible UI.
 */

interface ErrorAnnouncerContextValue {
    announce: (message: string) => void;
}

export const ErrorAnnouncerContext = createContext<ErrorAnnouncerContextValue | null>(null);

/** Consume the announcer. Throws outside a provider, which is a programming error. */
export function useErrorAnnouncer(): ErrorAnnouncerContextValue {
    const context = useContext(ErrorAnnouncerContext);

    if (context === null) {
        throw new Error('useErrorAnnouncer must be used within an ErrorAnnouncerProvider');
    }

    return context;
}
