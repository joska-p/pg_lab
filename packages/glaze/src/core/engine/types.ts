import type { FrameInfo } from '../time/types.ts';
import type { Point2D } from '../view/types.ts';

/**
 * Per-frame data snapshotted by the facade before a render. The core never reads controllers: the
 * facade copies the current values into this record and passes it to `render`.
 */
export interface FrameContext extends FrameInfo {
    readonly width: number;
    readonly height: number;
    readonly view: { readonly center: Point2D; readonly zoom: number } | null;
    readonly pointer: {
        readonly position: Point2D;
        readonly previousPosition: Point2D;
        readonly pressed: boolean;
    } | null;
}
