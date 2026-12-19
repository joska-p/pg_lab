import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { createReferenceOrbitWorker } from './orbitWorker.ts';
import { createAnchor, ORBIT_TEXEL_COUNT } from './referenceOrbit.ts';

class FakeWorker extends EventTarget {
    readonly postedMessages: unknown[] = [];
    terminated = false;

    postMessage(message: unknown): void {
        this.postedMessages.push(message);
    }

    terminate(): void {
        this.terminated = true;
    }

    receive(response: unknown): void {
        this.dispatchEvent(new MessageEvent('message', { data: response }));
    }
}

describe('createReferenceOrbitWorker', () => {
    let workers: FakeWorker[] = [];

    beforeEach(() => {
        workers = [];

        class TrackedFakeWorker extends FakeWorker {
            constructor() {
                super();
                workers.push(this);
            }
        }

        vi.stubGlobal('Worker', TrackedFakeWorker);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    function firstWorker(): FakeWorker {
        const worker = workers[0];

        if (!worker) {
            throw new Error('Expected a worker to be created.');
        }

        return worker;
    }

    it('sends the orbit task to the worker and keeps transferred texels intact', async () => {
        const orbitWorker = createReferenceOrbitWorker();
        const anchor = createAnchor(-0.5, 0);
        const pending = orbitWorker.compute({ anchor, zoom: 0.75, maxIterations: 160 });
        const worker = firstWorker();

        expect(worker.postedMessages).toEqual([{ anchor, zoom: 0.75, maxIterations: 160 }]);

        const texels = new Float32Array(ORBIT_TEXEL_COUNT);

        worker.receive({ ok: true, texels, length: 161 });

        const orbit = await pending;

        expect(orbit.texels).toBe(texels);
        expect(orbit).toHaveLength(161);

        orbitWorker.dispose();
        expect(worker.terminated).toBe(true);
    });

    it('surfaces worker error responses as rejected errors', async () => {
        const orbitWorker = createReferenceOrbitWorker();
        const pending = orbitWorker.compute({
            anchor: createAnchor(-0.5, 0),
            zoom: 0.75,
            maxIterations: 160,
        });

        firstWorker().receive({ ok: false, error: 'orbit failed' });

        await expect(pending).rejects.toThrow('orbit failed');
        orbitWorker.dispose();
    });

    it('rejects malformed worker responses', async () => {
        const orbitWorker = createReferenceOrbitWorker();
        const pending = orbitWorker.compute({
            anchor: createAnchor(-0.5, 0),
            zoom: 0.75,
            maxIterations: 160,
        });

        firstWorker().receive({ ok: true, texels: new Float32Array(2), length: 1 });

        await expect(pending).rejects.toThrow('Invalid reference orbit worker response');
        orbitWorker.dispose();
    });
});
