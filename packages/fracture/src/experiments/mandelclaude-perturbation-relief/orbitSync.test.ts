import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { View } from '@repo/glaze/core/view/View';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { createOrbitSync } from './orbitSync.ts';
import type { OrbitSyncHandle } from './orbitSync.ts';
import { createAnchor } from './referenceOrbit.ts';
import type { Anchor, ReferenceOrbit } from './referenceOrbit.ts';

describe('createOrbitSync', () => {
    let sync: OrbitSyncHandle | null = null;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
            setTimeout(() => callback(performance.now()), 16),
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    });

    afterEach(() => {
        sync?.dispose();
        sync = null;
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('coalesces a burst of view changes into one upload per animation frame', () => {
        const view = new View({ zoom: 0.75 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit });

        expect(uploadOrbit).toHaveBeenCalledOnce();

        for (let tick = 0; tick < 10; tick++) {
            view.zoomAt(1.1, { x: 0.25, y: 0.1 });
        }

        expect(uploadOrbit).toHaveBeenCalledOnce();

        vi.advanceTimersToNextFrame();
        expect(uploadOrbit).toHaveBeenCalledTimes(2);
    });

    it('stops uploading after disposal', () => {
        const view = new View({ zoom: 0.75 });
        const uniforms = new Uniforms({ uMaxIterations: 160, uRefLength: 2 });
        const anchorRef: { current: Anchor } = { current: createAnchor(-0.5, 0) };
        const uploadOrbit = vi.fn<(orbit: ReferenceOrbit) => void>();

        sync = createOrbitSync({ view, anchorRef, uniforms, uploadOrbit });
        sync.dispose();

        view.zoomAt(4, { x: 0, y: 0 });
        vi.advanceTimersByTime(500);

        expect(uploadOrbit).toHaveBeenCalledOnce();
    });
});
