import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import type { Browser, Page } from '@playwright/test';

declare global {
    interface Window {
        e4PointerId?: unknown;
        e4PointerCancelled?: unknown;
        e4CaptureLost?: unknown;
        e4TouchPointerId?: unknown;
        e4TouchPointerType?: unknown;
        e4TouchCancelled?: unknown;
    }
}

// Browser-only evidence (E4). These helpers drive a real WebGL2 context in
// headless Chromium with software rendering (SwiftShader), launched through
// the args in playwright.config.ts. They never replace E1 mock-seam suites.

/** The glaze dev server the E4 harness navigates to. */
export const GLAZE_DEV_SERVER_URL = 'http://localhost:5173/';

/**
 * Creates a page whose context emulates `devicePixelRatio`. DPR is a Playwright context option, so
 * it must be set before navigation.
 */
export async function createPageWithDpr(browser: Browser, dpr: number): Promise<Page> {
    const context = await browser.newContext({
        baseURL: GLAZE_DEV_SERVER_URL,
        deviceScaleFactor: dpr,
    });

    return context.newPage();
}

/** Field defaults for {@linkcode dispatchPointerEvent}. */
export interface PointerDispatchOptions {
    readonly pointerId?: number;
    readonly button?: number;
    readonly clientX?: number;
    readonly clientY?: number;
}

export interface CanvasPixelSummary {
    /** True when at least one sampled pixel has a non-black channel. */
    readonly hasLitPixels: boolean;
    readonly litPixelCount: number;
    readonly sampledPixelCount: number;
}

export interface CanvasGeometry {
    readonly bufferWidthPixels: number;
    readonly bufferHeightPixels: number;
    readonly cssWidthPixels: number;
    readonly cssHeightPixels: number;
}

/** Reads the canvas drawing-buffer and CSS sizes. Null when the selector matches no canvas. */
export function readCanvasGeometry(
    page: Page,
    canvasSelector = 'canvas',
): Promise<CanvasGeometry | null> {
    return page.evaluate((selector) => {
        const canvas = document.querySelector(selector);

        if (!(canvas instanceof HTMLCanvasElement)) {
            return null;
        }

        return {
            bufferWidthPixels: canvas.width,
            bufferHeightPixels: canvas.height,
            cssWidthPixels: canvas.clientWidth,
            cssHeightPixels: canvas.clientHeight,
        };
    }, canvasSelector);
}

/**
 * Reads the whole drawing buffer synchronously inside the frame after the next engine render, so
 * the readback is valid without `preserveDrawingBuffer`. Poll the result with `expect.poll` for
 * stability.
 *
 * A render must happen in the polled frame: a paused engine presents nothing, and the readback then
 * sees an already-cleared buffer. Resume the clock or trigger an invalidation (resize, input)
 * before reading.
 */
export function readCanvasPixelSummary(
    page: Page,
    canvasSelector = 'canvas',
): Promise<CanvasPixelSummary> {
    return page.evaluate(
        (selector) =>
            new Promise<CanvasPixelSummary>((resolve, reject) => {
                requestAnimationFrame(() => {
                    const canvas = document.querySelector<HTMLCanvasElement>(selector);
                    const gl = canvas?.getContext('webgl2');

                    if (!canvas || !gl) {
                        reject(new Error(`No WebGL2 canvas matched "${selector}".`));

                        return;
                    }

                    if (gl.isContextLost()) {
                        reject(new Error('Cannot read pixels from a lost context.'));

                        return;
                    }

                    const width = gl.drawingBufferWidth;
                    const height = gl.drawingBufferHeight;
                    const pixels = new Uint8Array(width * height * 4);

                    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
                    let litPixelCount = 0;

                    for (let offset = 0; offset < pixels.length; offset += 4) {
                        if (
                            pixels[offset] !== 0 ||
                            pixels[offset + 1] !== 0 ||
                            pixels[offset + 2] !== 0
                        ) {
                            litPixelCount += 1;
                        }
                    }

                    resolve({
                        hasLitPixels: litPixelCount > 0,
                        litPixelCount,
                        sampledPixelCount: width * height,
                    });
                });
            }),
        canvasSelector,
    );
}

const LOSE_CONTEXT_EXTENSION_KEY = 'glazeE4LoseContextExtension';

/**
 * Triggers a `WEBGL_lose_context` loss. Returns false when the extension is unavailable, so a
 * missing extension never reads as success. The extension is retained on the canvas for
 * {@linkcode restoreWebGlContext}.
 */
export function loseWebGlContext(page: Page, canvasSelector = 'canvas'): Promise<boolean> {
    return page.evaluate(
        ({ selector, extensionKey }) => {
            const canvas = document.querySelector<HTMLCanvasElement>(selector);

            if (!canvas) {
                throw new Error(`No canvas matched "${selector}".`);
            }

            const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');

            if (!extension) {
                return false;
            }

            Reflect.set(canvas, extensionKey, extension);
            extension.loseContext();

            return true;
        },
        { selector: canvasSelector, extensionKey: LOSE_CONTEXT_EXTENSION_KEY },
    );
}

