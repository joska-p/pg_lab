import { ListenerRegistry } from '../listeners.ts';

/** A value held by an uniform. */
export type UniformValue =
    | number
    | readonly [number, number]
    | readonly [number, number, number]
    | readonly [number, number, number, number];

/** Callback notified whenever an uniform value changes. */
export type UniformChangeListener = () => void;

/**
 * Uniform controller created outside the canvas and shared between the UI and the runtime. It knows
 * nothing about WebGL: values are stored as plain JavaScript data.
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

    set(name: string, value: UniformValue, options?: { notify?: boolean }): void {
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
