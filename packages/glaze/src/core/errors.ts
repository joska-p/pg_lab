/**
 * Lifecycle phase of a canvas-owned operation during which a fault occurred (#23). `cleanup`
 * carries aggregated disposal failures at unmount (a **Cleanup fault**).
 */
export type GlazeFaultPhase =
    | 'construction'
    | 'setup'
    | 'resize'
    | 'frame'
    | 'context-loss'
    | 'cleanup';

export function toError(value: unknown): Error {
    return value instanceof Error ? value : new Error(String(value));
}

const containedFaults = new WeakSet<GlazeFault>();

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
    get contained(): boolean {
        return containedFaults.has(this);
    }

    markContained(): void {
        containedFaults.add(this);
    }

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
