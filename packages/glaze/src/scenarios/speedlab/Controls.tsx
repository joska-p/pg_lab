import { Button } from '@repo/ui/components/Button';
import { Slider } from '@repo/ui/components/Slider';
import { Stack } from '@repo/ui/components/Stack';
import { useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useEngine } from '../../react/hooks.ts';
import { Readout } from './Readout.tsx';

const MIN_TICK_RATE = 1;
const MAX_TICK_RATE = 30;
const MIN_SPEED = 0.1;
const MAX_SPEED = 4;
const SPEED_STEP = 0.05;

/**
 * Controls of the speed lab: pause, manual step, tick rate and speed.
 *
 * The scheduler renders at a fixed presentation cadence (every animation frame) whenever the clock
 * is running. Ticks drive the simulation independently: the tick pass runs `ticksDue` times per
 * frame, while the frame pass renders every frame.
 */
export function Controls() {
    const clock = useClock();
    const engine = useEngine();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);
    const tickIntervalSeconds = useSyncExternalStore(
        clock.subscribe,
        () => clock.tickIntervalSeconds,
    );
    const speed = useSyncExternalStore(clock.subscribe, () => clock.speed);
    const tickRate = Math.round(1 / tickIntervalSeconds);

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleTickRateChange(rate: number): void {
        clock.setTickInterval(1 / rate);
    }

    function handleSpeedChange(nextSpeed: number): void {
        clock.setSpeed(nextSpeed);
    }

    function handleResetTime(): void {
        clock.reset();
        engine?.invalidate();
    }

    return (
        <>
            <Button type="button" onClick={handleTogglePause}>
                {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button type="button" onClick={() => clock.step()}>
                Step
            </Button>
            <Button type="button" onClick={handleResetTime}>
                Reset time
            </Button>
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />

            <Slider
                label="Tick rate (Hz)"
                min={MIN_TICK_RATE}
                max={MAX_TICK_RATE}
                step={1}
                value={tickRate}
                onValueChange={handleTickRateChange}
            />

            <Slider
                label="Speed"
                min={MIN_SPEED}
                max={MAX_SPEED}
                step={SPEED_STEP}
                value={speed}
                onValueChange={handleSpeedChange}
            />

            <Readout clock={clock} />

            <Stack>
                <span>
                    <span style={{ color: 'rgb(242, 128, 51)' }}>disk</span> = simulated time
                    (uTime, scaled by speed)
                </span>
                <span>
                    <span style={{ color: 'rgb(102, 191, 255)' }}>ring</span> = real time (never
                    changes)
                </span>

                <span>
                    <span style={{ color: 'rgb(89, 242, 166)' }}>tape</span> = ticks (tick interval)
                </span>

                <span>
                    <span style={{ color: 'rgb(255, 255, 255)' }}>white flash</span> = a tick ran
                    during this frame
                </span>

                <span>
                    <strong>Tick rate</strong> = how often the simulation advances.
                </span>

                <span>
                    Change only this: the tape (ticks) changes pace while the disk (simulated time)
                    keeps the same rhythm.
                </span>

                <span>
                    <strong>Speed</strong> = global simulated-time multiplier.
                </span>

                <span>
                    Change only this: both the tape <em>and</em> the disk slow down or speed up
                    together. Rendering stays smooth at 60 fps, even at low speed.
                </span>
            </Stack>
        </>
    );
}
