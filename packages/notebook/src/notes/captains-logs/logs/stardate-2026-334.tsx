import type { CaptainLog } from '../types';

export const log2026334: CaptainLog = {
    id: 'stardate-2026-334',
    stardate: '2026.334',
    date: '2026-11-30',
    details: [
        {
            label: 'Localisation',
            value: <>packages/*, .agents/skills</>,
        },
        { label: 'Sujet', value: <>Nettoyage de surface, et une excursion annulée</> },
    ],
    content: (
        <>
            <p>
                Le 30 novembre, une compétence de nettoyage de commentaires entre en service, puis
                passe sur <code>randomart-ui</code>, <code>randomart-core</code>,{' '}
                <code>automa</code>, <code>art-canvas</code> et <code>surface</code> pour balayer
                les commentaires en surface. <code>usePlayback</code> cède sa place à{' '}
                <code>useClock</code> : le bord remplace une lecture par une horloge.
            </p>

            <p>
                Même jour, une excursion est préparée puis rangée : <code>setup asterix ui</code>
                installe une interface, et <code>remove asterix</code> l'en retire aussitôt — un
                essai sans lendemain. Le dépôt est aussi ramené à l'état du commit{' '}
                <code>5bcfe0f</code>, effaçant une étape de la séquence GpuView comme si elle
                n'avait pas eu lieu.
            </p>

            <p>
                <em>Journal clos.</em>
            </p>
        </>
    ),
};
