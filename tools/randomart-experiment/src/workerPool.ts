import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import type { Grammar } from '@repo/randomart-core/grammar';
import type { Seed } from '@repo/randomart-core/seed';

import { scoreGrammar } from './scoring.ts';
import type { EvaluatedImage, GrammarScoreSummary, ImageScore } from './scoring.ts';
import type { SeedTask, SeedTaskResult } from './seed.worker.ts';

export interface EvaluatedSeedResult {
    readonly seed: Seed;
    readonly score: ImageScore;
    readonly thumbnailBytes: Uint8Array;
    readonly rgbBytes?: Uint8Array;
}

export interface GrammarEvaluationResult {
    readonly summary: GrammarScoreSummary;
    readonly perSeed: readonly EvaluatedSeedResult[];
}

interface PendingTask {
    readonly task: SeedTask;
    readonly resolve: (result: SeedTaskResult) => void;
    readonly reject: (error: Error) => void;
}

interface WorkerSlot {
    readonly worker: Worker;
    currentTaskId: number | undefined;
}

/** Lightweight deterministic worker pool for evaluating (grammar, seed) pairs in parallel. */
export class SeedWorkerPool {
    readonly #slots: WorkerSlot[] = [];
    readonly #queue: PendingTask[] = [];
    readonly #inFlight = new Map<number, PendingTask>();
    #nextTaskId = 0;
    #closing = false;

    constructor(workerCount = Math.max(1, Math.min(8, availableParallelism()))) {
        const workerUrl = new URL('./seed.worker.ts', import.meta.url);

        for (let i = 0; i < workerCount; i++) {
            const worker = new Worker(workerUrl);
            const slot: WorkerSlot = { worker, currentTaskId: undefined };

            worker.on('message', (result: SeedTaskResult) => {
                this.#handleResult(slot, result);
            });

            worker.on('error', (error: Error) => {
                this.#handleWorkerFailure(slot, error);
            });

            worker.on('exit', (code) => {
                if (!this.#closing) {
                    this.#handleWorkerFailure(
                        slot,
                        new Error(`Worker exited unexpectedly with code ${code}`),
                    );
                }
            });

            this.#slots.push(slot);
        }
    }

    #handleResult(slot: WorkerSlot, result: SeedTaskResult): void {
        const pending = this.#inFlight.get(result.id);

        if (pending === undefined) {
            return;
        }

        this.#inFlight.delete(result.id);

        if (slot.currentTaskId === result.id) {
            slot.currentTaskId = undefined;
        }

        pending.resolve(result);
        this.#drain();
    }

    #handleWorkerFailure(slot: WorkerSlot, error: Error): void {
        const slotIndex = this.#slots.indexOf(slot);

        if (slotIndex === -1) {
            return;
        }

        this.#slots.splice(slotIndex, 1);

        const taskId = slot.currentTaskId;

        slot.currentTaskId = undefined;

        if (taskId !== undefined) {
            const pending = this.#inFlight.get(taskId);

            if (pending !== undefined) {
                this.#inFlight.delete(taskId);
                pending.reject(error);
            }
        }

        if (this.#slots.length === 0) {
            this.#rejectQueue(error);
        } else {
            this.#drain();
        }
    }

    #rejectQueue(error: Error): void {
        for (const pending of this.#queue) {
            pending.reject(error);
        }

        this.#queue.length = 0;
    }

    #drain(): void {
        if (this.#slots.length === 0) {
            this.#rejectQueue(new Error('No workers available'));

            return;
        }

        for (const slot of this.#slots) {
            if (slot.currentTaskId !== undefined) {
                continue;
            }

            const next = this.#queue.shift();

            if (next === undefined) {
                return;
            }

            slot.currentTaskId = next.task.id;
            this.#inFlight.set(next.task.id, next);
            // Node worker_threads Worker.postMessage does not take a targetOrigin argument.
            // oxlint-disable-next-line unicorn/require-post-message-target-origin
            slot.worker.postMessage(next.task);
        }
    }

    #runSeed(
        grammar: Grammar,
        space: ColorSpaceId,
        seed: Seed,
        includeRgbBytes = false,
    ): Promise<SeedTaskResult> {
        if (this.#closing) {
            return Promise.reject(new Error('Worker pool is closed'));
        }

        const id = this.#nextTaskId++;
        const task: SeedTask = { id, grammar, space, seed, includeRgbBytes };

        return new Promise((resolve, reject) => {
            this.#queue.push({ task, resolve, reject });
            this.#drain();
        });
    }

    async evaluateGrammar(
        grammar: Grammar,
        space: ColorSpaceId,
        seeds: readonly Seed[],
    ): Promise<GrammarEvaluationResult> {
        const results = await Promise.all(seeds.map((seed) => this.#runSeed(grammar, space, seed)));
        const evaluated: EvaluatedImage[] = results.map((r) => ({
            score: r.score,
            thumbnail: r.thumbnail,
        }));
        const perSeed: EvaluatedSeedResult[] = results.map((r, index) => {
            const seed = seeds[index];

            if (seed === undefined) {
                throw new Error(`Missing seed at index ${index}`);
            }

            return {
                seed,
                score: r.score,
                thumbnailBytes: r.thumbnailBytes,
            };
        });

        return {
            summary: scoreGrammar(evaluated),
            perSeed,
        };
    }

    async renderGrammarTiles(
        grammar: Grammar,
        space: ColorSpaceId,
        seeds: readonly Seed[],
    ): Promise<readonly EvaluatedSeedResult[]> {
        const results = await Promise.all(
            seeds.map((seed) => this.#runSeed(grammar, space, seed, true)),
        );

        return results.map((r, index) => {
            const seed = seeds[index];

            if (seed === undefined) {
                throw new Error(`Missing seed at index ${index}`);
            }

            if (r.rgbBytes === undefined) {
                throw new Error(`Missing RGB bytes for rendered tile ${seed}`);
            }

            return {
                seed,
                score: r.score,
                thumbnailBytes: r.thumbnailBytes,
                rgbBytes: r.rgbBytes,
            };
        });
    }

    async close(): Promise<void> {
        this.#closing = true;
        const closeError = new Error('Worker pool closed');

        for (const pending of this.#inFlight.values()) {
            pending.reject(closeError);
        }

        this.#inFlight.clear();
        this.#rejectQueue(closeError);

        for (const slot of this.#slots) {
            slot.currentTaskId = undefined;
        }

        await Promise.all(this.#slots.map((slot) => slot.worker.terminate()));
        this.#slots.length = 0;
    }
}
