import { Checkbox } from '@repo/ui/components/Checkbox';
import { useSyncExternalStore } from 'react';

import { Fps } from '../../react/Fps.tsx';
import { useClock, useEngine } from '../../react/hooks.ts';

interface ControlsProps {
    readonly isEffectsEnabled: boolean;
    readonly onEffectsEnabledChange: (isEnabled: boolean) => void;
}

export function Controls({ isEffectsEnabled, onEffectsEnabledChange }: ControlsProps) {
    const clock = useClock();
    const engine = useEngine();
    const paused = useSyncExternalStore(clock.subscribe, () => clock.isPaused);

    function handleTogglePause(): void {
        clock.togglePause();
    }

    function handleResetTime(): void {
        clock.reset();
        // A paused scheduler renders only on invalidation, so make the reset visible immediately.
        engine?.invalidate();
    }

    return (
        <>
            <Checkbox
                label="Effects"
                checked={isEffectsEnabled}
                onCheckedChange={onEffectsEnabledChange}
            />
            <button type="button" onClick={handleTogglePause}>
                {paused ? 'Resume' : 'Pause'}
            </button>
            <button type="button" onClick={handleResetTime}>
                Reset time
            </button>
            <Fps style={{ alignSelf: 'center', opacity: 0.85 }} />
        </>
    );
}
