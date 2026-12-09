import { useEffect, useRef, useState } from 'react';

import { renderCompareSlider } from './compareSliderRenderer';

interface UseCompareSliderArgs {
    source: ImageData;
    result: ImageData;
}

export function useCompareSlider({ source, result }: UseCompareSliderArgs) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [sliderPos, setSliderPos] = useState(50);

    const offscreenRef = useRef<
        | {
              source: HTMLCanvasElement;
              result: HTMLCanvasElement;
          }
        | undefined
    >(undefined);
    const prevSourceRef = useRef<ImageData | undefined>(undefined);
    const prevResultRef = useRef<ImageData | undefined>(undefined);

    const width = source.width;
    const height = source.height;

    useEffect(() => {
        const needsRebuild =
            !offscreenRef.current ||
            prevSourceRef.current !== source ||
            prevResultRef.current !== result;

        if (needsRebuild) {
            const s = document.createElement('canvas');
            const sContext = s.getContext('2d');

            if (!sContext) {
                return;
            }

            s.width = source.width;
            s.height = source.height;
            sContext.putImageData(source, 0, 0);

            const r = document.createElement('canvas');
            const rContext = r.getContext('2d');

            if (!rContext) {
                return;
            }

            r.width = result.width;
            r.height = result.height;
            rContext.putImageData(result, 0, 0);

            offscreenRef.current = { source: s, result: r };
            prevSourceRef.current = source;
            prevResultRef.current = result;
        }

        const canvas = canvasRef.current;

        if (!canvas) {
            return;
        }

        const ctx = canvas.getContext('2d');

        if (!ctx) {
            return;
        }

        if (!offscreenRef.current) {
            return;
        }

        const { source: srcCanvas, result: resCanvas } = offscreenRef.current;

        renderCompareSlider({
            ctx,
            srcCanvas,
            resCanvas,
            sliderPos,
            width,
            height,
        });
    }, [source, result, sliderPos, width, height]);

    const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSliderPos(e.currentTarget.valueAsNumber);
    };

    return {
        canvasRef,
        width,
        height,
        sliderPos,
        handleSliderChange,
    };
}
