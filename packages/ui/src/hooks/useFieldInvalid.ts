import { useState } from 'react';

import { useFieldError } from './useFieldError';

/**
 * `:user-invalid` bridge for a single form field.
 *
 * Native `:user-invalid` only matches after the user has interacted with the field (blur/change/
 * input/invalid) or attempted a submission. This hook mirrors that semantics in ARIA:
 * `aria-invalid` starts at `false`, flips to `true` once an interacted field is invalid, and goes
 * back to `false` when it becomes valid again. Errors are announced once (~500 ms) after the first
 * interaction, never before.
 *
 * Built on top of `ErrorAnnouncerProvider` + `useFieldError` (T4) for the live-region announcement
 * and `aria-describedby` wiring.
 *
 * @example
 *     ```tsx
 *     const { ariaInvalid, describedby, markTouched } = useFieldInvalid({ invalid, errorId });
 *     return (
 *         <input
 *             aria-invalid={ariaInvalid}
 *             aria-describedby={describedby}
 *             onBlur={() => markTouched()}
 *             onChange={(e) => {
 *                 markTouched();
 *                 onValueChange(e.currentTarget.value);
 *             }}
 *         />
 *     );
 *     ```;
 */

interface UseFieldInvalidOptions {
    /** Whether the field is currently invalid (per constraint validation / consumer). */
    invalid: boolean;
    /** Id of the element holding the error message (announced when invalid). Omit when none. */
    errorId?: string;
}

interface UseFieldInvalidReturn {
    /** Value for `aria-invalid`: `true` only when the field is invalid _after_ user interaction. */
    ariaInvalid: boolean;
    /** Value for `aria-describedby`: the error id only while `invalid`. */
    describedby: string | undefined;
    /** Call from the field's blur/change/input/invalid handlers to record interaction. */
    markTouched: () => void;
}

export function useFieldInvalid({
    invalid,
    errorId,
}: UseFieldInvalidOptions): UseFieldInvalidReturn {
    const { markTouched: announceTouched } = useFieldError({ invalid, errorId });
    const [touched, setTouched] = useState(false);

    function markTouched() {
        setTouched(true);
        announceTouched();
    }

    // `:user-invalid` semantics: invalid only counts once the user has interacted.
    // `aria-describedby` follows the same rule: the error is linked only while the
    // field is shown as invalid after interaction.
    const userInvalid = touched && invalid;

    return {
        ariaInvalid: userInvalid,
        describedby: userInvalid ? errorId : undefined,
        markTouched,
    };
}
