import { ControlPanel } from '@repo/ui/components/ControlPanel';

import { SelectNote } from '../../components/SelectNote';

export function Commands() {
    return (
        <ControlPanel>
            <SelectNote />
        </ControlPanel>
    );
}
