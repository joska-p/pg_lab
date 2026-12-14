import { useEffect, useState } from 'react';

import type { Step } from '../processor/manipulations/manifest';
import { processImageInWorker } from '../worker/process-image-in-worker';

export function usePixel(sourceImageData: ImageData | null, steps: readonly Step[]) {
    const [result, setResult] = useState<ImageData[]>([]);

    useEffect(() => {
        if (!sourceImageData) {
            return;
        }

        let cancelled = false;

        async function run(data: ImageData) {
            try {
                const pipelineResult = await processImageInWorker({ sourceImageData: data, steps });

                if (!cancelled) {
                    setResult(pipelineResult);
                }
            } catch (cause) {
                console.error(cause);
            }
        }

        void run(sourceImageData);

        return () => {
            cancelled = true;
        };
    }, [sourceImageData, steps]);

    return result;
}
