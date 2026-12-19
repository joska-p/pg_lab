import type { ReferenceOrbitTask, ReferenceOrbitWorkerResponse } from './orbitWorkerProtocol.ts';
import { computeReferenceOrbit } from './referenceOrbit.ts';

declare const self: DedicatedWorkerGlobalScope;

self.addEventListener('message', (event: MessageEvent<ReferenceOrbitTask>) => {
    const { anchor, zoom, maxIterations } = event.data;

    try {
        const orbit = computeReferenceOrbit(anchor, zoom, maxIterations);
        const response: ReferenceOrbitWorkerResponse = {
            ok: true,
            texels: orbit.texels,
            length: orbit.length,
        };

        self.postMessage(response, [orbit.texels.buffer]);
    } catch (error) {
        const response: ReferenceOrbitWorkerResponse = {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
        };

        self.postMessage(response);
    }
});
