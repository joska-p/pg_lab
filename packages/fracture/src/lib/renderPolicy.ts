/**
 * Inputs that make a fractal draw stale. The shell (`GpuView`) owns the drawn-frame state; the
 * consumer only declares which inputs count as a change.
 */
export interface FractalRenderInputs {
    readonly params: object;
    readonly cameraVersion: number;
    readonly width: number;
    readonly height: number;
}

export interface FractalCamera {
    getVersion(): number;
}

export type FractalRenderKey = FractalRenderInputs;

/** Reads the current inputs from the store params, the camera version and a canvas size. */
export function readFractalRenderInputs(
    params: object,
    camera: FractalCamera,
    size: { readonly width: number; readonly height: number },
): FractalRenderInputs {
    return {
        params,
        cameraVersion: camera.getVersion(),
        width: size.width,
        height: size.height,
    };
}

/** Snapshot handed to `GpuView` as its `renderKey`. */
export function createFractalRenderKey(inputs: FractalRenderInputs): FractalRenderKey {
    return {
        params: inputs.params,
        cameraVersion: inputs.cameraVersion,
        width: inputs.width,
        height: inputs.height,
    };
}

/**
 * Compares the shell's last drawn key with the consumer's live inputs. Camera and canvas size are
 * read live because they mutate outside React; `params` uses store-reference identity, as before.
 */
export function isSameFractalRenderKey(previous: unknown, live: FractalRenderInputs): boolean {
    if (typeof previous !== 'object' || previous === null) {
        return false;
    }

    const key = previous as Partial<FractalRenderKey>;

    return (
        key.params === live.params &&
        key.cameraVersion === live.cameraVersion &&
        key.width === live.width &&
        key.height === live.height
    );
}
