import { describe, expect, it } from 'vite-plus/test';

import { attachSurfaceClock, detachSurfaceClock, readSurfaceClockTime } from './surfaceClock';

describe('surfaceClock seam', () => {
    it('reads 0 when detached', () => {
        const ref = { current: null };
        expect(readSurfaceClockTime(ref)).toBe(0);
    });

    it('attaches to a live surface clock and detaches on teardown', () => {
        const ref = { current: null };
        const surface = { clock: { time: 1.25 } };

        attachSurfaceClock(ref, surface);
        expect(readSurfaceClockTime(ref)).toBe(1.25);

        surface.clock.time = 2.5;
        expect(readSurfaceClockTime(ref)).toBe(2.5);

        detachSurfaceClock(ref);
        expect(readSurfaceClockTime(ref)).toBe(0);
    });
});
