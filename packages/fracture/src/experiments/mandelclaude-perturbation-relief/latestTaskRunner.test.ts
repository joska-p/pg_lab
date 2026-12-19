import { describe, expect, it, vi } from 'vite-plus/test';

import { createLatestTaskRunner } from './latestTaskRunner.ts';

interface Deferred<T> {
    readonly promise: Promise<T>;
    readonly resolve: (value: T) => void;
    readonly reject: (error: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
    let resolvePromise: ((value: T) => void) | null = null;
    let rejectPromise: ((error: unknown) => void) | null = null;
    const promise = new Promise<T>((resolve, reject) => {
        resolvePromise = resolve;
        rejectPromise = reject;
    });

    return {
        promise,
        resolve(value: T): void {
            resolvePromise?.(value);
        },
        reject(error: unknown): void {
            rejectPromise?.(error);
        },
    };
}

async function flushMicrotasks(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
}

describe('createLatestTaskRunner', () => {
    it('keeps one in-flight task and coalesces pending tasks to the latest', async () => {
        const deferredByTask = new Map<string, Deferred<string>>();
        const run = vi.fn<(task: string) => Promise<string>>((task) => {
            const deferred = createDeferred<string>();

            deferredByTask.set(task, deferred);

            return deferred.promise;
        });
        const onResult = vi.fn<(result: string, task: string) => void>();
        const onError = vi.fn<(error: unknown, task: string) => void>();
        const runner = createLatestTaskRunner({ run, onResult, onError });

        runner.request('first');
        runner.request('second');
        runner.request('third');

        expect(run.mock.calls).toEqual([['first']]);

        deferredByTask.get('first')?.resolve('first-result');
        await flushMicrotasks();

        expect(onResult).not.toHaveBeenCalled();
        expect(run.mock.calls).toEqual([['first'], ['third']]);

        deferredByTask.get('third')?.resolve('third-result');
        await flushMicrotasks();

        expect(onResult).toHaveBeenCalledExactlyOnceWith('third-result', 'third');
        expect(onError).not.toHaveBeenCalled();

        runner.dispose();
    });

    it('discards stale errors and reports the latest failure before continuing', async () => {
        const deferreds: Deferred<string>[] = [];
        const run = vi.fn<() => Promise<string>>(() => {
            const deferred = createDeferred<string>();

            deferreds.push(deferred);

            return deferred.promise;
        });
        const onResult = vi.fn<(result: string, task: string) => void>();
        const onError = vi.fn<(error: unknown, task: string) => void>();
        const runner = createLatestTaskRunner({ run, onResult, onError });

        runner.request('stale');
        runner.request('current');

        deferreds[0]?.reject(new Error('stale failure'));
        await flushMicrotasks();

        expect(onError).not.toHaveBeenCalled();
        expect(run).toHaveBeenCalledTimes(2);

        const currentError = new Error('current failure');

        deferreds[1]?.reject(currentError);
        await flushMicrotasks();

        expect(onError).toHaveBeenCalledExactlyOnceWith(currentError, 'current');
        expect(onResult).not.toHaveBeenCalled();

        runner.request('next');
        deferreds[2]?.resolve('next-result');
        await flushMicrotasks();

        expect(onResult).toHaveBeenCalledExactlyOnceWith('next-result', 'next');

        runner.dispose();
    });

    it('cancels pending and in-flight results until a later request arrives', async () => {
        const deferreds: Deferred<string>[] = [];
        const run = vi.fn<() => Promise<string>>(() => {
            const deferred = createDeferred<string>();

            deferreds.push(deferred);

            return deferred.promise;
        });
        const onResult = vi.fn<(result: string, task: string) => void>();
        const runner = createLatestTaskRunner({
            run,
            onResult,
            onError: vi.fn<(error: unknown, task: string) => void>(),
        });

        runner.request('in-flight');
        runner.request('pending');
        runner.cancel();

        deferreds[0]?.resolve('stale-result');
        await flushMicrotasks();

        expect(run).toHaveBeenCalledOnce();
        expect(onResult).not.toHaveBeenCalled();

        runner.request('fresh');
        deferreds[1]?.resolve('fresh-result');
        await flushMicrotasks();

        expect(onResult).toHaveBeenCalledExactlyOnceWith('fresh-result', 'fresh');

        runner.dispose();
    });

    it('ignores results after disposal', async () => {
        const deferred = createDeferred<string>();
        const onResult = vi.fn<(result: string, task: string) => void>();
        const runner = createLatestTaskRunner({
            run: () => deferred.promise,
            onResult,
            onError: vi.fn<(error: unknown, task: string) => void>(),
        });

        runner.request('task');
        runner.dispose();
        deferred.resolve('result');
        await flushMicrotasks();

        expect(onResult).not.toHaveBeenCalled();
    });
});
