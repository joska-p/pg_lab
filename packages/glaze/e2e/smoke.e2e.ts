import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
    captureScreenshot,
    createPageWithDpr,
    dispatchPointerEvent,
    hasCanvasPointerCapture,
    isContextLost,
    loseWebGlContext,
    pointerStroke,
    readCanvasGeometry,
    readCanvasPixelSummary,
    restoreWebGlContext,
} from './harness';
import type { CanvasGeometry } from './harness';

async function getCanvasGeometry(page: Page): Promise<CanvasGeometry> {
    const geometry = await readCanvasGeometry(page);

    if (!geometry) {
        throw new Error('No canvas geometry: the page has no WebGL2 canvas.');
    }

    return geometry;
}

test.describe('E4 harness smoke', () => {
    test('renders the default scenario under software WebGL2', async ({ page }) => {
        await page.goto('/');

        const canvas = page.locator('canvas');

        await expect(canvas).toHaveCount(1);

        // The default scenario starts paused: resume it so frames keep rendering.
        await page.getByRole('button', { name: /Reprendre|Resume/u }).click();

        // Real render loop: the drawing buffer eventually contains lit pixels.
        await expect
            .poll(
                async () => {
                    const summary = await readCanvasPixelSummary(page);

                    return summary.hasLitPixels && summary.sampledPixelCount > 0;
                },
                { timeout: 15_000 },
            )
            .toBe(true);

        const screenshot = await captureScreenshot(page, 'smoke-conway');

        expect(screenshot.endsWith('.png')).toBe(true);
    });

    test('emulates a device pixel ratio on the drawing buffer', async ({ browser }) => {
        const page = await createPageWithDpr(browser, 2);

        await page.goto('/');

        const canvas = page.locator('canvas');

        await expect(canvas).toHaveCount(1);
        await expect
            .poll(async () => {
                const geometry = await readCanvasGeometry(page);

                return (
                    geometry !== null && geometry.bufferWidthPixels === geometry.cssWidthPixels * 2
                );
            })
            .toBe(true);

        await page.close();
    });

    test('resizes the drawing buffer when the viewport changes', async ({ page }) => {
        await page.setViewportSize({ width: 800, height: 600 });
        await page.goto('/');

        const canvas = page.locator('canvas');

        await expect(canvas).toHaveCount(1);
        await expect
            .poll(async () => {
                const geometry = await readCanvasGeometry(page);

                return geometry !== null && geometry.bufferWidthPixels === geometry.cssWidthPixels;
            })
            .toBe(true);
        const initial = await getCanvasGeometry(page);

        // Playwright drives the real ResizeObserver path: the engine must follow the CSS size.
        await page.setViewportSize({ width: 640, height: 480 });
        await expect
            .poll(async () => {
                const geometry = await readCanvasGeometry(page);

                return (
                    geometry !== null &&
                    geometry.bufferWidthPixels === geometry.cssWidthPixels &&
                    geometry.bufferHeightPixels < initial.bufferHeightPixels
                );
            })
            .toBe(true);

        const resized = await getCanvasGeometry(page);

        expect(resized.bufferHeightPixels).toBeLessThan(initial.bufferHeightPixels);
    });

    test('loses and restores the WebGL2 context through WEBGL_lose_context', async ({ page }) => {
        await page.goto('/');
        const canvas = page.locator('canvas');

        await expect(canvas).toHaveCount(1);

        // The browser only honors restoreContext() when a webglcontextlost
        // listener calls preventDefault(). Record its delivery to sequence the
        // restore after the event, not merely after isContextLost() flips.
        await page.evaluate(() => {
            document.querySelector('canvas')?.addEventListener('webglcontextlost', (event) => {
                event.preventDefault();
                document.body.dataset['e4ContextLostHandled'] = 'true';
            });
        });

        expect(await loseWebGlContext(page)).toBe(true);
        await expect.poll(() => isContextLost(page)).toBe(true);
        await expect
            .poll(() =>
                page.evaluate(() => document.body.dataset['e4ContextLostHandled'] === 'true'),
            )
            .toBe(true);

        await restoreWebGlContext(page);
        await expect.poll(() => isContextLost(page)).toBe(false);
    });

    test('drives a trusted pointer stroke that captures and releases the pointer', async ({
        page,
    }) => {
        await page.goto('/');
        const canvas = page.locator('canvas');

        await expect(canvas).toHaveCount(1);

        // The engine is the only writer of pointer capture, so capture proves the
        // trusted sequence reached its pointerdown handler.
        await page.evaluate(() => {
            document.querySelector('canvas')?.addEventListener(
                'pointerdown',
                (event) => {
                    Reflect.set(window, 'e4PointerId', event.pointerId);
                },
                { once: true },
            );
        });

        const box = await canvas.boundingBox();

        if (!box) {
            throw new Error('The canvas has no bounding box.');
        }

        const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

        await pointerStroke(page, [start, { x: start.x + 60, y: start.y + 40 }], {
            // The engine pans on the middle button (DEFAULT_PAN_BUTTON = 1).
            button: 'middle',
            onDown: async () => {
                const pointerId = await page.evaluate(() => window.e4PointerId);

                if (typeof pointerId !== 'number') {
                    throw new Error('No pointerdown reached the canvas.');
                }

                expect(await hasCanvasPointerCapture(page, pointerId)).toBe(true);
            },
        });

        const releasedPointerId = await page.evaluate(() => window.e4PointerId);

        if (typeof releasedPointerId !== 'number') {
            throw new Error('No pointerdown reached the canvas.');
        }

        expect(await hasCanvasPointerCapture(page, releasedPointerId)).toBe(false);

        // Sequences the mouse API cannot express (cancel with button = -1) still reach the canvas.
        await page.evaluate(() => {
            document
                .querySelector('canvas')
                ?.addEventListener(
                    'pointercancel',
                    () => Reflect.set(window, 'e4PointerCancelled', true),
                    { once: true },
                );
        });
        await dispatchPointerEvent(page, 'pointercancel', {
            pointerId: releasedPointerId,
            button: -1,
        });
        expect(await page.evaluate(() => window.e4PointerCancelled)).toBe(true);

        const screenshot = await captureScreenshot(page, 'pointer-capture-stroke');

        expect(screenshot.endsWith('.png')).toBe(true);
    });
});
