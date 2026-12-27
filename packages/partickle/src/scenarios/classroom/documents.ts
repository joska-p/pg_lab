import type { ComponentType } from 'react';

import type { ScenarioEntryId } from '../registry';
import { Lesson01 } from './lessons/Lesson01';
import { Lesson02 } from './lessons/Lesson02';
import { Lesson03 } from './lessons/Lesson03';
import { Lesson04 } from './lessons/Lesson04';
import { Lesson05 } from './lessons/Lesson05';
import { Lesson06 } from './lessons/Lesson06';
import { Lesson07 } from './lessons/Lesson07';
import { Lesson08 } from './lessons/Lesson08';
import { Lesson09 } from './lessons/Lesson09';
import { Lesson10 } from './lessons/Lesson10';
import { Lesson11 } from './lessons/Lesson11';
import { ColorAndBlending } from './references/ColorAndBlending';
import { EmitterAndPopulation } from './references/EmitterAndPopulation';
import { EmittersAndPresets } from './references/EmittersAndPresets';
import { ForceFields } from './references/ForceFields';
import { ForcesAndDrag } from './references/ForcesAndDrag';
import { GpuSimulation } from './references/GpuSimulation';
import { ParticleAnatomy } from './references/ParticleAnatomy';
import { ReactFacade } from './references/ReactFacade';
import { SpritesAndOffscreen } from './references/SpritesAndOffscreen';
import { TrailsAndDebug } from './references/TrailsAndDebug';
import { WebGlRenderer } from './references/WebGlRenderer';
import type { ClassroomDocument, ClassroomDocumentId, ClassroomDocumentGroup } from './types';

interface ClassroomDocumentDefinition {
    readonly id: ClassroomDocumentId;
    readonly title: string;
    readonly group: ClassroomDocumentGroup;
    readonly Component: ComponentType;
    readonly exerciseScenarioId?: ScenarioEntryId;
}

export const CLASSROOM_DOCUMENTS = [
    {
        id: 'lesson01',
        title: 'Leçon 01 — Une particule, trois équations',
        group: 'lessons',
        Component: Lesson01,
        exerciseScenarioId: 'exercise01',
    },
    {
        id: 'lesson02',
        title: 'Leçon 02 — Une particule devient une foule',
        group: 'lessons',
        Component: Lesson02,
        exerciseScenarioId: 'exercise02',
    },
    {
        id: 'lesson03',
        title: 'Leçon 03 — La traînée freine la vitesse',
        group: 'lessons',
        Component: Lesson03,
        exerciseScenarioId: 'exercise03',
    },
    {
        id: 'lesson04',
        title: 'Leçon 04 — Couleur de vie & mélange additif',
        group: 'lessons',
        Component: Lesson04,
        exerciseScenarioId: 'exercise04',
    },
    {
        id: 'lesson05',
        title: 'Leçon 05 — Sprites doux & palette hors écran',
        group: 'lessons',
        Component: Lesson05,
        exerciseScenarioId: 'exercise05',
    },
    {
        id: 'lesson06',
        title: "Leçon 06 — Cône d'émission, vent & trois effets",
        group: 'lessons',
        Component: Lesson06,
        exerciseScenarioId: 'exercise06',
    },
    {
        id: 'lesson07',
        title: 'Leçon 07 — Extraire une façade React',
        group: 'lessons',
        Component: Lesson07,
        exerciseScenarioId: 'exercise07',
    },
    {
        id: 'lesson08',
        title: 'Leçon 08 — Un renderer WebGL derrière le même contrat',
        group: 'lessons',
        Component: Lesson08,
        exerciseScenarioId: 'exercise08',
    },
    {
        id: 'lesson09',
        title: 'Leçon 09 — Le GPU simule : transform feedback et ping-pong',
        group: 'lessons',
        Component: Lesson09,
        exerciseScenarioId: 'exercise09',
    },
    {
        id: 'lesson10',
        title: 'Leçon 10 — Des champs de forces interactifs',
        group: 'lessons',
        Component: Lesson10,
        exerciseScenarioId: 'exercise10',
    },
    {
        id: 'lesson11',
        title: 'Leçon 11 — Traînées lumineuses & HUD de debug',
        group: 'lessons',
        Component: Lesson11,
        exerciseScenarioId: 'exercise11',
    },
    {
        id: 'reference/particle-anatomy',
        title: "Anatomie d'une particule",
        group: 'reference',
        Component: ParticleAnatomy,
    },
    {
        id: 'reference/emitter-and-population',
        title: 'Émetteur & population',
        group: 'reference',
        Component: EmitterAndPopulation,
    },
    {
        id: 'reference/forces-and-drag',
        title: 'Forces & traînée',
        group: 'reference',
        Component: ForcesAndDrag,
    },
    {
        id: 'reference/color-and-blending',
        title: 'Couleur & mélange',
        group: 'reference',
        Component: ColorAndBlending,
    },
    {
        id: 'reference/sprites-and-offscreen',
        title: 'Sprites hors écran & enveloppes',
        group: 'reference',
        Component: SpritesAndOffscreen,
    },
    {
        id: 'reference/emitters-and-presets',
        title: "Cône polaire & préréglages d'effets",
        group: 'reference',
        Component: EmittersAndPresets,
    },
    {
        id: 'reference/react-facade',
        title: 'Façade React & cycle de vie',
        group: 'reference',
        Component: ReactFacade,
    },
    {
        id: 'reference/webgl-renderer',
        title: 'Renderer WebGL2 & instancing',
        group: 'reference',
        Component: WebGlRenderer,
    },
    {
        id: 'reference/gpu-simulation',
        title: 'Simulation GPU & transform feedback',
        group: 'reference',
        Component: GpuSimulation,
    },
    {
        id: 'reference/force-fields',
        title: 'Champs de forces & interaction',
        group: 'reference',
        Component: ForceFields,
    },
    {
        id: 'reference/trails-and-debug',
        title: 'Traînées & HUD de debug',
        group: 'reference',
        Component: TrailsAndDebug,
    },
] as const satisfies readonly ClassroomDocumentDefinition[];

const documentById = new Map<string, ClassroomDocument>(
    CLASSROOM_DOCUMENTS.map((document) => [document.id, document]),
);

export function findClassroomDocument(id: string): ClassroomDocument | undefined {
    return documentById.get(id);
}

export function getClassroomDocumentsInGroup(
    group: ClassroomDocumentGroup,
): readonly ClassroomDocument[] {
    return CLASSROOM_DOCUMENTS.filter((document) => document.group === group);
}
