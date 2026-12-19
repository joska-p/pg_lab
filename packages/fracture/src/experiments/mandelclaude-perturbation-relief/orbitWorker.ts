import { WorkerPool } from '@repo/worker-pool/worker-pool';

import type { ReferenceOrbitTask, ReferenceOrbitWorkerResponse } from './orbitWorkerProtocol.ts';
import {
    MAX_ORBIT_ITERATIONS,
    ORBIT_TEXTURE_HEIGHT,
    ORBIT_TEXTURE_WIDTH,
} from './referenceOrbit.ts';
import type { ReferenceOrbit } from './referenceOrbit.ts';

const ORBIT_TEXEL_COUNT = ORBIT_TEXTURE_WIDTH * ORBIT_TEXTURE_HEIGHT * 2;

function isReferenceOrbitWorkerResponse(value: unknown): value is ReferenceOrbitWorkerResponse {
    if (typeof value !== 'object' || value === null || !('ok' in value)) {
        return false;
    }

    if (value.ok === false) {
        return 'error' in value && typeof value.error === 'string';
    }

    return (
        value.ok === true &&
        'texels' in value &&
        value.texels instanceof Float32Array &&
        value.texels.length === ORBIT_TEXEL_COUNT &&
        'length' in value &&
        typeof value.length === 'number' &&
        Number.isInteger(value.length) &&
        value.length > 0 &&
        value.length <= MAX_ORBIT_ITERATIONS + 1
    );
}

export interface ReferenceOrbitWorker {
    readonly compute: (task: ReferenceOrbitTask) => Promise<ReferenceOrbit>;
    readonly dispose: () => void;
}

export function createReferenceOrbitWorker(): ReferenceOrbitWorker {
    const pool = new WorkerPool<ReferenceOrbitTask, ReferenceOrbit>({
        maxPoolSize: 1,
        workerFactory: () =>
            new Worker(new URL('./referenceOrbit.worker.ts', import.meta.url), {
                type: 'module',
            }),
        serialize: (task) => ({ message: task }),
        deserialize: (event) => {
            const response: unknown = event.data;

            if (!isReferenceOrbitWorkerResponse(response)) {
                return {
                    ok: false,
                    error: new Error('Invalid reference orbit worker response'),
                };
            }

            if (!response.ok) {
                return { ok: false, error: new Error(response.error) };
            }

            return {
                ok: true,
                value: { texels: response.texels, length: response.length },
            };
        },
    });

    return {
        compute: (task) => pool.run(task),
        dispose: () => {
            pool.teardown();
        },
    };
}
