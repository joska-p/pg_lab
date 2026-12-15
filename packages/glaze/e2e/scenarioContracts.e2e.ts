import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { captureScreenshot, readCanvasGeometry, readCanvasPixelSummary } from './harness';

const ART_CANVAS_DEV_SERVER_URL = 'http://localhost:5174/';

async function selectScenario(page: Page, id: string): Promise<void> {
    await page.goto('/');
    await page.getByLabel('Choose a scenario').selectOption(id);
    await expect(page.locator('canvas')).toHaveCount(1);
}

function hasWhitePixelAt(page: Page, normalizedX: number, normalizedY: number): Promise<boolean> {
    return page.evaluate(
        ({ x, y }) => {
            const canvas = document.querySelector('canvas');
            const gl = canvas?.getContext('webgl2');
            if (!canvas || !gl) {
                throw new Error('No WebGL2 canvas.');
            }
            const promise = new Promise<boolean>((resolve) => {
                canvas.addEventListener(
                    'pointermove',
                    () => {
                        requestAnimationFrame(() => {
                            const centerX = Math.floor(x * (gl.drawingBufferWidth - 1));
                            const readY = Math.floor(y * (gl.drawingBufferHeight - 1));
                            const pixels = new Uint8Array(5 * 4);
                            gl.readPixels(
                                centerX - 2,
                                readY,
                                5,
                                1,
                                gl.RGBA,
                                gl.UNSIGNED_BYTE,
                                pixels,
                            );
                            const bytes = new DataView(
                                pixels.buffer,
                                pixels.byteOffset,
                                pixels.byteLength,
                            );
                            for (let offset = 0; offset < pixels.length; offset += 4) {
                                if (
                                    bytes.getUint8(offset) > 240 &&
                                    bytes.getUint8(offset + 1) > 240 &&
                                    bytes.getUint8(offset + 2) > 240
                                ) {
                                    resolve(true);
                                    return;
                                }
                            }
                            resolve(false);
                        });
                    },
                    { once: true },
                );
            });
            return promise;
        },
        { x: normalizedX, y: normalizedY },
    );
}

async function hasLitPixels(page: Page): Promise<boolean> {
    const summary = await readCanvasPixelSummary(page);
    return summary.hasLitPixels;
}

test.describe('W7 scenario and consumer contracts', () => {
    test('places the Equalizer pointer line under the pointer on a portrait canvas', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 600, height: 900 });
        await page.goto(ART_CANVAS_DEV_SERVER_URL);
        await page.getByLabel('Choose an experiment').selectOption('equalizer');
        const canvas = page.locator('canvas');
        await expect(canvas).toHaveCount(1);
        await expect(page.getByRole('slider', { name: 'Divisions' })).toBeVisible();
        const box = await canvas.boundingBox();
        if (!box) {
            throw new Error('The Equalizer canvas has no bounding box.');
        }

        let moveCount = 0;
        await expect
            .poll(
                async () => {
                    const reading = hasWhitePixelAt(page, 0.75, 0.25);
                    const offset = moveCount % 2 === 0 ? -0.25 : 0.25;
                    moveCount += 1;
                    await page.mouse.move(
                        box.x + box.width * 0.75 + offset,
                        box.y + box.height * 0.75,
                    );
                    return reading;
                },
                { timeout: 15_000 },
            )
            .toBe(true);
        await captureScreenshot(page, 'w7-equalizer-portrait');
    });

    test('renders the aspect-corrected post-process vignette with honest panel copy', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1100, height: 650 });
        await selectScenario(page, 'post-process');

        await expect(page.getByText('render-source → apply-vignette → display')).toBeVisible();
        await expect(page.getByText(/fixed at 512 × 512 pixels/u)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Step' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /reset/iu })).toHaveCount(0);
        await expect.poll(() => hasLitPixels(page)).toBe(true);
        await captureScreenshot(page, 'w7-post-process-vignette');
    });

    test('keeps the Shadertoy effect chain rendering at canvas size after resizes', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 900, height: 600 });
        await selectScenario(page, 'shadertoy');
        await page.getByRole('checkbox', { name: 'Effects' }).check();
        await expect(page.getByRole('checkbox', { name: 'Effects' })).toBeChecked();

        await page.setViewportSize({ width: 1040, height: 680 });
        await expect
            .poll(async () => {
                const geometry = await readCanvasGeometry(page);
                return (
                    geometry !== null &&
                    geometry.bufferWidthPixels === geometry.cssWidthPixels &&
                    geometry.bufferHeightPixels === geometry.cssHeightPixels
                );
            })
            .toBe(true);
        await expect.poll(() => hasLitPixels(page)).toBe(true);
        await captureScreenshot(page, 'w7-shadertoy-chain-resized');
    });

    test('restores the initial Fractal pixels with Reset view', async ({ page }) => {
        await selectScenario(page, 'fractal');
        const canvas = page.locator('canvas');
        await expect.poll(() => hasLitPixels(page)).toBe(true);
        const initial = await canvas.screenshot();

        await canvas.hover();
        await page.mouse.wheel(0, 240);
        await expect.poll(async () => !initial.equals(await canvas.screenshot())).toBe(true);

        await page.getByRole('button', { name: 'Reset view' }).click();
        await expect.poll(async () => initial.equals(await canvas.screenshot())).toBe(true);
        await captureScreenshot(page, 'w7-fractal-reset-view');
    });

    test('shows the localized lazy-loading fallback instead of a blank root', async ({ page }) => {
        const gate: { release?: () => void } = {};
        const importGate = new Promise<void>((resolve) => {
            gate.release = resolve;
        });
        await page.route(/\/src\/scenarios\/conway\/Scenario\.tsx/u, async (route) => {
            await importGate;
            await route.continue();
        });

        await page.goto('/', { waitUntil: 'commit' });
        await expect(page.getByText('Loading scenario…')).toBeVisible();
        await expect(page.locator('main')).not.toBeEmpty();
        await captureScreenshot(page, 'w7-lazy-loading-fallback');

        const releaseImport = gate.release;
        if (!releaseImport) {
            throw new Error('The lazy import gate was not initialized.');
        }
        releaseImport();
        await expect(page.locator('canvas')).toHaveCount(1);
    });
});
