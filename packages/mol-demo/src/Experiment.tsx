import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import type { StageProps } from '@repo/ui/components/ExperimentLayout';

import { Controls } from './components/Controls';
import { Scene } from './components/Scene';
import { applyDroppedText } from './stores/moleculeStore';

const stageProps = {
    title: 'Drop a .mol/.sdf file here to load it',
    onDragOver: (e) => {
        e.preventDefault();
    },
    onDrop: (e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];

        if (!file) {
            return;
        }

        void (async () => {
            let text: string;

            try {
                text = await file.text();
            } catch {
                console.error('mol-demo: failed to read .mol file: unreadable file');

                return;
            }

            try {
                applyDroppedText(text, file.name);
            } catch (error) {
                console.error('mol-demo: failed to parse .mol file:', error);
            }
        })();
    },
} satisfies StageProps;

export function Experiment() {
    return (
        <ExperimentLayout stageLabel="mol-demo" stageProps={stageProps} panel={<Controls />}>
            <Scene />
        </ExperimentLayout>
    );
}
