import type { CaptainLog } from '../types';

export const log2026342: CaptainLog = {
    id: 'stardate-2026-342',
    stardate: '2026.342',
    date: '2026-12-08',
    details: [
        {
            label: 'Localisation',
            value: <>.agents, .agents/prompts, .agents/skills</>,
        },
        { label: 'Sujet', value: <>Refactor du bord — puis les prompts restaurés</> },
    ],
    content: (
        <>
            <p>
                Ce jour, le bord connaît son plus grand remaniement depuis longtemps : un « gros
                refactor de tout » secoue <code>.agents</code>. Les prompts du bord (
                <code>adversarial-review</code>, <code>captains-log</code>,
                <code>clean-comments</code>, <code>grill-me</code> et le savoir accumulé dans{' '}
                <code>kb</code>) sont retirés ; les compétences sont réorganisées —{' '}
                <code>ask-matt</code>, <code>chief-of-staff</code>, <code>code-review</code>,
                <code>diagnosing-bugs</code>, <code>domain-modeling</code>,<code>implement</code>,{' '}
                <code>implement-spec</code>, <code>loop-me</code>,<code>modern-web-guidance</code>{' '}
                entre autres — avec des guides d'accessibilité, d'IA intégrée et de CSS qui font
                leur entrée.
            </p>

            <p>
                Quelques heures plus tard, les prompts personnalisés sont restaurés : le carnet de
                bord lui-même a failli disparaître, avant de retrouver sa place.
            </p>

            <p>
                <em>Journal clos.</em>
            </p>
        </>
    ),
};
