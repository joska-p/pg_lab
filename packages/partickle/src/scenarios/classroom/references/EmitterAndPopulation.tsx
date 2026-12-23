import { ClassroomLink } from '../components/ClassroomLink';

export function EmitterAndPopulation() {
    return (
        <>
            <header className="ref-header">
                <p className="eyebrow">Référence · Systèmes de particules</p>
                <h1>Émetteur &amp; population</h1>
                <p className="lede">
                    La feuille de triche pour passer d'une particule à un flux : débit,
                    accumulateur, population, retrait. À garder ouverte avec{' '}
                    <ClassroomLink to="reference/particle-anatomy">
                        Anatomie d'une particule
                    </ClassroomLink>
                    .
                </p>
                <ul className="meta">
                    <li>À imprimer</li>
                    <li>Débit en particules / seconde</li>
                    <li>Canvas 2D puis shaders</li>
                </ul>
            </header>
            <main>
                <section aria-labelledby="pipeline">
                    <h2 id="pipeline">Le pipeline d'une population</h2>
                    <ol className="pipeline">
                        <li>
                            <strong>Émettre</strong>{' '}
                            <span>
                                Ajouter au tableau le nombre entier de particules dû par{' '}
                                <code>rate * dt</code>, conserver le reste fractionnaire.
                            </span>
                        </li>
                        <li>
                            <strong>Intégrer &amp; retirer</strong>{' '}
                            <span>
                                Avancer chaque particule d'un pas <code>dt</code> et ne garder que
                                celles encore vivantes.
                            </span>
                        </li>
                        <li>
                            <strong>Rendre</strong>{' '}
                            <span>
                                Effacer une fois, puis dessiner chaque particule en dérivant alpha
                                et taille de <code>lifeFraction</code>.
                            </span>
                        </li>
                    </ol>
                    <p>
                        Le retrait se fait dans le même passage que l'intégration : on ne garde pas
                        les mortes « pour plus tard ». Sans retrait, le tableau grandit sans fin.
                    </p>
                </section>
                <section aria-labelledby="etat">
                    <h2 id="etat">L'état de la population</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Champ</th>
                                    <th>Unité</th>
                                    <th>Rôle</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>particles</code>
                                    </td>
                                    <td>
                                        <code>Particle[]</code>
                                    </td>
                                    <td>Les particules vivantes à cet instant.</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>emitAccumulator</code>
                                    </td>
                                    <td>particules (fraction)</td>
                                    <td>
                                        Le reste de débit en attente d'être converti en naissances.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>rate</code> / <code>EMIT_RATE</code>
                                    </td>
                                    <td>particules / seconde</td>
                                    <td>Débit de l'émetteur, indépendant du nombre d'images.</td>
                                </tr>
                                <tr>
                                    <td>origine / jitter</td>
                                    <td>pixels CSS, px/s</td>
                                    <td>
                                        Paramètres de <code>spawn</code> (dans la coquille, avec{' '}
                                        <code>Math.random</code>).
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
                <section aria-labelledby="accumulateur">
                    <h2 id="accumulateur">L'accumulateur d'émission</h2>
                    <div className="formula" aria-label="Formules de l'accumulateur d'émission">
                        <div>
                            accumulateur ← accumulateur + rate · dt{' '}
                            <span className="comment">&#47;&#47; ajouter le dû de l'image</span>
                        </div>
                        <div>
                            tant que accumulateur ≥ 1 :{' '}
                            <span className="comment">
                                &#47;&#47; pas « si » : dt borné peut en valoir plusieurs
                            </span>
                        </div>
                        <div>émettre une particule</div>
                        <div>accumulateur ← accumulateur − 1</div>
                    </div>
                    <p>
                        Un débit de 120 particules/s donne <code>2</code> naissances par image à 60
                        Hz, <code>≈ 0,83</code> à 144 Hz. Le reste fractionnaire est reporté à
                        l'image suivante, donc le débit réel reste constant.
                    </p>
                    <div className="callout">
                        <p className="callout-title">Même idée ailleurs</p>
                        <p>
                            C'est le principe de l'accumulateur de temps d'un pas fixe, décrit par
                            Glenn Fiedler dans{' '}
                            <a
                                href="https://gafferongames.com/post/fix_your_timestep/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>Fix Your Timestep!</cite>
                            </a>
                            .
                        </p>
                    </div>
                </section>
                <section aria-labelledby="code">
                    <h2 id="code">Le code de référence</h2>
                    <figure className="code-figure">
                        <figcaption>
                            Noyau pur — <code>particle.ts</code>
                        </figcaption>
                        <pre aria-label="Fonction stepParticles du noyau">
                            <code>{`export function stepParticles(
    particles: readonly Particle[],
    dt: number,
): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt);

        if (!isDead(next)) {
            alive.push(next);
        }
    }

    return alive;
}`}</code>
                        </pre>
                    </figure>
                    <figure className="code-figure">
                        <figcaption>
                            Coquille — <code>Scene.tsx</code>, la boucle utile
                        </figcaption>
                        <pre aria-label="Boucle de la coquille">
                            <code>{`const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

lastTime = now;

emitAccumulator += EMIT_RATE * dt;

while (emitAccumulator >= 1) {
    particles.push(spawn(width, height));
    emitAccumulator -= 1;
}

particles = stepParticles(particles, dt);
draw(particles);`}</code>
                        </pre>
                    </figure>
                </section>
                <section aria-labelledby="noyau-coquille">
                    <h2 id="noyau-coquille">Noyau pur, coquille impérative</h2>
                    <div className="ref-grid">
                        <div className="ref-card">
                            <h3>
                                Noyau — <code>particle.ts</code>
                            </h3>
                            <ul>
                                <li>
                                    <code>createParticle(...)</code> : état initial.
                                </li>
                                <li>
                                    <code>stepParticle(p, dt)</code> : avance un état.
                                </li>
                                <li>
                                    <code>isDead(p)</code> : fin de vie.
                                </li>
                                <li>
                                    <code>lifeFraction(p)</code> : fraction de vie.
                                </li>
                                <li>
                                    <code>stepParticles(particles, dt)</code> : avance la population
                                    et retire les mortes.
                                </li>
                            </ul>
                            <p>
                                Déterministe, sans canvas, sans horloge, sans{' '}
                                <code>Math.random</code>.
                            </p>
                        </div>
                        <div className="ref-card">
                            <h3>
                                Coquille — <code>Scene.tsx</code>
                            </h3>
                            <ul>
                                <li>Possède le canvas, le contexte 2D et le DPR.</li>
                                <li>
                                    Possède l'horloge, <code>requestAnimationFrame</code> et{' '}
                                    <code>dt</code> borné.
                                </li>
                                <li>
                                    Possède <code>spawn</code>, <code>Math.random</code> et les
                                    paramètres de l'émetteur.
                                </li>
                                <li>Possède l'accumulateur d'émission.</li>
                                <li>Dessine à partir de l'état, sans le modifier.</li>
                            </ul>
                            <p>
                                Voir la{' '}
                                <span>
                                    convention PG_LAB (
                                    <code>docs/conventions/01-principles.md</code>)
                                </span>
                                .
                            </p>
                        </div>
                    </div>
                </section>
                <section aria-labelledby="pieges">
                    <h2 id="pieges">Pièges fréquents</h2>
                    <ul>
                        <li>
                            Créer <code>rate * dt</code> particules directement → nombre non entier,
                            comportement dépendant du framerate.
                        </li>
                        <li>
                            Écrire <code>if</code> au lieu de <code>while</code> sur l'accumulateur
                            → les rafales (grand <code>dt</code>) perdent des naissances.
                        </li>
                        <li>Oublier de décrémenter l'accumulateur → le débit explose.</li>
                        <li>
                            Oublier de retirer les mortes → la population et le coût de rendu
                            grandissent sans fin.
                        </li>
                        <li>
                            Retirer pendant un parcours avant avec <code>splice</code> → des
                            éléments sont sautés. Préférer un nouveau tableau filtré (ou parcourir à
                            l'envers).
                        </li>
                        <li>
                            Mettre <code>Math.random</code> dans le noyau → rend la simulation non
                            testable et non reproductible.
                        </li>
                        <li>
                            Redessiner sans effacer → traînée involontaire (l'effet trail se fait
                            exprès, à part).
                        </li>
                    </ul>
                </section>
                <section aria-labelledby="glossaire">
                    <h2 id="glossaire">Vocabulaire</h2>
                    <p>
                        Le glossaire complet (émetteur, retrait, noyau pur, coquille, fraction de
                        vie…) vit dans{' '}
                        <ClassroomLink to="reference/particle-anatomy" hash="glossaire">
                            Anatomie d'une particule — Glossaire
                        </ClassroomLink>
                        . Nouveaux termes :
                    </p>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Français</th>
                                    <th>Anglais</th>
                                    <th>Code</th>
                                    <th>Définition</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td className="term">Débit d'émission</td>
                                    <td>emission rate</td>
                                    <td>
                                        <code>EMIT_RATE</code>, <code>rate</code>
                                    </td>
                                    <td>Nombre de particules qu'un émetteur crée par seconde.</td>
                                </tr>
                                <tr>
                                    <td className="term">Accumulateur d'émission</td>
                                    <td>emission accumulator</td>
                                    <td>
                                        <code>emitAccumulator</code>
                                    </td>
                                    <td>
                                        Reste de débit conservé d'une image à l'autre ; une
                                        naissance par unité entière.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Population</td>
                                    <td>particle population</td>
                                    <td>
                                        <code>particles</code>
                                    </td>
                                    <td>Ensemble des particules vivantes simulées à un instant.</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
                <section aria-labelledby="sources">
                    <h2 id="sources">Sources</h2>
                    <ul className="sources">
                        <li>
                            Daniel Shiffman,{' '}
                            <a
                                href="https://natureofcode.com/particles/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>The Nature of Code</cite>, chapitre 4 — Particle Systems
                            </a>{' '}
                            : tableau de particules, émetteur, retrait des mortes.
                        </li>
                        <li>
                            Glenn Fiedler,{' '}
                            <a
                                href="https://gafferongames.com/post/fix_your_timestep/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>Fix Your Timestep!</cite>
                            </a>{' '}
                            : le motif de l'accumulateur pour convertir un temps continu en étapes
                            entières.
                        </li>
                        <li>
                            Joey de Vries,{' '}
                            <a
                                href="https://learnopengl.com/In-Practice/2D-Game/Particles"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                LearnOpenGL — Particles
                            </a>{' '}
                            : émetteur, durée de vie et recyclage de particules (version GPU plus
                            tard).
                        </li>
                        <li>
                            William T. Reeves,{' '}
                            <a
                                href="https://doi.org/10.1145/800059.801167"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                « Particle Systems—A Technique for Modeling a Class of Fuzzy Objects
                                »
                            </a>{' '}
                            (SIGGRAPH 1983).
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une formule, un terme ou un piège qui reste flou ? Pose-moi la question : je
                        suis ton professeur, on peut dérouler n'importe quel point ensemble.
                    </p>
                </div>
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson02">
                                ← Leçon 02 : Une particule devient une foule
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/particle-anatomy">
                                Anatomie d'une particule
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="notes/resources">Ressources</ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
