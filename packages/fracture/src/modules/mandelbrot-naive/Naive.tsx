import type { UniformValue } from '@repo/surface/gpu/types';
import { GpuView } from '@repo/surface/react/GpuView';
import { useCameraControls } from '@repo/surface/react/useCameraControls';
import { useCallback, useEffect, useRef, useState } from 'react';

import { computeMaxIterations } from '../../core/iterationPolicy';
import { isPerfEnabled, perfLoopEnter, perfLoopExit, recordFractalFrame } from '../../lib/perf';
import {
    createFractalRenderKey,
    isSameFractalRenderKey,
    readFractalRenderInputs,
} from '../../lib/renderPolicy';
import { assemble } from '../../shaders/assemble';
import lightingChunk from '../../shaders/chunks/lighting.glsl?raw';
import oklchChunk from '../../shaders/chunks/oklch.glsl?raw';
import naiveBody from './naive.glsl?raw';
import { camera, useParams } from './store';
import type { FractalParams } from './store';

const naiveShader = assemble(oklchChunk, lightingChunk, naiveBody);

interface CameraView {
    x: number;
    y: number;
    zoom: number;
}

function naiveUniforms(
    params: FractalParams,
    view: CameraView,
    width: number,
    height: number,
): Record<string, UniformValue> {
    // Normalize the camera pan by zoom and canvas size into UV space. The shader
    // applies u_panOffset after zoom, and a drag offset moves content opposite the
    // cursor, so x is negated. The −0.5·drift terms pin the anchor to screenToWorld
    // across zoom: the shader's (uv − 0.5) reference sits inside the /zoom divide.
    const panNormX = view.x / view.zoom / width;
    const panNormY = view.y / view.zoom / height;
    const drift = 1.0 - 1.0 / view.zoom;

    return {
        u_camera: [view.x, view.y, view.zoom],
        u_panOffset: [-panNormX - 0.5 * drift, panNormY + 0.5 * drift],
        u_aspect: width / height,
        u_iterationBase: params.iterationBase,
        u_iterationScale: params.iterationScale,
        u_iterationCap: params.iterationCap,
        u_interiorScale: params.interiorScale,
        u_pixelEps: params.pixelEps,
        u_sunAngle: params.sunAngle,
        u_bumpHeight: params.bumpHeight,
        u_ambient: params.ambientLight,
        u_hueShift: params.hueShift,
        u_hueFrequency: params.hueFrequency,
        u_chromaScale: params.chromaScale,
    };
}

export function Naive() {
    const params = useParams();
    const [size, setSize] = useState({ width: 0, height: 0 });
    const sizeRef = useRef(size);
    const isSameRenderKey = useCallback(
        (previous: unknown) =>
            isSameFractalRenderKey(
                previous,
                readFractalRenderInputs(params, camera, sizeRef.current),
            ),
        [params],
    );
    const cameraControls = useCameraControls(camera, {
        pan: { buttons: ['left', 'middle'] },
        zoom: { speed: 1.2 },
    });

    useEffect(() => {
        if (!isPerfEnabled()) {
            return;
        }
        perfLoopEnter();
        return () => {
            perfLoopExit();
        };
    }, []);

    return (
        <GpuView
            {...cameraControls}
            className="h-full w-full"
            fragmentShader={naiveShader}
            renderKey={createFractalRenderKey(readFractalRenderInputs(params, camera, size))}
            isSameRenderKey={isSameRenderKey}
            onFrame={(surface) => {
                if (
                    surface.width !== sizeRef.current.width ||
                    surface.height !== sizeRef.current.height
                ) {
                    const next = { width: surface.width, height: surface.height };
                    sizeRef.current = next;
                    setSize(next);
                }
                camera.setViewport(sizeRef.current);
            }}
            uniforms={(surface) => {
                const t0 = isPerfEnabled() ? performance.now() : 0;
                const result = naiveUniforms(params, camera, surface.width, surface.height);
                if (isPerfEnabled()) {
                    recordFractalFrame(performance.now() - t0, surface.width, surface.height, {
                        maxIterations: computeMaxIterations(
                            camera.zoom,
                            params.iterationBase,
                            params.iterationScale,
                            params.iterationCap,
                        ),
                        zoom: camera.zoom,
                    });
                }

                return result;
            }}
        />
    );
}
