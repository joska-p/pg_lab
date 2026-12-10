import { vi } from 'vite-plus/test';

export function installAnimationFrames() {
    const callbacks = new Map<number, FrameRequestCallback>();
    let nextHandle = 1;

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        const handle = nextHandle;
        nextHandle += 1;
        callbacks.set(handle, callback);
        return handle;
    });
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
        callbacks.delete(handle);
    });

    return {
        get size(): number {
            return callbacks.size;
        },
        runNext(timestampMilliseconds: number): void {
            const next = callbacks.entries().next().value;
            if (!next) {
                throw new Error('No animation frame is scheduled.');
            }
            const [handle, callback] = next;
            callbacks.delete(handle);
            callback(timestampMilliseconds);
        },
    };
}
