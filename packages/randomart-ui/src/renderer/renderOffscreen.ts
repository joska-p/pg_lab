import { PipelineRuntime } from '@repo/glaze/core/pipeline/PipelineRuntime';
import type { PipelineDescription } from '@repo/glaze/core/pipeline/types';

export interface OffscreenRenderOptions {
    /** Production pipeline shared with the live canvas, including active effects. */
    readonly pipeline: PipelineDescription;
    /** Value of `iTime`, in seconds. */
    readonly time: number;
    /** Requested side of the square output, in pixels. */
    readonly size: number;
}

/** Largest usable square side: the request, capped by every viewport limit, at least 1. */
export function clampExportSize(requested: number, limits: ArrayLike<number>): number {
    let side = requested;

    for (let index = 0; index < limits.length; index++) {
        const limit = limits[index];

        if (limit !== undefined && limit < side) {
            side = limit;
        }
    }

    return Math.max(1, Math.floor(side));
}

/** Render one first-frame environment through the production pipeline and encode it as a PNG. */
export async function renderToBlob(options: OffscreenRenderOptions): Promise<Blob> {
    const canvas = new OffscreenCanvas(1, 1);
    // This single-frame context must retain its drawing buffer until PNG encoding completes.
    const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
    });
    if (gl === null) {
        throw new Error('PNG export failed: WebGL2 is not available on an OffscreenCanvas');
    }

    let runtime: PipelineRuntime | null = null;
    try {
        const limitsParam = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
        const limits: ArrayLike<number> =
            limitsParam instanceof Int32Array || limitsParam instanceof Float32Array
                ? limitsParam
                : [1, 1];
        const side = clampExportSize(options.size, limits);
        canvas.width = side;
        canvas.height = side;
        if (gl.drawingBufferWidth !== side || gl.drawingBufferHeight !== side) {
            throw new Error(
                `PNG export failed: the GPU cannot allocate a ${side}px drawing buffer`,
            );
        }

        runtime = new PipelineRuntime({ gl, description: options.pipeline });
        runtime.render(0, {
            uResolution: [side, side],
            uTime: options.time,
            uFrameDelta: 0,
            uFrame: 0,
        });

        return await canvas.convertToBlob({ type: 'image/png' });
    } finally {
        runtime?.dispose();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
