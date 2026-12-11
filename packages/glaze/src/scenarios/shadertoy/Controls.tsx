import { useState } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useEngine } from '../../react/hooks.ts';

interface ControlsProps {
    resetAdapter: () => void;
}

export function Controls({ resetAdapter }: ControlsProps) {
    const [paused, setPaused] = useState(false);
    const clock = useClock();
    const engine = useEngine();

    function handleTogglePause(): void {
        setPaused(clock.togglePause());
    }

    function handleReset(): void {
        clock.reset();
        resetAdapter();
        // En pause, le scheduler ne rend que sur invalidation : sans cela, le reset reste invisible
        // jusqu'à la reprise de la lecture.
        engine?.invalidate();
    }

    return (
        <>
            <button type="button" onClick={handleTogglePause}>
                {paused ? 'Reprendre' : 'Pause'}
            </button>
            <button type="button" onClick={handleReset}>
                Réinitialiser
            </button>{' '}
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
        </>
    );
}
