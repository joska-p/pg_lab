/** Options used to build a {@link Clock}. */
export interface ClockOptions {
    tickIntervalSeconds?: number;
    speed?: number;
    paused?: boolean;
}

/** Result of a {@link Clock.advance} step: how many ticks are due and the resulting state. */
export interface ClockStep {
    ticksDue: number;
    elapsedSeconds: number;
    tickCount: number;
}

export type ClockChangeListener = () => void;

/**
 * Plafond de sécurité limitant le nombre de ticks exécutés sur une seule frame afin d'éviter la
 * spirale de la mort lors d'un ralentissement ou d'un retour d'onglet.
 */
const MAX_TICKS_PER_FRAME = 8;

const DEFAULT_TICK_INTERVAL_SECONDS = 1 / 60;

function normalizePositive(value: number | undefined, fallback: number): number {
    if (value === undefined || !Number.isFinite(value) || value <= 0) {
        return fallback;
    }
    return value;
}

function normalizeNonNegative(value: number | undefined, fallback: number): number {
    if (value === undefined || !Number.isFinite(value) || value < 0) {
        return fallback;
    }
    return value;
}

/**
 * Source du temps : transforme le temps réel en ticks dus selon l'intervalle, la vitesse et l'état
 * de pause. Ignore tout du rendu et du GPU.
 */
export class Clock {
    private tickIntervalValue: number;
    private speedValue: number;
    private pausedValue: boolean;
    private accumulatorSeconds = 0;
    private elapsedSecondsValue = 0;
    private tickCountValue = 0;
    private pendingStepTicks = 0;
    private lastTimestampMilliseconds: number | null = null;
    private readonly listeners = new Set<ClockChangeListener>();

    constructor(options: ClockOptions = {}) {
        this.tickIntervalValue = normalizePositive(
            options.tickIntervalSeconds,
            DEFAULT_TICK_INTERVAL_SECONDS,
        );
        this.speedValue = normalizeNonNegative(options.speed, 1);
        this.pausedValue = options.paused ?? false;
    }

    get isPaused(): boolean {
        return this.pausedValue;
    }

    get speed(): number {
        return this.speedValue;
    }

    /** Vrai quand le temps avance réellement : ni en pause, ni à vitesse nulle. */
    get isRunning(): boolean {
        return !this.pausedValue && this.speedValue > 0;
    }

    get tickIntervalSeconds(): number {
        return this.tickIntervalValue;
    }

    get elapsedSeconds(): number {
        return this.elapsedSecondsValue;
    }

    get tickCount(): number {
        return this.tickCountValue;
    }

    get hasPendingSteps(): boolean {
        return this.pendingStepTicks > 0;
    }

    readonly subscribe = (listener: ClockChangeListener): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    pause(): void {
        if (this.pausedValue) {
            return;
        }
        this.pausedValue = true;
        this.lastTimestampMilliseconds = null;
        this.notifyListeners();
    }

    play(): void {
        if (!this.pausedValue) {
            return;
        }
        this.pausedValue = false;
        this.notifyListeners();
    }

    togglePause(): boolean {
        this.pausedValue = !this.pausedValue;
        if (this.pausedValue) {
            this.lastTimestampMilliseconds = null;
        }
        this.notifyListeners();
        return this.pausedValue;
    }

    setSpeed(speed: number): void {
        const nextSpeed = normalizeNonNegative(speed, this.speedValue);
        if (nextSpeed === this.speedValue) {
            return;
        }
        this.speedValue = nextSpeed;
        if (nextSpeed === 0) {
            this.lastTimestampMilliseconds = null;
        }
        this.notifyListeners();
    }

    setTickInterval(tickIntervalSeconds: number): void {
        const nextInterval = normalizePositive(tickIntervalSeconds, this.tickIntervalValue);
        if (nextInterval === this.tickIntervalValue) {
            return;
        }
        this.tickIntervalValue = nextInterval;
        this.notifyListeners();
    }

    /** Programme un ou plusieurs ticks manuels (utile en mode pas à pas). */
    step(count = 1): void {
        if (count > 0 && Number.isFinite(count)) {
            const steps = Math.floor(count);
            if (steps > 0) {
                this.pendingStepTicks += steps;
                this.notifyListeners();
            }
        }
    }

    reset(): void {
        this.accumulatorSeconds = 0;
        this.elapsedSecondsValue = 0;
        this.tickCountValue = 0;
        this.pendingStepTicks = 0;
        this.lastTimestampMilliseconds = null;
        this.notifyListeners();
    }

    /** Calcule le nombre de ticks dus pour l'instant courant (en millisecondes). */
    advance(nowMilliseconds: number): ClockStep {
        const manualTicks = this.consumePendingStepTicks();

        if (this.pausedValue || this.speedValue === 0) {
            return this.commitStep(manualTicks);
        }

        const deltaSeconds = this.consumeDeltaSeconds(nowMilliseconds);

        const scaledDelta = deltaSeconds * this.speedValue;
        this.elapsedSecondsValue += scaledDelta;
        this.accumulatorSeconds += scaledDelta;

        const scheduledTicks = this.consumeAccumulatedTicks();
        return this.commitStep(Math.min(scheduledTicks + manualTicks, MAX_TICKS_PER_FRAME));
    }

    private consumeDeltaSeconds(nowMilliseconds: number): number {
        if (this.lastTimestampMilliseconds === null) {
            this.lastTimestampMilliseconds = nowMilliseconds;
            return 0;
        }

        const deltaMilliseconds = Math.max(0, nowMilliseconds - this.lastTimestampMilliseconds);
        this.lastTimestampMilliseconds = nowMilliseconds;
        return deltaMilliseconds / 1000;
    }

    private consumePendingStepTicks(): number {
        const ticks = Math.min(this.pendingStepTicks, MAX_TICKS_PER_FRAME);
        this.pendingStepTicks -= ticks;
        return ticks;
    }

    private consumeAccumulatedTicks(): number {
        const rawTicks = Math.floor(this.accumulatorSeconds / this.tickIntervalValue);
        if (rawTicks <= 0) {
            return 0;
        }

        // Si le plafond est dépassé, on jette le surplus accumulé pour ne pas entretenir de retard.
        if (rawTicks > MAX_TICKS_PER_FRAME) {
            this.accumulatorSeconds = 0;
            return MAX_TICKS_PER_FRAME;
        }

        this.accumulatorSeconds -= rawTicks * this.tickIntervalValue;
        return rawTicks;
    }

    private commitStep(ticksDue: number): ClockStep {
        this.tickCountValue += ticksDue;
        return {
            ticksDue,
            elapsedSeconds: this.elapsedSecondsValue,
            tickCount: this.tickCountValue,
        };
    }

    private notifyListeners(): void {
        for (const listener of this.listeners) {
            listener();
        }
    }
}
