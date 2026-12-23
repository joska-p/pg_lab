import { parentPort } from 'node:worker_threads';

import type { ColorSpaceId } from '@repo/randomart-core/colors';
import type { Grammar } from '@repo/randomart-core/grammar';
import type { Seed } from '@repo/randomart-core/seed';

import { renderAndScoreSeed } from './render.ts';
import type { ImageScore } from './scoring.ts';

export interface SeedTask {
    readonly id: number;
    readonly grammar: Grammar;
    readonly space: ColorSpaceId;
    readonly seed: Seed;
}

export interface SeedTaskResult {
    readonly id: number;
    readonly score: ImageScore;
    readonly thumbnail: Float32Array | undefined;
}

parentPort?.on('message', (task: SeedTask) => {
    const rendered = renderAndScoreSeed(task.grammar, task.seed, task.space);
    const result: SeedTaskResult = {
        id: task.id,
        score: rendered.score,
        thumbnail: rendered.score.isNonDegenerate ? rendered.thumbnail : undefined,
    };

    // Node worker_threads MessagePort.postMessage does not take a targetOrigin argument.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    parentPort?.postMessage(result);
});
