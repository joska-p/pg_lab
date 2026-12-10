import type { CaptainLog } from '../types';

export const log2026333: CaptainLog = {
    id: 'stardate-2026-333',
    stardate: '2026.333',
    date: '2026-11-29',
    details: [
        {
            label: 'Localisation',
            value: (
                <>packages/surface, packages/fracture, packages/art-canvas, packages/randomart-ui</>
            ),
        },
        { label: 'Sujet', value: <>Séquence GpuView, sessions S1 à S5</> },
    ],
    content: (
        <>
            <p>
                Le 29 novembre, la chaîne de rendu passe sur le billard en cinq sessions.
                <code>surface</code> ouvre le bal : une façade <code>GpuView</code> s'installe aux
                côtés de <code>GpuCanvas</code>, avec un cadre de frame (forcer, redessiner,
                comparer la clé) qui délègue les décisions de dessin, couvert par des tests de
                boucle et d'ordre de passages.
            </p>

            <p>
                <code>art-canvas</code> migre sa scène <code>Manual</code> vers <code>GpuView</code>
                ; <code>fracture</code> déplace sa politique de rendu dans la coque{' '}
                <code>GpuView</code> ; <code>surface</code> reprend ses entrées de dessin en direct,
                image après image ; et <code>randomart-ui</code> extrait son pipeline de
                post-traitement avec une couture horloge côté consommateur.
            </p>

            <p>
                <em>Journal clos.</em>
            </p>
        </>
    ),
};
