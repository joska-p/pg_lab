import { vi } from 'vite-plus/test';

export interface CanvasHarness {
    setRect(width: number, height: number): void;
    triggerResize(): void;
}

export function installCanvas(
    gl: WebGL2RenderingContext | null,
    rect: { width: number; height: number } = { width: 200, height: 100 },
): CanvasHarness {
    let width = rect.width;
    let height = rect.height;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: width,
        bottom: height,
        width,
        height,
        toJSON: () => ({}),
    }));
    Object.defineProperties(HTMLCanvasElement.prototype, {
        setPointerCapture: { configurable: true, value: () => {} },
        hasPointerCapture: { configurable: true, value: () => false },
        releasePointerCapture: { configurable: true, value: () => {} },
    });

    let triggerResize: (() => void) | null = null;
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: ResizeObserverCallback) {
                triggerResize = () => {
                    // Test boundary: jsdom has no ResizeObserver implementation.
                    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
                    callback([], this as unknown as ResizeObserver);
                };
            }

            observe() {}
            disconnect() {}
        },
    );

    return {
        setRect(nextWidth, nextHeight) {
            width = nextWidth;
            height = nextHeight;
        },
        triggerResize() {
            triggerResize?.();
        },
    };
}
