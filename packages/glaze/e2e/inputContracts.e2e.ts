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

async function resumeClock(page: Page): Promise<void> {
    // The default scenario starts paused: resume it so frames keep rendering.
    await page.getByRole('button', { name: /Reprendre|Resume/ }).click();
}

async function expectLitPixels(page: Page): Promise<void> {
    await expect
        .poll(
            async () => {
                const summary = await readCanvasPixelSummary(page);
                return summary.hasLitPixels;
            },
            { timeout: 15_000 },
        )
        .toBe(true);
}

test.describe('E4 input, geometry and DPR contracts (#27)', () => {
    test('defaults the canvas to touch-action none', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('canvas')).toHaveCount(1);

        const touchAction = await page.evaluate(() => {
            const canvas = document.querySelector('canvas');
            return canvas ? getComputedStyle(canvas).touchAction : null;
        });
        expect(touchAction).toBe('none');
    });

    test('captures a trusted drawing stroke, releases on pointerup, and survives synthetic terminals', async ({
        page,
    }) => {
        await page.goto('/');
        const canvas = page.locator('canvas');
        await expect(canvas).toHaveCount(1);
        await resumeClock(page);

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

        // Drawing acquires native pointer capture on the left-button stroke (#27).
        await pointerStroke(page, [start, { x: start.x + 60, y: start.y + 40 }], {
            onDown: async () => {
                const pointerId = await page.evaluate(() => Reflect.get(window, 'e4PointerId'));
                if (typeof pointerId !== 'number') {
                    throw new Error('No pointerdown reached the canvas.');
                }
                expect(await hasCanvasPointerCapture(page, pointerId)).toBe(true);
            },
        });
        const releasedPointerId = await page.evaluate(() => Reflect.get(window, 'e4PointerId'));
        if (typeof releasedPointerId !== 'number') {
            throw new Error('No pointerdown reached the canvas.');
        }
        expect(await hasCanvasPointerCapture(page, releasedPointerId)).toBe(false);

        // Sequences the mouse API cannot express still reach the canvas handlers.
        await page.evaluate(() => {
            const target = document.querySelector('canvas');
            target?.addEventListener('pointercancel', () => {
                Reflect.set(window, 'e4PointerCancelled', true);
            });
            target?.addEventListener('lostpointercapture', () => {
                Reflect.set(window, 'e4CaptureLost', true);
            });
        });
        await dispatchPointerEvent(page, 'pointercancel', {
            pointerId: releasedPointerId,
            button: -1,
        });
        expect(await page.evaluate(() => Reflect.get(window, 'e4PointerCancelled'))).toBe(true);
        await dispatchPointerEvent(page, 'lostpointercapture', {
            pointerId: releasedPointerId,
            button: -1,
        });
        expect(await page.evaluate(() => Reflect.get(window, 'e4CaptureLost'))).toBe(true);

        // The next trusted stroke still captures: synthetic terminals did not wedge input.
        await pointerStroke(page, [start, { x: start.x - 50, y: start.y - 30 }], {
            onDown: async () => {
                expect(await hasCanvasPointerCapture(page, releasedPointerId)).toBe(true);
            },
        });

        const screenshot = await captureScreenshot(page, 'input-contracts-stroke');
        expect(screenshot.endsWith('.png')).toBe(true);
    });

    test('drives a touch stroke under touch-action none without cancellation', async ({ page }) => {
        await page.goto('/');
        const canvas = page.locator('canvas');
        await expect(canvas).toHaveCount(1);
        await resumeClock(page);

        await page.evaluate(() => {
            const target = document.querySelector('canvas');
            target?.addEventListener(
                'pointerdown',
                (event) => {
                    Reflect.set(window, 'e4TouchPointerId', event.pointerId);
                    Reflect.set(window, 'e4TouchPointerType', event.pointerType);
                },
                { once: true },
            );
            target?.addEventListener('pointercancel', () => {
                Reflect.set(window, 'e4TouchCancelled', true);
            });
        });

        const box = await canvas.boundingBox();
        if (!box) {
            throw new Error('The canvas has no bounding box.');
        }
        const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        const client = await page.context().newCDPSession(page);
        await client.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x: start.x, y: start.y, id: 1 }],
        });

        const touchPointer = await page.evaluate(() => ({
            pointerId: Reflect.get(window, 'e4TouchPointerId'),
            pointerType: Reflect.get(window, 'e4TouchPointerType'),
        }));
        expect(touchPointer.pointerType).toBe('touch');
        if (typeof touchPointer.pointerId !== 'number') {
            throw new Error('No touch pointerdown reached the canvas.');
        }
        expect(await hasCanvasPointerCapture(page, touchPointer.pointerId)).toBe(true);

        await client.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: start.x + 50, y: start.y + 30, id: 1 }],
        });
        await page.waitForTimeout(150);
        expect(await page.evaluate(() => Reflect.get(window, 'e4TouchCancelled'))).toBeUndefined();
        expect(await hasCanvasPointerCapture(page, touchPointer.pointerId)).toBe(true);

        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect
            .poll(async () => hasCanvasPointerCapture(page, touchPointer.pointerId))
            .toBe(false);
    });

    test('prevents the default wheel step on nonzero deltas only', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('canvas')).toHaveCount(1);

        const outcome = await page.evaluate(() => {
            const canvas = document.querySelector('canvas');
            if (!canvas) {
                throw new Error('No canvas.');
            }
            const rect = canvas.getBoundingClientRect();
            const dispatch = (deltaY: number) =>
                canvas.dispatchEvent(
                    new WheelEvent('wheel', {
                        deltaY,
                        clientX: rect.left + rect.width / 2,
                        clientY: rect.top + rect.height / 2,
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            // dispatchEvent returns false iff a handler called preventDefault().
            return { zoomStepPrevented: !dispatch(-120), zeroDeltaPrevented: !dispatch(0) };
        });

        expect(outcome.zoomStepPrevented).toBe(true);
        expect(outcome.zeroDeltaPrevented).toBe(false);
    });

    test('follows DPR and viewport size, and keeps rendering after a scroll-driven layout move', async ({
        browser,
        page,
    }) => {
        const dprPage = await createPageWithDpr(browser, 2);
        await dprPage.goto('/');
        await expect(dprPage.locator('canvas')).toHaveCount(1);
        await resumeClock(dprPage);
        await expect
            .poll(async () => {
                const geometry = await readCanvasGeometry(dprPage);
                return (
                    geometry !== null &&
                    geometry.bufferWidthPixels === geometry.cssWidthPixels * 2 &&
                    geometry.bufferHeightPixels === geometry.cssHeightPixels * 2
                );
            })
            .toBe(true);
        const dprInitial = await readCanvasGeometry(dprPage);

        await dprPage.setViewportSize({ width: 640, height: 480 });
        await expect
            .poll(async () => {
                const geometry = await readCanvasGeometry(dprPage);
                return (
                    geometry !== null &&
                    geometry.bufferWidthPixels === geometry.cssWidthPixels * 2 &&
                    (dprInitial === null ||
                        geometry.bufferHeightPixels < dprInitial.bufferHeightPixels)
                );
            })
            .toBe(true);
        await dprPage.close();

        await page.goto('/');
        await resumeClock(page);
        await expectLitPixels(page);
        const before = await readCanvasGeometry(page);
        const tops = await page.evaluate(() => {
            const canvas = document.querySelector('canvas');
            const beforeTop = canvas?.getBoundingClientRect().top ?? null;
            document.documentElement.style.minHeight = '300vh';
            window.scrollTo(0, 400);
            return { beforeTop, afterTop: canvas?.getBoundingClientRect().top ?? null };
        });
        expect(tops.beforeTop).not.toBeNull();
        expect(tops.afterTop).not.toBe(tops.beforeTop);
        await expectLitPixels(page);
        const after = await readCanvasGeometry(page);
        expect(after?.bufferWidthPixels).toBe(before?.bufferWidthPixels);
        expect(after?.bufferHeightPixels).toBe(before?.bufferHeightPixels);
    });

    test('contains context loss, reports it, never reuses the old Engine, and recovers on remount', async ({
        page,
    }) => {
        await page.goto('/');
        await expect(page.locator('canvas')).toHaveCount(1);
        await resumeClock(page);
        await expectLitPixels(page);

        expect(await loseWebGlContext(page)).toBe(true);
        await expect.poll(() => isContextLost(page)).toBe(true);
        // The fault is reported through the scenario onError surface.
        await expect(page.getByText(/WebGL context lost/)).toBeVisible();

        await restoreWebGlContext(page);
        await expect.poll(() => isContextLost(page)).toBe(false);

        // Same mount: the disposed Engine never renders again, even on a restored context.
        await page.waitForTimeout(500);
        const summary = await readCanvasPixelSummary(page);
        expect(summary.hasLitPixels).toBe(false);

        // Remount (fresh page mount): a new Engine renders again.
        await page.reload();
        await resumeClock(page);
        await expectLitPixels(page);

        const screenshot = await captureScreenshot(page, 'input-contracts-context-recovery');
        expect(screenshot.endsWith('.png')).toBe(true);
    });
});
