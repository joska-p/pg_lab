import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import type { JSHandle, Page } from '@playwright/test';

const EXPORT_SIZE = 2048;
const ARTIFACT_DIRECTORY = fileURLToPath(new URL('./artifacts/', import.meta.url));

interface PixelImage {
    width: number;
    height: number;
    pixels: Uint8Array | Uint8ClampedArray;
}

interface LivePixelImage extends PixelImage {
    hasNonZeroBytes: boolean;
}

type PixelImageHandle = JSHandle<PixelImage>;
type LivePixelImageHandle = JSHandle<LivePixelImage>;

async function setCanvasSize(page: Page, size: number): Promise<void> {
    const canvas = page.locator('canvas');

    await canvas.evaluate((element, side) => {
        element.style.position = 'fixed';
        element.style.inset = '0';
        element.style.width = `${side}px`;
        element.style.height = `${side}px`;
        element.style.minWidth = '0';
        element.style.minHeight = '0';
        element.style.maxWidth = 'none';
        element.style.maxHeight = 'none';
        element.style.aspectRatio = 'auto';
    }, size);
    await expect
        .poll(
            () =>
                canvas.evaluate((element) => {
                    if (!(element instanceof HTMLCanvasElement)) {
                        throw new Error('The stage canvas is not an HTMLCanvasElement.');
                    }

                    return [element.width, element.height];
                }),
            { timeout: 15_000 },
        )
        .toEqual([size, size]);
}

async function captureAfterChange(page: Page, action: () => Promise<void>): Promise<Buffer> {
    const canvas = page.locator('canvas');
    const before = await canvas.screenshot();
    let capture = before;

    await action();
    await expect
        .poll(async () => {
            capture = await canvas.screenshot();

            return capture.equals(before);
        })
        .toBe(false);

    return capture;
}

async function playAndPause(page: Page): Promise<Buffer> {
    const animated = await captureAfterChange(page, async () => {
        await page.getByRole('button', { name: 'Play', exact: true }).click();
    });

    await page.getByRole('button', { name: 'Pause', exact: true }).click();

    return animated;
}

function resetAndCapture(page: Page): Promise<Buffer> {
    return captureAfterChange(page, async () => {
        await page.getByRole('button', { name: 'Reset', exact: true }).click();
    });
}

function readLivePixels(page: Page): Promise<LivePixelImageHandle> {
    return page.evaluateHandle(() => {
        const { promise, resolve, reject } = Promise.withResolvers<LivePixelImage>();

        requestAnimationFrame(() => {
            const canvas = document.querySelector('canvas');
            const gl = canvas?.getContext('webgl2');

            if (!canvas || !gl) {
                reject(new Error('No WebGL2 canvas found.'));

                return;
            }

            const width = gl.drawingBufferWidth;
            const height = gl.drawingBufferHeight;
            const pixels = new Uint8Array(width * height * 4);

            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            resolve({
                width,
                height,
                pixels,
                hasNonZeroBytes: pixels.some((byte) => byte !== 0),
            });
        });

        return promise;
    });
}

async function captureRenderedPixels(page: Page): Promise<LivePixelImageHandle> {
    let selected: LivePixelImageHandle | undefined;

    await expect
        .poll(async () => {
            await page.getByRole('button', { name: 'Reset', exact: true }).click();
            const candidate = await readLivePixels(page);

            if (await candidate.evaluate((image) => image.hasNonZeroBytes)) {
                selected = candidate;

                return true;
            }

            await candidate.dispose();

            return false;
        })
        .toBe(true);

    if (selected === undefined) {
        throw new Error('No rendered live frame was captured.');
    }

    return selected;
}

function decodeExportedPng(page: Page, base64: string): Promise<PixelImageHandle> {
    return page.evaluateHandle(async (encoded): Promise<PixelImage> => {
        const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d');

        if (context === null) {
            throw new Error('Unable to decode the exported PNG.');
        }

        context.drawImage(bitmap, 0, 0);

        return {
            width: bitmap.width,
            height: bitmap.height,
            pixels: context.getImageData(0, 0, bitmap.width, bitmap.height).data,
        };
    }, base64);
}

function comparePixelImages(
    page: Page,
    live: LivePixelImageHandle,
    exported: PixelImageHandle,
): Promise<{ width: number; height: number; mismatchedPixelCount: number }> {
    return page.evaluate(
        ({ liveImage, exportImage }) => {
            if (liveImage.width !== exportImage.width || liveImage.height !== exportImage.height) {
                return { width: 0, height: 0, mismatchedPixelCount: -1 };
            }

            const width = liveImage.width;
            const height = liveImage.height;
            let mismatchedPixelCount = 0;

            for (let y = 0; y < height; y += 1) {
                const exportRow = y * width * 4;
                const liveRow = (height - y - 1) * width * 4;

                for (let x = 0; x < width * 4; x += 4) {
                    for (let channel = 0; channel < 4; channel += 1) {
                        if (
                            liveImage.pixels[liveRow + x + channel] !==
                            exportImage.pixels[exportRow + x + channel]
                        ) {
                            mismatchedPixelCount += 1;
                            break;
                        }
                    }
                }
            }

            return { width, height, mismatchedPixelCount };
        },
        { liveImage: live, exportImage: exported },
    );
}

test('PNG export pixel-equals the live render with active effects', async ({ page }) => {
    await page.goto('/');
    await setCanvasSize(page, EXPORT_SIZE);
    await playAndPause(page);
    await page.getByRole('checkbox', { name: 'grain', exact: true }).check();
    await resetAndCapture(page);
    const live = await captureRenderedPixels(page);

    const downloadPromise = page.waitForEvent('download');

    await page.getByRole('button', { name: 'Export PNG', exact: true }).click();
    const download = await downloadPromise;
    const path = await download.path();

    if (path === null) {
        throw new Error('The PNG download has no local path.');
    }

    const exported = await decodeExportedPng(page, readFileSync(path).toString('base64'));
    const comparison = await comparePixelImages(page, live, exported);

    await live.dispose();
    await exported.dispose();

    expect(comparison).toEqual({
        width: EXPORT_SIZE,
        height: EXPORT_SIZE,
        mismatchedPixelCount: 0,
    });
});

test('paused Reset redraws the zeroed animation state', async ({ page }) => {
    await page.goto('/');
    await setCanvasSize(page, 256);

    await playAndPause(page);
    const initial = await resetAndCapture(page);
    const animated = await playAndPause(page);

    expect(animated.equals(initial)).toBe(false);
    const reset = await resetAndCapture(page);

    expect(reset.equals(initial)).toBe(true);

    mkdirSync(ARTIFACT_DIRECTORY, { recursive: true });
    writeFileSync(`${ARTIFACT_DIRECTORY}randomart-paused-reset.png`, reset);
});
