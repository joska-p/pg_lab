import { expect, test } from '@playwright/test';
import type { Locator, TestInfo } from '@playwright/test';

// App-level browser evidence (E4) for #63: the real mandelclaude-perturbation
// Experiment, rendered by GlazeCanvas/PipelineRuntime, driven through the real
// CameraControls and reset button. Complements colorizePass.e2e.ts, whose
// harness screenshots are not of the app canvas.

test.use({ viewport: { width: 1000, height: 700 } });

/**
 * Waits until the canvas shows a settled image: two consecutive identical screenshots, rich enough
 * to rule out a blank or uniform canvas, and (when requested) different from a previous view.
 * Returns the settled PNG.
 */
async function waitForSettledImage(
    canvas: Locator,
    options: { minBytes: number; differentFrom?: Buffer },
): Promise<Buffer> {
    let latest: Buffer | undefined;
    let previous: Buffer | undefined;

    await expect
        .poll(
            async () => {
                const shot = await canvas.screenshot();
                const settled = previous !== undefined && shot.equals(previous);

                previous = shot;
                latest = shot;

                return (
                    shot.length >= options.minBytes &&
                    settled &&
                    (options.differentFrom === undefined || !shot.equals(options.differentFrom))
                );
            },
            { timeout: 90_000, intervals: [500, 1_000, 2_000] },
        )
        .toBe(true);

    if (latest === undefined) {
        throw new Error('No canvas image was captured.');
    }

    return latest;
}

test.describe('mandelclaude-perturbation Experiment: final image and interactions (#63)', () => {
    test('colorized initial view, zoom step, pan with re-anchoring, and reset without an Engine fault', async ({
        page,
    }, testInfo: TestInfo) => {
        test.setTimeout(300_000);
        const pageErrors: string[] = [];
        const consoleErrors: string[] = [];

        page.on('pageerror', (error) => {
            pageErrors.push(error.message);
        });
        page.on('console', (message) => {
            if (message.type() === 'error') {
                consoleErrors.push(message.text());
            }
        });

        await page.goto('/');
        const initialCanvas = await page.locator('canvas').elementHandle();

        await page.getByLabel('Choose an experiment').selectOption('mandelclaude-perturbation');

        // The previous Experiment's canvas unmounts while the lazy one loads.
        if (initialCanvas !== null) {
            await page.waitForFunction((el) => !el.isConnected, initialCanvas);
        }

        const canvas = page.locator('canvas');

        await canvas.waitFor({ state: 'visible' });

        // Initial view: a recognizable, non-uniform fractal on the app canvas.
        const initial = await waitForSettledImage(canvas, { minBytes: 20_000 });
        const initialPath = testInfo.outputPath('experiment-initial.png');

        await canvas.screenshot({ path: initialPath });
        await testInfo.attach('experiment-initial', {
            path: initialPath,
            contentType: 'image/png',
        });

        // Zoom step through the real wheel controls (deltaY < 0 zooms in).
        await canvas.hover();
        await page.mouse.wheel(0, -120);
        await waitForSettledImage(canvas, { minBytes: 20_000, differentFrom: initial });
        const zoomPath = testInfo.outputPath('experiment-zoom.png');

        await canvas.screenshot({ path: zoomPath });
        await testInfo.attach('experiment-zoom', { path: zoomPath, contentType: 'image/png' });
        const zoomed = await canvas.screenshot();

        // Pan with the middle button, far enough that the view-center drift
        // crosses the Scene's re-anchoring threshold (|center| * zoom > 0.25).
        const box = await canvas.boundingBox();

        if (box === null) {
            throw new Error('The Experiment canvas has no layout box.');
        }

        const centerX = box.x + box.width / 2;
        const centerY = box.y + box.height / 2;

        await page.mouse.move(centerX, centerY);
        await page.mouse.down({ button: 'middle' });
        await page.mouse.move(centerX + 320, centerY + 160, { steps: 12 });
        await page.mouse.up({ button: 'middle' });
        await waitForSettledImage(canvas, { minBytes: 0, differentFrom: zoomed });

        // View reset restores the exact initial image: same anchor, same view,
        // deterministic pipeline.
        await page.getByRole('button', { name: 'Réinitialiser la vue' }).click();
        await expect
            .poll(
                async () => {
                    const shot = await canvas.screenshot();

                    return shot.equals(initial);
                },
                { timeout: 90_000, intervals: [500, 1_000, 2_000] },
            )
            .toBe(true);

        // An Engine fault is thrown from the frame loop (pageerror), and a
        // failed re-anchor logs a console error: neither may have happened.
        expect(pageErrors, 'Engine faults during the interactions').toEqual([]);
        expect(consoleErrors, 'console errors during the interactions').toEqual([]);
    });

    test('rapid wheel bursts stay responsive and settle without context loss (#65)', async ({
        page,
    }) => {
        test.setTimeout(120_000);
        const pageErrors: string[] = [];
        const consoleErrors: string[] = [];

        page.on('pageerror', (error) => {
            pageErrors.push(error.message);
        });
        page.on('console', (message) => {
            if (message.type() === 'error') {
                consoleErrors.push(message.text());
            }
        });

        await page.goto('/');
        const initialCanvas = await page.locator('canvas').elementHandle();

        await page.getByLabel('Choose an experiment').selectOption('mandelclaude-perturbation');

        if (initialCanvas !== null) {
            await page.waitForFunction((el) => !el.isConnected, initialCanvas);
        }

        const canvas = page.locator('canvas');

        await canvas.waitFor({ state: 'visible' });

        const initial = await waitForSettledImage(canvas, { minBytes: 20_000 });

        const box = await canvas.boundingBox();

        if (box === null) {
            throw new Error('The Experiment canvas has no layout box.');
        }

        // Aim at Seahorse Valley (-0.75, 0.1) in canvas-center-relative pixels (halfScale = 350).
        const clientX = box.x + box.width / 2 - 66;
        const clientY = box.y + box.height / 2 - 26;

        // Dispatch a true rapid wheel burst (60 ticks in one frame) so coalescing and
        // progressive iteration budgeting are exercised without blocking on SwiftShader per tick.
        await canvas.evaluate(
            (el, { x, y }) => {
                for (let i = 0; i < 60; i++) {
                    el.dispatchEvent(
                        new WheelEvent('wheel', {
                            deltaY: -120,
                            clientX: x,
                            clientY: y,
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                }
            },
            { x: clientX, y: clientY },
        );

        const settled = await waitForSettledImage(canvas, { minBytes: 0, differentFrom: initial });

        expect(settled.length).toBeGreaterThan(1_000);

        expect(pageErrors, 'Engine faults during rapid wheel burst').toEqual([]);
        expect(consoleErrors, 'console errors during rapid wheel burst').toEqual([]);
    });
});
