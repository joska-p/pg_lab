export function LearningRecord02() {
    return (
        <>
            <header>
                <p className="eyebrow">Journal 02 · packages/partickle</p>
                <h1>Leçon 01 terminée</h1>
                <p className="lede">
                    Pipeline d'une particule et intégration avec <code>dt</code>.
                </p>
            </header>

            <main>
                <section aria-labelledby="record">
                    <h2 id="record">
                        Leçon 01 terminée : pipeline d'une particule et intégration avec{' '}
                        <code>dt</code>
                    </h2>
                    <p>
                        L'utilisateur a terminé la leçon 01 : <code>src/core/particle.ts</code>{' '}
                        implémente <code>stepParticle</code> (Euler semi-implicite, <code>dt</code>{' '}
                        en secondes, fonction pure) et{' '}
                        <code>src/scenarios/exercise01/Scene.tsx</code> possède le canvas, le DPR,{' '}
                        <code>requestAnimationFrame</code>, le <code>dt</code> borné et le
                        nettoyage. Preuve : il a indiqué avoir terminé la leçon, avec le code de la
                        leçon en place dans <code>packages/partickle/src</code>. Implication : on
                        peut passer à l'échelle de la population (émetteur, accumulateur d'émission,
                        <code>stepParticles</code>, retrait) sans ré-expliquer l'état d'une
                        particule ni le découpage noyau/coquille.
                    </p>
                </section>
            </main>
        </>
    );
}
