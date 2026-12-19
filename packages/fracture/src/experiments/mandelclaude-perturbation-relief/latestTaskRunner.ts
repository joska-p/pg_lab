export interface LatestTaskRunnerConfig<TTask, TResult> {
    readonly run: (task: TTask) => Promise<TResult>;
    readonly onResult: (result: TResult, task: TTask) => void;
    readonly onError: (error: unknown, task: TTask) => void;
}

export interface LatestTaskRunner<TTask> {
    readonly request: (task: TTask) => void;
    readonly cancel: () => void;
    readonly dispose: () => void;
}

type Outcome<TResult> =
    | { readonly ok: true; readonly value: TResult }
    | { readonly ok: false; readonly error: unknown };

export function createLatestTaskRunner<TTask, TResult>({
    run,
    onResult,
    onError,
}: LatestTaskRunnerConfig<TTask, TResult>): LatestTaskRunner<TTask> {
    let isDisposed = false;
    let isInFlight = false;
    let pending: TTask | null = null;
    let generation = 0;

    function startNext(): void {
        if (isDisposed || isInFlight || pending === null) {
            return;
        }

        const task = pending;
        const taskGeneration = generation;

        pending = null;
        isInFlight = true;

        void (async () => {
            let outcome: Outcome<TResult>;

            try {
                const value = await run(task);

                outcome = { ok: true, value };
            } catch (error) {
                outcome = { ok: false, error };
            }

            isInFlight = false;

            if (isDisposed) {
                return;
            }

            try {
                if (taskGeneration === generation) {
                    if (outcome.ok) {
                        onResult(outcome.value, task);
                    } else {
                        onError(outcome.error, task);
                    }
                }
            } finally {
                startNext();
            }
        })();
    }

    return {
        request(task: TTask): void {
            if (isDisposed) {
                return;
            }

            generation++;
            pending = task;
            startNext();
        },
        cancel(): void {
            if (isDisposed) {
                return;
            }

            generation++;
            pending = null;
        },
        dispose(): void {
            if (isDisposed) {
                return;
            }

            isDisposed = true;
            pending = null;
        },
    };
}
