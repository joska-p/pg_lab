import type { CaptainLog } from '../types';

export const log2026331: CaptainLog = {
    id: 'stardate-2026-331',
    stardate: '2026.331',
    date: '2026-11-27',
    details: [
        {
            label: 'Localisation',
            value: <>apps/playground, packages/surface, packages/experiments</>,
        },
        { label: 'Sujet', value: <>Coque et cockpit : Page unifiée, pilotage resserré</> },
    ],
    content: (
        <>
            <p>
                Le 27 novembre, le cockpit du playground est repris pièce par pièce.{' '}
                <code>StaticPage</code> et <code>ExperimentPage</code> fusionnent en un seul{' '}
                <code>Page</code>, tandis que <code>PageMeta</code> et <code>ExperimentEntry</code>
                se voient clarifiés.
            </p>

            <p>
                <code>Experiment</code> fait son entrée comme composant propre, et les primitives du
                shell sont renommées en conséquence. Le <code>ControlPanel</code>
                passe sous la responsabilité de <code>Controls</code> ; la sélection d'expérience
                est liée à la durée de vie d'<code>Experiment</code>, et la lecture de{' '}
                <code>surface</code> est scopée par expérience. Le <code>appStore</code> est
                supprimé : désormais on ne stocke plus que l'identifiant de l'expérience.
            </p>

            <p>
                Le panneau d'en-tête perd son basculement et son état réduit contrôlé ;
                <code>NotFound.tsx</code> et l'en-tête du studio sont retouchés, le layout
                légèrement ajusté. Une manœuvre de révision est d'abord défausse, puis réappliquée à
                neuf. Le vaisseau répond plus juste quand on le sollicite.
            </p>

            <p>
                <em>Journal clos.</em>
            </p>
        </>
    ),
};
