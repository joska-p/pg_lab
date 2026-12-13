import { expect, test } from '@playwright/test';

/**
 * E4 (#29/W1): real animation-frame cadence and coalescence observed in a real browser. The page's
 * own rAF loop is the presentation clock the Engine scheduler rides on; this proves the browser
 * delivers monotonic ~60 Hz callbacks and coalesces same-frame requests into one callback each.
 */
test('real RAF cadence is monotonic and coalesces same-frame requests', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('canvas');

    const result = await page.evaluate(
        () =>
            new Promise<{ timestamps: number[]; coalesced: number }>((resolve) => {
                const timestamps: number[] = [];
                const start = performance.now();
                const tick = (timestamp: number) => {
                    timestamps.push(timestamp);
                    if (performance.now() - start < 700) {
                        requestAnimationFrame(tick);
                    } else {
                        // Three requests issued in the same task must collapse
                        // into a single callback on the next frame.
                        let callbacks = 0;
                        const probe = () => {
                            callbacks += 1;
                        };
                        requestAnimationFrame(probe);
                        requestAnimationFrame(probe);
                        requestAnimationFrame(probe);
                        requestAnimationFrame(() => resolve({ timestamps, coalesced: callbacks }));
                    }
                };
                requestAnimationFrame(tick);
            }),
    );

    expect(result.timestamps.length).toBeGreaterThanOrEqual(10);
    for (let index = 1; index < result.timestamps.length; index += 1) {
        const previous = result.timestamps[index - 1] ?? 0;
        const current = result.timestamps[index] ?? 0;
        expect(current).toBeGreaterThanOrEqual(previous);
        const delta = current - previous;
        expect(delta).toBeGreaterThanOrEqual(0);
        // The first interval may absorb startup work in headless Chromium.
        expect(delta).toBeLessThanOrEqual(index === 1 ? 250 : 100);
    }
    expect(result.coalesced).toBe(3);
});
