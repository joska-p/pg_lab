import { expect, test } from '@playwright/test';

const FRAME_SAMPLE_COUNT = 10;
const SAME_FRAME_REQUEST_COUNT = 3;

/**
 * E4 (#29/W1): real animation-frame cadence observed in a real browser. The page's own rAF loop is
 * the presentation clock the Engine scheduler rides on; this proves the browser delivers monotonic
 * callbacks and runs same-frame requests together on the next frame. Sampling a fixed frame count
 * keeps the test independent of frame rate under constrained software rendering.
 */
test('real RAF cadence is monotonic and runs same-frame requests together', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('canvas');

    const result = await page.evaluate(
        ({ frameSampleCount, requestCount }) =>
            new Promise<{ timestamps: number[]; callbackCount: number }>((resolve) => {
                const timestamps: number[] = [];

                const tick = (timestamp: number) => {
                    timestamps.push(timestamp);

                    if (timestamps.length < frameSampleCount) {
                        requestAnimationFrame(tick);

                        return;
                    }

                    // Requests issued in the same task must all run on the next
                    // frame, before this trailing request resolves.
                    let callbackCount = 0;

                    const probe = () => {
                        callbackCount += 1;
                    };

                    for (let request = 0; request < requestCount; request += 1) {
                        requestAnimationFrame(probe);
                    }

                    requestAnimationFrame(() => resolve({ timestamps, callbackCount }));
                };

                requestAnimationFrame(tick);
            }),
        { frameSampleCount: FRAME_SAMPLE_COUNT, requestCount: SAME_FRAME_REQUEST_COUNT },
    );

    expect(result.timestamps).toHaveLength(FRAME_SAMPLE_COUNT);

    for (const [index, current] of result.timestamps.entries()) {
        const previous = result.timestamps[index - 1];

        if (previous !== undefined) {
            expect(current).toBeGreaterThanOrEqual(previous);
        }
    }

    expect(result.callbackCount).toBe(SAME_FRAME_REQUEST_COUNT);
});
