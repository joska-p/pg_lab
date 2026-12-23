import { Button } from '@repo/ui/components/Button';
import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';
import { useEffect, useRef, useState } from 'react';

import type { ScenarioProps } from '../types';
import { ClassroomIndex } from './ClassroomIndex';
import { findClassroomDocument } from './documents';
import { ClassroomNavigationProvider } from './navigation';
import type { ClassroomNavigation } from './navigation';
import type { ClassroomDocumentId } from './types';

import './classroom.css';

interface NavigationTarget {
    readonly id: ClassroomDocumentId | null;
    readonly hash: string | null;
}

export function Scenario({ selector }: ScenarioProps) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const [target, setTarget] = useState<NavigationTarget>({ id: null, hash: null });

    useEffect(() => {
        if (target.hash !== null) {
            const element = window.document.getElementById(target.hash);

            if (element !== null) {
                element.scrollIntoView();

                return;
            }
        }

        rootRef.current?.closest('section')?.scrollTo({ top: 0 });
    }, [target]);

    const navigation: ClassroomNavigation = {
        openDocument: (id, hash) => {
            setTarget({ id, hash: hash ?? null });
        },
    };

    const activeDocument = target.id === null ? undefined : findClassroomDocument(target.id);

    const goToIndex = () => {
        setTarget({ id: null, hash: null });
    };

    return (
        <ExperimentLayout
            stageLabel="Cours & références"
            panel={<ControlPanel>{selector}</ControlPanel>}
        >
            <ClassroomNavigationProvider value={navigation}>
                <div className="classroom-root" ref={rootRef}>
                    <div className="page">
                        {activeDocument === undefined ? (
                            <ClassroomIndex />
                        ) : (
                            <>
                                <nav className="classroom-toolbar">
                                    <Button
                                        color="amber"
                                        background="soft"
                                        border="subtle"
                                        radius="md"
                                        elevation="flat"
                                        onClick={goToIndex}
                                    >
                                        ← Index
                                    </Button>
                                </nav>
                                <activeDocument.Component />
                            </>
                        )}
                    </div>
                </div>
            </ClassroomNavigationProvider>
        </ExperimentLayout>
    );
}
