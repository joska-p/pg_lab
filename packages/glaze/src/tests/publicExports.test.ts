import { Engine } from '@repo/glaze/core/engine/Engine';
import { EngineStore } from '@repo/glaze/core/engine/EngineStore';
import { GlazeFault } from '@repo/glaze/core/errors';
import { InputManager } from '@repo/glaze/core/input/InputManager';
import { PipelineRuntime } from '@repo/glaze/core/pipeline/PipelineRuntime';
import { Uniforms } from '@repo/glaze/core/pipeline/Uniforms';
import { Pointer } from '@repo/glaze/core/pointer/Pointer';
import { createShadertoyAdapter } from '@repo/glaze/core/shadertoy/adapter';
import { wrapShadertoyFragment } from '@repo/glaze/core/shadertoy/wrap';
import { Clock } from '@repo/glaze/core/time/Clock';
import { FrameScheduler } from '@repo/glaze/core/time/FrameScheduler';
import {
    clientDeltaToSceneDelta,
    clientToCanvasPoint,
    clientToScenePoint,
    screenToScene,
} from '@repo/glaze/core/view/coordinates';
import { View } from '@repo/glaze/core/view/View';
import { CameraControls } from '@repo/glaze/react/CameraControls';
import { Fps } from '@repo/glaze/react/Fps';
import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';
import { GlazeProvider } from '@repo/glaze/react/GlazeProvider';
import {
    useClock,
    useEngine,
    useEngineStore,
    useGlazeControllers,
    usePointer,
    useUniforms,
    useView,
} from '@repo/glaze/react/hooks';
import { describe, expect, it } from 'vite-plus/test';

describe('public package exports', () => {
    it('resolves every documented entry point', () => {
        const runtimeExports = [
            GlazeFault,
            Engine,
            EngineStore,
            InputManager,
            PipelineRuntime,
            Uniforms,
            Pointer,
            createShadertoyAdapter,
            wrapShadertoyFragment,
            Clock,
            FrameScheduler,
            View,
            screenToScene,
            clientToCanvasPoint,
            clientToScenePoint,
            clientDeltaToSceneDelta,
        ];
        const reactExports = [
            CameraControls,
            Fps,
            GlazeCanvas,
            GlazeProvider,
            useClock,
            useEngine,
            useEngineStore,
            useGlazeControllers,
            usePointer,
            useUniforms,
            useView,
        ];

        for (const entry of [...runtimeExports, ...reactExports]) {
            expect(entry).toBeDefined();
        }
    });
});
