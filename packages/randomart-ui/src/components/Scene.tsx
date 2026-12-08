import { createShadertoyAdapter } from '@repo/glaze/core/shadertoy/adapter';
import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { POST_PROCESS_EFFECTS } from '../postProcessing/effects';
import { useCompiledShader } from '../stores/artworkStore';
import { useActiveEffects } from '../stores/postProcessingStore';
import { AppErrorBoundary } from './AppErrorBoundary';

export function Scene() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [containerHeight, setContainerHeight] = useState(0);
    const [containerWidth, setContainerWidth] = useState(0);
    const { source } = useCompiledShader();
    const activeEffects = useActiveEffects();

    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }

        const updateDimensions = () => {
            const dpr = globalThis.devicePixelRatio || 1;
            const drawingWidth = Math.max(1, Math.round(container.clientWidth * dpr));
            const drawingHeight = Math.max(1, Math.round(container.clientHeight * dpr));

            setContainerHeight(drawingHeight);
            setContainerWidth(drawingWidth);
        };

        updateDimensions();

        const observer = new ResizeObserver(updateDimensions);
        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    const effects = useMemo(
        () =>
            POST_PROCESS_EFFECTS.filter((effect) => activeEffects?.[effect.id] === true).sort(
                (a, b) => a.order - b.order,
            ),
        [activeEffects],
    );

    const adapter = useMemo(
        () =>
            createShadertoyAdapter({
                fragmentShader: source,
                height: containerHeight,
                width: containerWidth,
                effects: effects.map((effect) => ({
                    id: effect.id,
                    fragmentShader: effect.fragmentShader,
                })),
            }),
        [source, effects, containerHeight, containerWidth],
    );

    const pipeline = adapter?.description;
    const frameUniforms = adapter?.frameUniforms;

    return (
        <AppErrorBoundary>
            <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
                <GlazeCanvas pipeline={pipeline} frameUniforms={frameUniforms} />
            </div>
        </AppErrorBoundary>
    );
}
