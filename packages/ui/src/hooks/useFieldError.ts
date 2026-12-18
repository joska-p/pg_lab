import { useEffect, useRef } from 'react';

import { useErrorAnnouncer } from './useErrorAnnouncer';

/**
 * Field error plumbing for `useFieldError` adopters (T6).
 *
 * Returns `aria-describedby` pointing at the error element only while the field is invalid, and
 * unlocks a single delayed announcement (~500 ms) once the user has interacted with the field. No
 * announcement fires before interaction.
 */

interface UseFieldErrorOptions {
    /** Whether the field is currently invalid. */
    invalid: boolean;
    /** Id of the element holding the error message (announced when invalid). Omit when none. */
    errorId?: string;
}

interface UseFieldErrorReturn {
    /** Value for `aria-describedby`: the error id only while `invalid`. */
    describedby: string | undefined;
    /** Call when the user interacts with the field (blur/change). Unlocks announcements. */
    markTouched: () => void;
}

const ANNOUNCE_DELAY_MS = 500;

export function useFieldError({ invalid, errorId }: UseFieldErrorOptions): UseFieldErrorReturn {
    const { announce } = useErrorAnnouncer();
    const touched = useRef(false);
    const announced = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Refs synced after every render so handlers and effects always read the
    // latest callback / prop without listing them as effect dependencies.
    const announceRef = useRef(announce);
    const errorIdRef = useRef(errorId);

    useEffect(() => {
        announceRef.current = announce;
        errorIdRef.current = errorId;
    });

    const describedby = invalid ? errorId : undefined;

    // Stable scheduler closure, reassigned only when validity changes. It reads
    // refs only, so it never needs to be an effect dependency. Guards against
    // double scheduling and double announcement.
    const scheduleRef = useRef<() => void>(() => {});

    useEffect(() => {
        if (!invalid) {
            announced.current = false;
        }

        scheduleRef.current = () => {
            if (timer.current !== null) {
                return;
            }

            if (!invalid || !touched.current || announced.current) {
                return;
            }

            const currentErrorId = errorIdRef.current;

            if (!currentErrorId) {
                return;
            }

            timer.current = setTimeout(() => {
                const message = document.getElementById(currentErrorId)?.textContent ?? '';

                if (message && !announced.current) {
                    announceRef.current(message);
                    announced.current = true;
                }

                timer.current = null;
            }, ANNOUNCE_DELAY_MS);
        };

        scheduleRef.current();

        return () => {
            if (timer.current !== null) {
                clearTimeout(timer.current);
                timer.current = null;
            }
        };
    }, [invalid]);

    /**
     * Call when the user interacts with the field (blur/change). If the field is already invalid,
     * the delayed announcement can now fire.
     */
    function markTouched() {
        if (touched.current) {
            return;
        }

        touched.current = true;
        scheduleRef.current();
    }

    return { describedby, markTouched };
}