/** Whether the canvas WebGL2 context is currently lost. Throws when the canvas has no context. */
export function isContextLost(page: Page, canvasSelector = 'canvas'): Promise<boolean> {
    return page.evaluate((selector) => {
        const gl = document.querySelector<HTMLCanvasElement>(selector)?.getContext('webgl2');

        if (!gl) {
            throw new Error(`No WebGL2 canvas matched "${selector}".`);
        }

        return gl.isContextLost();
    }, canvasSelector);
}

/**
 * Restores a context lost through {@linkcode loseWebGlContext}, reusing the extension captured
 * before the loss (`getExtension` returns null on a lost context). The browser only honors the
 * restore when a `webglcontextlost` listener called `preventDefault()`, and the restore must be
 * requested after that event was delivered.
 */
export async function restoreWebGlContext(page: Page, canvasSelector = 'canvas'): Promise<void> {
    await page.evaluate(
        ({ selector, extensionKey }) => {
            const canvas = document.querySelector<HTMLCanvasElement>(selector);

            if (!canvas) {
                throw new Error('No canvas to restore.');
            }

            // Test boundary: the page holds the extension object captured before the loss.
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion
            const extension = Reflect.get(canvas, extensionKey) as WEBGL_lose_context | undefined;

            if (!extension) {
                throw new Error(
                    'No retained WEBGL_lose_context extension; lose the context first.',
                );
            }

            extension.restoreContext();
        },
        { selector: canvasSelector, extensionKey: LOSE_CONTEXT_EXTENSION_KEY },
    );
}

export interface PointerPoint {
    readonly x: number;
    readonly y: number;
}

export interface PointerStrokeOptions {
    /** Held during the stroke. Defaults to the left button. */
    readonly button?: 'left' | 'middle' | 'right';
    /** Runs between `pointerdown` and the first move, e.g. to assert capture engaged. */
    readonly onDown?: () => Promise<void>;
}

/**
 * Drives a trusted pointer sequence (pointerdown/move/up) through the browser's real input
 * pipeline, so native pointer capture engages exactly as with physical input. `pointercancel`
 * cannot come from the mouse API: use {@linkcode dispatchPointerEvent} for it.
 */
export async function pointerStroke(
    page: Page,
    points: readonly PointerPoint[],
    options: PointerStrokeOptions = {},
): Promise<void> {
    const first = points[0];

    if (!first) {
        throw new Error('pointerStroke requires at least one point.');
    }

    const button = options.button ?? 'left';

    await page.mouse.move(first.x, first.y);
    await page.mouse.down({ button });
    await options.onDown?.();

    for (const point of points.slice(1)) {
        await page.mouse.move(point.x, point.y);
    }

    await page.mouse.up({ button });
}

/** Whether the canvas currently holds native pointer capture for `pointerId`. */
export function hasCanvasPointerCapture(
    page: Page,
    pointerId: number,
    canvasSelector = 'canvas',
): Promise<boolean> {
    return page.evaluate(
        ({ selector, pointerId }) => {
            const canvas = document.querySelector<HTMLCanvasElement>(selector);

            if (!canvas) {
                throw new Error(`No canvas matched "${selector}".`);
            }

            return canvas.hasPointerCapture(pointerId);
        },
        { selector: canvasSelector, pointerId },
    );
}

/**
 * Dispatches a `PointerEvent` directly on the canvas — for sequences the mouse API cannot express,
 * e.g. `pointercancel` with `button = -1`.
 */
export async function dispatchPointerEvent(
    page: Page,
    type: string,
    pointer: PointerDispatchOptions = {},
    canvasSelector = 'canvas',
): Promise<void> {
    await page.evaluate(
        ({ canvasSelector, type, pointer }) => {
            const canvas = document.querySelector<HTMLCanvasElement>(canvasSelector);

            if (!canvas) {
                throw new Error(`No canvas matched "${canvasSelector}".`);
            }

            canvas.dispatchEvent(
                new PointerEvent(type, {
                    pointerId: pointer.pointerId ?? 1,
                    button: pointer.button ?? 0,
                    clientX: pointer.clientX ?? 0,
                    clientY: pointer.clientY ?? 0,
                    isPrimary: true,
                    bubbles: true,
                    cancelable: true,
                }),
            );
        },
        { canvasSelector, type, pointer },
    );
}

/** Saves a compositor screenshot as dated visual evidence. */
export async function captureScreenshot(page: Page, name: string): Promise<string> {
    const directory = join(import.meta.dirname, 'artifacts');

    mkdirSync(directory, { recursive: true });
    const path = join(directory, `${name}.png`);

    await page.screenshot({ path });

    return path;
}
