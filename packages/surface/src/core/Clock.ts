type Subscriber = () => void;

export interface ClockOptions {
    /** Initial playing state. Default: `true`. */
    isPlaying?: boolean;
}

export class Clock {
    #time = 0;
    #deltaTime = 0;
    #isPlaying: boolean;
    #version = 0;

    readonly #subscribers = new Set<Subscriber>();
    readonly #resetSubscribers = new Set<Subscriber>();

    constructor(options: ClockOptions = {}) {
        this.#isPlaying = options.isPlaying ?? true;
    }

    get time(): number {
        return this.#time;
    }

    get deltaTime(): number {
        return this.#deltaTime;
    }

    get isPlaying(): boolean {
        return this.#isPlaying;
    }

    play(): this {
        if (this.#isPlaying) {
            return this;
        }

        this.#isPlaying = true;
        this.#bump();
        return this;
    }

    pause(): this {
        if (!this.#isPlaying) {
            return this;
        }

        this.#isPlaying = false;
        this.#deltaTime = 0;
        this.#bump();
        return this;
    }

    togglePlay(): this {
        return this.#isPlaying ? this.pause() : this.play();
    }

    reset(): this {
        this.#time = 0;
        this.#deltaTime = 0;
        this.#notifyReset();
        this.#bump();
        return this;
    }

    update(delta: number): void {
        if (!this.#isPlaying) {
            this.#deltaTime = 0;
            return;
        }
        this.#deltaTime = delta;
        this.#time += delta;
    }

    // -------------------------------------------------------------------------
    // Subscription / versioning (control state changes: play, pause, reset)

    /**
     * Returns the current version counter. Increments on control transitions (`play`, `pause`,
     * `reset`), not on per-frame `update` ticks.
     */
    getVersion(): number {
        return this.#version;
    }

    /**
     * Registers a subscriber called on control transitions (`play`, `pause`, `reset`). Returns an
     * unsubscribe function.
     */
    subscribe(subscriber: Subscriber): () => void {
        this.#subscribers.add(subscriber);
        return () => {
            this.#subscribers.delete(subscriber);
        };
    }

    /** Registers a callback fired whenever `reset()` is called. Returns an unsubscribe function. */
    onReset(subscriber: Subscriber): () => void {
        this.#resetSubscribers.add(subscriber);
        return () => {
            this.#resetSubscribers.delete(subscriber);
        };
    }

    #bump(): void {
        this.#version++;

        for (const sub of this.#subscribers) {
            sub();
        }
    }

    #notifyReset(): void {
        for (const sub of this.#resetSubscribers) {
            sub();
        }
    }
}
