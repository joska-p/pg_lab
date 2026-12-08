import { useState, useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useUniforms } from '../../react/hooks.ts';

export function Controls() {
    const [intensity, setIntensity] = useState(1);
    const clock = useClock();
    const uniforms = useUniforms();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleIntensityChange(event: React.ChangeEvent<HTMLInputElement>): void {
        const value = parseFloat(event.currentTarget.value);
        setIntensity(value);
        uniforms.set('uIntensity', value);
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
                    {paused ? 'Reprendre' : 'Pause'}
                </button>
                <button type="button" onClick={() => clock.step()}>
                    Step
                </button>
                <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span>Vignette intensity: {intensity.toFixed(2)}</span>
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={intensity}
                    onChange={handleIntensityChange}
                    style={{ width: 200 }}
                />
            </label>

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
                    <strong>Pipeline déclaratif</strong> : init → vignette → display.
                </span>
                <span style={{ display: 'block' }}>
                    {`Chaque passe lit la ressource précédente via \`reads\` et écrit dans la
                    suivante via \`target: { resource }\`. Aucun accès impératif au GPU n'est
                    nécessaire.`}
                </span>
            </div>
        </div>
    );
}
