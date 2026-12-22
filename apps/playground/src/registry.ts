import type { ColorNames } from '@repo/ui/tokens/tint.stylex';
import type { ComponentType } from 'react';

/** Minimal metadata needed by the Workbench to render a Page's chrome. */
export interface PageMeta {
    readonly id: string;
    readonly label: string;
    readonly stageLabel: string;
    readonly tint: ColorNames;
    readonly mark: string;
}

export interface ExperimentModule {
    Experiment: ComponentType;
}

interface ExperimentEntryDefinition<TId extends string = string> extends PageMeta {
    readonly id: TId;
    readonly summary: string;
    readonly load: () => Promise<ExperimentModule>;
}

const DEFAULT_EXPERIMENT_ENTRY = {
    id: 'art-canvas',
    label: 'Art Canvas',
    stageLabel: 'art-canvas',
    tint: 'aurora',
    summary:
        'Un workbench dans le workbench : le plus versatile du registre. Le plus experimental aussi',
    mark: 'art-canvas',
    load: () => import('@repo/art-canvas/Experiment'),
} as const satisfies ExperimentEntryDefinition;

export const EXPERIMENT_ENTRIES = [
    DEFAULT_EXPERIMENT_ENTRY,
    {
        id: 'automa',
        label: 'Automa',
        stageLabel: 'automa',
        tint: 'solder',
        summary:
            "Un automate cellulaire discret bricolé, pour faire tourner 'The Game of Life' de John Conway.",
        mark: 'automa',
        load: () => import('@repo/automa/Experiment'),
    },
    {
        id: 'fracture',
        label: 'Fracture',
        stageLabel: 'fracture',
        tint: 'purple',
        summary:
            "Un atelier de fractales et une collection de trucs pour repousser le zoom jusqu'à la limite.",
        mark: 'fracture',
        load: () => import('@repo/fracture/Experiment'),
    },
    {
        id: 'mol-demo',
        label: 'Mol Demo',
        stageLabel: 'mol-demo',
        tint: 'aqua',
        summary:
            'Une molécule en 3D et son motif de diffraction. Vol sans honte du mol-demo.js de davidromano.dev.',
        mark: 'mol-demo',
        load: () => import('@repo/mol-demo/Experiment'),
    },
    {
        id: 'mosaic-maker',
        label: 'Mosaic Maker',
        stageLabel: 'Mosaic',
        tint: 'solder',
        summary: 'Un générateur de mosaïques plus ou moins aléatoire.',
        mark: 'mosaic-maker',
        load: () => import('@repo/mosaic-maker/Experiment'),
    },
    {
        id: 'notebook',
        label: 'Notebook',
        stageLabel: 'notebook',
        tint: 'aqua',
        summary: 'Des notes en vrac et ce qui ne va pas ailleurs.',
        mark: 'notebook',
        load: () => import('@repo/notebook/Experiment'),
    },
    {
        id: 'oeis-signal',
        label: 'OEIS Signal',
        stageLabel: 'oeis-signal',
        tint: 'aqua',
        summary:
            "Les suites de l'OEIS transformées en signaux, tracées terme à terme sur un canvas 2D.",
        mark: 'oeis-signal',
        load: () => import('@repo/oeis-signal/Experiment'),
    },
    {
        id: 'palette',
        label: 'Palette Generator',
        stageLabel: 'Palette generator',
        tint: 'aurora',
        summary:
            'Un générateur de palettes, avec un sélecteur qui travaille dans plusieurs espaces de couleur.',
        mark: 'palette',
        load: () => import('@repo/palette/Experiment'),
    },
    {
        id: 'partickle',
        label: 'partickle',
        stageLabel: 'Particule system',
        tint: 'amber',
        summary: 'Un truc pour apprendre les systemes de particules.',
        mark: 'partickle',
        load: () => import('@repo/partickle/Experiment'),
    },
    {
        id: 'pixel',
        label: 'Pixel Docs',
        stageLabel: 'Pixel docs',
        tint: 'purple',
        summary: "La doc interactive d'un moteur de filtres d'image.",
        mark: 'pixel',
        load: () => import('@repo/pixel/Experiment'),
    },
    {
        id: 'pixel-manipulator',
        label: 'Pixel Manipulator',
        stageLabel: 'Pixel manipulator',
        tint: 'amber',
        summary: "Un manipulateur d'images par étapes, avec des presets et un comparateur.",
        mark: 'pixel-manipulator',
        load: () => import('@repo/pixel-manipulator/Experiment'),
    },
    {
        id: 'radu-machine-learning',
        label: 'Radu Machine Learning',
        stageLabel: 'Radu machine learning',
        tint: 'amber',
        summary: "Début d'implémentation du cours de machine learning de Radu.",
        mark: 'radu-machine-learning',
        load: () => import('@repo/radu-machine-learning/Experiment'),
    },
    {
        id: 'randomart',
        label: 'Randomart',
        stageLabel: 'randomart',
        tint: 'orange',
        summary:
            "Du Random Art d'après Tsoding et le papier de Perrig & Song : une graine donne une formule aléatoire, la formule donne une image.",
        mark: 'randomart',
        load: () => import('@repo/randomart-ui/Experiment'),
    },
    {
        id: 'three-stage',
        label: 'three-stage',
        stageLabel: 'three-stage',
        tint: 'aurora',
        summary: 'Atelier Threejs et r3f.',
        mark: 'three-stage',
        load: () => import('@repo/three-stage/Experiment'),
    },
    {
        id: 'ui-lib',
        label: 'ui-lib',
        stageLabel: 'ui-lib',
        tint: 'orange',
        summary: 'Atelier de dev de la lib.',
        mark: 'ui-lib',
        load: () => import('@repo/ui/scenarios/Scenario'),
    },
] as const satisfies readonly ExperimentEntryDefinition[];

type ExperimentEntryId = (typeof EXPERIMENT_ENTRIES)[number]['id'];

export type ExperimentEntry = ExperimentEntryDefinition<ExperimentEntryId>;

export const experimentCount = EXPERIMENT_ENTRIES.length;

export function experimentPath(entry: ExperimentEntry): string {
    return `/${entry.id}`;
}

const experimentEntryById = new Map<string, ExperimentEntry>(
    EXPERIMENT_ENTRIES.map((entry): [ExperimentEntryId, ExperimentEntry] => [entry.id, entry]),
);

function isExperimentEntryId(id: string | undefined): id is ExperimentEntryId {
    return experimentEntryById.has(id ?? '');
}

export function getExperiment(id: string | undefined): ExperimentEntry | undefined {
    return isExperimentEntryId(id) ? experimentEntryById.get(id) : DEFAULT_EXPERIMENT_ENTRY;
}

export const experimentOptions = EXPERIMENT_ENTRIES.map(({ id, label }) => ({
    value: id,
    label,
}));

// Cache loaded modules to avoid repeating dynamic imports.
function cached<Key, Value>(
    cache: Map<Key, Promise<Value>>,
    key: Key,
    load: () => Promise<Value>,
): Promise<Value> {
    const hit = cache.get(key);

    if (hit) {
        return hit;
    }

    const promise = load();

    cache.set(key, promise);

    // Drop failures so ErrorBoundary Retry refetches instead of rethrowing.
    void promise.catch(() => {
        cache.delete(key);
    });

    return promise;
}

const experimentCache = new Map<ExperimentEntryId, Promise<ExperimentModule>>();

export function loadExperiment(entry: ExperimentEntry): Promise<ExperimentModule> {
    return cached(experimentCache, entry.id, entry.load);
}
