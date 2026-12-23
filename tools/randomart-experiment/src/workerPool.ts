import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import type { Grammar } from '@repo/randomart-core/grammar';
import type { Seed } from '@repo/randomart-core/seed';

import { scoreGrammar } from './scoring.ts';
import type { EvaluatedImage, GrammarScoreSummary } from './scoring.ts';
import type { SeedTask, SeedTaskResult } from './seed.worker.ts';

interface PendingTask {
    readonly task: SeedTask;
    readonly resolve: (result: SeedTaskResult) => void;
    readonly reject: (error: Error) => void;
}

interface WorkerSlot {
    readonly worker: Worker;
    busy: boolean;
}

/** Lightweight deterministic worker pool for evaluating (grammar, seed) pairs in parallel. */
export class SeedWorkerPool {
    readonly #slots: WorkerSlot[] = [];
    readonly #queue: PendingTask[] = [];
    readonly #inFlight = new Map<number, PendingTask>();
    #nextTaskId = 0;

    constructor(workerCount = Math.max(1, Math.min(8, availableParallelism()))) {
        const workerUrl = new URL('./seed.worker.ts', import.meta.url);

        for (let i = 0; i < workerCount; i++) {
            const worker = new Worker(workerUrl);
            const slot: WorkerSlot = { worker, busy: false };

            worker.on('message', (result: SeedTaskResult) => {
                slot.busy = false;
                const pending = this.#inFlight.get(result.id);

                if (pending !== undefined) {
                    this.#inFlight.delete(result.id);
                    pending.resolve(result);
                }

                this.#drain();
            });

            worker.on('error', (error: Error) => {
                slot.busy = false;

                for (const [id, pending] of this.#inFlight.entries()) {
                    this.#inFlight.delete(id);
                    pending.reject(error);
                }
            });

            this.#slots.push(slot);
        }
    }

    #drain(): void {
        for (const slot of this.#slots) {
            if (slot.busy) {
                continue;
            }

            const next = this.#queue.shift();

            if (next === undefined) {
                return;
            }

            slot.busy = true;
            this.#inFlight.set(next.task.id, next);
            // Node worker_threads Worker.postMessage does not take a targetOrigin argument.
            // oxlint-disable-next-line unicorn/require-post-message-target-origin
            slot.worker.postMessage(next.task);
        }
    }

    #runSeed(grammar: Grammar, space: ColorSpaceId, seed: Seed): Promise<SeedTaskResult> {
        const id = this.#nextTaskId++;
        const task: SeedTask = { id, grammar, space, seed };

        return new Promise((resolve, reject) => {
            this.#queue.push({ task, resolve, reject });
            this.#drain();
        });
    }

    async evaluateGrammar(
        grammar: Grammar,
        space: ColorSpaceId,
        seeds: readonly Seed[],
    ): Promise<GrammarScoreSummary> {
        const results = await Promise.all(seeds.map((seed) => this.#runSeed(grammar, space, seed)));
        const evaluated: EvaluatedImage[] = results.map((r) => ({
            score: r.score,
            thumbnail: r.thumbnail,
        }));

        return scoreGrammar(evaluated);
    }

    async close(): Promise<void> {
        await Promise.all(this.#slots.map((slot) => slot.worker.terminate()));
    }
}
