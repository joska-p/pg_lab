import { expect, test } from '@playwright/test';

/**
 * E4 (#29/W1): real animation-frame cadence and coalescence observed in a real browser. The page's
 * own rAF loop is the presentation clock the Engine scheduler rides on; this proves the browser
 * delivers monotonic callbacks and runs each same-frame request once on the next frame. Sampling a
 * fixed frame count keeps the test independent of frame rate under constrained software rendering.
 */
test('real RAF cadence is monotonic and coalesces same-frame requests', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('canvas');

    const result = await page.evaluate(
        () =>
            new Promise<{ timestamps: number[]; coalesced: number }>((resolve) => {
                const FRAME_SAMPLE_COUNT = 10;
                const timestamps: number[] = [];
                const tick = (timestamp: number) => {
                    timestamps.push(timestamp);
                    if (timestamps.length < FRAME_SAMPLE_COUNT) {
                        requestAnimationFrame(tick);
                        return;
                    }
                    // Three requests issued in the same task must run once each
                    // on the next frame, before this trailing request resolves.
                    let callbacks = 0;
                    const probe = () => {
                        callbacks += 1;
                    };
                    requestAnimationFrame(probe);
                    requestAnimationFrame(probe);
                    requestAnimationFrame(probe);
                    requestAnimationFrame(() => resolve({ timestamps, coalesced: callbacks }));
                };
                requestAnimationFrame(tick);
            }),
    );

    expect(result.timestamps).toHaveLength(10);
    for (let index = 1; index < result.timestamps.length; index += 1) {
        const previous = result.timestamps[index - 1] ?? 0;
        const current = result.timestamps[index] ?? 0;
        expect(current).toBeGreaterThanOrEqual(previous);
    }
    expect(result.coalesced).toBe(3);
});
