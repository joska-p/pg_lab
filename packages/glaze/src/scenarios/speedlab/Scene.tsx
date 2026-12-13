import { useCallback, useRef, useState } from 'react';

import type { FrameContext } from '../../core/engine/types.ts';
import type { PipelineDescription } from '../../core/pipeline/types.ts';
import { GlazeCanvas } from '../../react/GlazeCanvas.tsx';

// The counter lives in a single RGBA8 texel: its red channel holds the tick count modulo 256.
const COUNTER_INIT_FRAGMENT_SHADER = `#version 300 es
precision highp float;

out vec4 fragColor;

void main() {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
}
`;

const COUNTER_TICK_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uCounter;

out vec4 fragColor;

void main() {
    // One tick, one step of the counter: the texel loops over 256 ticks.
    float count = floor(texelFetch(uCounter, ivec2(0), 0).r * 255.0 + 0.5);
    count = mod(count + 1.0, 256.0);
    fragColor = vec4(count / 255.0, 0.0, 0.0, 1.0);
}
`;

const DISPLAY_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uCounter;
uniform vec2 uResolution;
uniform float uTime;
uniform float uRealElapsed;
uniform float uTickFlash;

out vec4 fragColor;

const float TAU = 6.28318530718;

void main() {
    vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / (0.5 * min(uResolution.x, uResolution.y));

    vec3 color = vec3(0.04, 0.05, 0.08);

    // Tick tape: 64 cells, one per tick. The lit cells count the ticks since the last wrap.
    float count = floor(texelFetch(uCounter, ivec2(0), 0).r * 255.0 + 0.5);
    float litCells = mod(count, 64.0);
    float tapeWidth = 1.6;
    float cellWidth = tapeWidth / 64.0;
    float tapeX = scene.x + 0.8;

    if (tapeX >= 0.0 && tapeX < tapeWidth && abs(scene.y + 0.82) < 0.06) {
        float cell = floor(tapeX / cellWidth);
        color = cell < litCells ? vec3(0.35, 0.95, 0.65) : vec3(0.10, 0.12, 0.17);
        if (fract(tapeX / cellWidth) < 0.12) {
            color *= 0.65;
        }
    }

    // Clock disk: the radius follows the simulated time (uTime), which the speed knob scales.
    float clockRadius = 0.28 + 0.16 * sin(TAU * uTime / 2.0);
    float distanceToCenter = length(scene);
    float disk = 1.0 - smoothstep(clockRadius - 0.012, clockRadius + 0.012, distanceToCenter);
    color = mix(color, vec3(0.95, 0.50, 0.20), disk);

    // Real-time ring: same pulse, but driven by wall-clock time. At speed 1 both coincide.
    float realRadius = 0.28 + 0.16 * sin(TAU * uRealElapsed / 2.0);
    float ring = smoothstep(realRadius - 0.012, realRadius + 0.012, distanceToCenter) -
        smoothstep(realRadius + 0.012, realRadius + 0.030, distanceToCenter);
    color = mix(color, vec3(0.40, 0.75, 1.00), ring);

    // Tick flash: white spark that lights up when one or more ticks ran this frame.
    // It marks the simulation cadence, independent of the frame rate.
    float flashCenter = length(scene);
    float flash = 1.0 - smoothstep(0.42, 0.50, flashCenter);
    color = mix(color, vec3(1.0, 1.0, 1.0), uTickFlash * flash * 0.9);

    fragColor = vec4(color, 1.0);
}
`;

const SPEED_LAB_PIPELINE: PipelineDescription = {
    resources: [
        {
            id: 'counter',
            width: 1,
            height: 1,
            wrap: 'clamp',
        },
    ],
    passes: [
        {
            id: 'counter-init',
            cadence: 'init',
            fragmentShader: COUNTER_INIT_FRAGMENT_SHADER,
            target: { resource: 'counter' },
        },
        {
            id: 'counter-tick',
            cadence: 'tick',
            fragmentShader: COUNTER_TICK_FRAGMENT_SHADER,
            reads: [{ uniform: 'uCounter', resource: 'counter' }],
            target: { resource: 'counter' },
        },
        {
            id: 'display',
            cadence: 'frame',
            fragmentShader: DISPLAY_FRAGMENT_SHADER,
            reads: [{ uniform: 'uCounter', resource: 'counter' }],
            target: 'screen',
        },
    ],
};

/**
 * Puts the two time knobs side by side: a tick pass advances a counter texture, a frame pass
 * animates a pulse from the clock time. The wall-clock reference ring makes the time scale
 * visible.
 */
export function Scene() {
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const realTimeOriginRef = useRef<number | null>(null);

    // The wall-clock reference starts on the first frame, like the clock's elapsed time, so both
    // pulses coincide at speed 1. `uTime` comes from the standard environment.
    const frameUniforms = useCallback((context: FrameContext) => {
        const origin = realTimeOriginRef.current ?? context.timestampMilliseconds;
        realTimeOriginRef.current = origin;

        return {
            uRealElapsed: (context.timestampMilliseconds - origin) / 1000,
            // 1 when at least one tick ran this frame, 0 otherwise. Marks the simulation cadence.
            uTickFlash: context.ticksDue > 0 ? 1.0 : 0.0,
        };
    }, []);

    return (
        <>
            <GlazeCanvas
                pipeline={SPEED_LAB_PIPELINE}
                frameUniforms={frameUniforms}
                onError={(error) => setErrorMessage(error.message)}
                style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none' }}
            />
            {errorMessage && (
                <div
                    role="alert"
                    style={{
                        position: 'absolute',
                        bottom: 12,
                        left: 12,
                        padding: '8px 12px',
                        borderRadius: 6,
                        background: 'rgba(153, 27, 27, 0.9)',
                        color: '#fff',
                        fontFamily: 'monospace',
                        fontSize: 13,
                    }}
                >
                    {errorMessage}
                </div>
            )}
        </>
    );
}
