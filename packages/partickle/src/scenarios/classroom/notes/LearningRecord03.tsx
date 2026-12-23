import { ClassroomLink } from '../components/ClassroomLink';

export function LearningRecord03() {
    return (
        <>
            <header>
                <p className="eyebrow">Journal 03 · packages/partickle</p>
                <h1>Leçon 02 terminée, scénarios et noyau validés</h1>
                <p className="lede">
                    La population, l'émetteur et le découpage en scénarios qui structurent la suite
                    du parcours.
                </p>
            </header>

            <main>
                <section aria-labelledby="record">
                    <h2 id="record">Leçon 02 terminée, setup scénarios + noyau validé</h2>
                    <p>
                        L'utilisateur a terminé la leçon 02 : la population de particules,
                        l'accumulateur d'émission et le retrait des mortes sont en place dans{' '}
                        <code>src/scenarios/exercise02/Scene.tsx</code> et{' '}
                        <code>src/core/particle.ts</code>. Il a réorganisé l'expérience en scénarios
                        sélectionnables (<code>src/scenarios/exerciseNN/</code>, registre{' '}
                        <code>registry.ts</code>) et en noyau partagé (<code>src/core/</code>), et a
                        indiqué que ce setup lui convient pour apprendre et développer la future
                        bibliothèque.
                    </p>
                    <p>
                        Preuve : commit « mise en place des lessons comme des scenarios de partickle
                        », dossiers <code>src/scenarios/exercise02</code>,{' '}
                        <code>src/core/particle.ts</code> et <code>registry.ts</code> présents.
                    </p>
                    <p>
                        Observation : <code>stepParticles</code> teste <code>isDead(particle)</code>{' '}
                        au lieu de <code>isDead(next)</code> — une particule vit un pas de trop.
                        Corrigé dans la consigne de la{' '}
                        <ClassroomLink to="lesson03">leçon 03</ClassroomLink>.
                    </p>
                    <p>
                        Implication : le setup est documenté dans{' '}
                        <code>packages/partickle/AGENTS.md</code> pour les prochains agents (une
                        leçon = un scénario d'exercice archivé, noyau pur partagé, pratique laissée
                        à l'utilisateur). Les leçons vivent désormais dans le scénario{' '}
                        <code>classroom</code> avec des instantanés figés du modèle. Prochaine zone
                        proximale : forces explicites et traînée (leçon 03 livrée).
                    </p>
                </section>
            </main>
        </>
    );
}
