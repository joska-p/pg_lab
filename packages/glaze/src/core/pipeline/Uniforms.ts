import { ListenerRegistry } from '../listeners.ts';

/** A value held by an uniform. */
export type UniformValue =
    | number
    | readonly [number, number]
    | readonly [number, number, number]
    | readonly [number, number, number, number];

/** Callback notified whenever an uniform value changes. */
export type UniformChangeListener = () => void;

/** Numbers compare with `===`; tuples element-wise, with `NaN` and different lengths changed. */
function areUniformValuesEqual(left: UniformValue, right: UniformValue): boolean {
    if (typeof left === 'number' || typeof right === 'number') {
        return left === right;
    }

    if (left.length !== right.length) {
        return false;
    }

    for (const [index, component] of left.entries()) {
        if (component !== right[index]) {
            return false;
        }
    }

    return true;
}

/**
 * Uniform controller created outside the canvas and shared between the UI and the runtime. It knows
 * nothing about WebGL: values are stored as plain JavaScript data. Updates never fault and never
 * interact with context restoration (C19).
 */
export class Uniforms {
    private readonly values = new Map<string, UniformValue>();
    private readonly listeners = new ListenerRegistry<UniformChangeListener>();

    constructor(initialValues: Record<string, UniformValue> = {}) {
        for (const [name, value] of Object.entries(initialValues)) {
            this.values.set(name, value);
        }
    }

    get(name: string): UniformValue | undefined {
        return this.values.get(name);
    }

    /**
     * Stores a changed value and notifies listeners (unless `notify: false`). An equal value keeps
     * the existing reference and skips both storage and notification; this filter is the single
     * source of truth for declarative and imperative writes (I10).
     */
    set(name: string, value: UniformValue, options?: { notify?: boolean }): void {
        const current = this.values.get(name);

        if (current !== undefined && areUniformValuesEqual(current, value)) {
            return;
        }

        this.values.set(name, value);

        if (options?.notify ?? true) {
            this.notifyListeners();
        }
    }

    entries(): IterableIterator<[string, UniformValue]> {
        return this.values.entries();
    }

    readonly onChange = (listener: UniformChangeListener): (() => void) =>
        this.listeners.subscribe(listener);

    private notifyListeners(): void {
        this.listeners.notify();
    }
}
