import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';

import { Fps } from '../../react/Fps.tsx';
import { useView } from '../../react/hooks.ts';

export function Controls() {
    const view = useView();

    function handleResetView(): void {
        view.reset();
    }

    return (
        <ControlPanel>
            <Button color="orange" onClick={handleResetView}>
                Réinitialiser la vue
            </Button>
            <span>Molette : zoom · Bouton du milieu : déplacer</span>
            <Fps />
        </ControlPanel>
    );
}
