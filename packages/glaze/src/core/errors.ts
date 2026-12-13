/** Lifecycle phase of a canvas-owned operation during which a fault occurred (#23). */
export type GlazeFaultPhase = 'construction' | 'setup' | 'resize' | 'frame' | 'context-loss';

export function toError(value: unknown): Error {
    return value instanceof Error ? value : new Error(String(value));
}

/**
 * A contained canvas-owned failure: normalized to an `Error`, annotated with the phase of the
 * failing operation, and retaining the original cause plus any aggregated listener or cleanup
 * failures inspectable via `errors`.
 */
export class GlazeFault extends Error {
    readonly phase: GlazeFaultPhase;
    override readonly cause: unknown;
    /** Underlying failures: the original error first, then aggregated listener/cleanup ones. */
    readonly errors: readonly Error[];
    /** Set once the fault has been reported to a handler: it must not escape the RAF callback. */
    contained = false;

    constructor(phase: GlazeFaultPhase, cause: unknown, extraErrors: readonly Error[] = []) {
        const errors = [toError(cause), ...extraErrors];
        const first = errors[0];
        super(first?.message ?? 'Glaze fault.', { cause });
        this.name = 'GlazeFault';
        this.phase = phase;
        this.cause = cause;
        this.errors = errors;
        Object.setPrototypeOf(this, GlazeFault.prototype);
    }
}

export function toGlazeFault(phase: GlazeFaultPhase, value: unknown): GlazeFault {
    return value instanceof GlazeFault && value.phase === phase
        ? value
        : new GlazeFault(phase, value);
}

/** Flattens an `AggregateError` into its member errors; wraps anything else as a singleton. */
export function flattenErrors(value: unknown): Error[] {
    return value instanceof AggregateError ? value.errors.map(toError) : [toError(value)];
}
