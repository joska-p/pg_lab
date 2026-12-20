import type { Anchor } from './referenceOrbit.ts';

export interface ReferenceOrbitTask {
    readonly anchor: Anchor;
    readonly zoom: number;
    readonly maxIterations: number;
}

export type ReferenceOrbitWorkerResponse =
    | {
          readonly ok: true;
          readonly texels: Float32Array;
          readonly length: number;
      }
    | {
          readonly ok: false;
          readonly error: string;
      };
