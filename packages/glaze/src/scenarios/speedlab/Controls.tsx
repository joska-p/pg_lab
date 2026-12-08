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
        <div
            style={{
                position: 'absolute',
                top: 12,
                left: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                minWidth: 280,
                padding: '10px 12px',
                borderRadius: 6,
                background: 'rgba(16, 17, 22, 0.72)',
                color: '#f3f4f6',
                fontFamily: 'system-ui, sans-serif',
                fontSize: 13,
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" onClick={handleTogglePause}>
                    {paused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" onClick={() => clock.step()}>
                    Step
                </button>
                <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span>
                    Tick interval: {Math.round(1000 / tickRate)} ms ({tickRate}/s)
                </span>
                <input
                    type="range"
                    min={MIN_TICK_RATE}
                    max={MAX_TICK_RATE}
                    step={1}
                    value={tickRate}
                    onChange={(event) => handleTickRateChange(Number(event.currentTarget.value))}
                />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span>Speed: {speed.toFixed(2)}x</span>
                <input
                    type="range"
                    min={MIN_SPEED}
                    max={MAX_SPEED}
                    step={SPEED_STEP}
                    value={speed}
                    onChange={(event) => handleSpeedChange(Number(event.currentTarget.value))}
                />
            </label>

            <Readout clock={clock} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: 0.75 }}>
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
            </div>

            <div
                style={{
                    marginTop: 10,
                    paddingTop: 8,
                    borderTop: '1px solid rgba(255,255,255,0.2)',
                    fontSize: 11,
                    opacity: 0.85,
                    lineHeight: 1.4,
                }}
            >
                <span style={{ display: 'block', marginBottom: 4 }}>
                    <strong>Tick interval</strong> = à quelle fréquence la simulation avance.
                </span>
                <span style={{ display: 'block', marginBottom: 4 }}>
                    Change-le seulement : le ruban (ticks) change de vitesse, le disque (temps
                    simulé) garde le même rythme.
                </span>
                <span style={{ display: 'block', marginBottom: 4 }}>
                    <strong>Speed</strong> = multiplicateur global du temps simulé.
                </span>
                <span style={{ display: 'block' }}>
                    Change-le seulement : le ruban <em>et</em> le disque ralentissent ou accélèrent
                    ensemble. Le rendu reste fluide à 60 fps, même au ralenti.
                </span>
            </div>
        </div>
    );
}
