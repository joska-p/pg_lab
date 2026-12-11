import { Button } from '@repo/ui/components/Button';
import { Slider } from '@repo/ui/components/Slider';
import { Stack } from '@repo/ui/components/Stack';
import { useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock } from '../../react/hooks.ts';
import { Readout } from './Readout.tsx';

const MIN_TICK_RATE = 1;
const MAX_TICK_RATE = 30;
const MIN_SPEED = 0.1;
const MAX_SPEED = 4;
const SPEED_STEP = 0.05;

/**
 * Controls of the speed lab: pause, manual step, tick interval and speed.
 *
 * The scheduler renders at a fixed presentation cadence (every animation frame) whenever the clock
 * is running. Ticks drive the simulation independently: the tick pass runs `ticksDue` times per
 * frame, while the frame pass renders every frame.
 */
export function Controls() {
    const clock = useClock();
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

    return (
        <>
            <Button type="button" onClick={handleTogglePause}>
                {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button type="button" onClick={() => clock.step()}>
                Step
            </Button>
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />

            <Slider
                label="Tick interval ms"
                min={MIN_TICK_RATE}
                max={MAX_TICK_RATE}
                step={1}
                value={Math.round(1000 / tickRate)}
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
                    <span style={{ color: 'rgb(255, 255, 255)' }}>flash blanc</span> = un tick a eu
                    lieu cette frame
                </span>

                <span>
                    <strong>Tick interval</strong> = à quelle fréquence la simulation avance.
                </span>

                <span>
                    Change-le seulement : le ruban (ticks) change de vitesse, le disque (temps
                    simulé) garde le même rythme.
                </span>

                <span>
                    <strong>Speed</strong> = multiplicateur global du temps simulé.
                </span>

                <span>
                    Change-le seulement : le ruban <em>et</em> le disque ralentissent ou accélèrent
                    ensemble. Le rendu reste fluide à 60 fps, même au ralenti.
                </span>
            </Stack>
        </>
    );
}
