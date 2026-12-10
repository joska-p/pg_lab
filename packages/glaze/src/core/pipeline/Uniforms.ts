/** A value held by an uniform. */
export type UniformValue =
    | number
    | readonly [number, number]
    | readonly [number, number, number]
    | readonly [number, number, number, number];

/** Callback notified whenever an uniform value changes. */
export type UniformChangeListener = () => void;

/**
 * Contrôleur d'uniforms créé hors du canvas et partagé entre l'interface et le runtime. Ignore tout
 * de WebGL : les valeurs sont stockées sous forme de données JavaScript pures.
 */
export class Uniforms {
    private readonly values = new Map<string, UniformValue>();
    private readonly listeners = new Set<UniformChangeListener>();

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

    onChange(listener: UniformChangeListener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener();
        }
    }
}
