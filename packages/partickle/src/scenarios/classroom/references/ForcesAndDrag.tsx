import { ClassroomLink } from '../components/ClassroomLink';

export function ForcesAndDrag() {
    return (
        <>
            <header className="ref-header">
                <p className="eyebrow">Référence · Systèmes de particules</p>
                <h1>Forces &amp; traînée</h1>
                <p className="lede">
                    La feuille de triche pour régler les forces d'un système de particules :
                    gravité, traînée, amortissement exponentiel et vitesse limite. À garder ouverte
                    avec{' '}
                    <ClassroomLink to="reference/particle-anatomy">
                        Anatomie d'une particule
                    </ClassroomLink>{' '}
                    et{' '}
                    <ClassroomLink to="reference/emitter-and-population">
                        Émetteur &amp; population
                    </ClassroomLink>
                    .
                </p>
                <ul className="meta">
                    <li>À imprimer</li>
                    <li>Intégration</li>
                    <li>Canvas 2D puis shaders</li>
                </ul>
            </header>
            <main>
                <section aria-labelledby="champ">
                    <h2 id="champ">Le champ de forces</h2>
                    <p>
                        Dans le noyau, les forces sont des accélérations : la masse vaut 1 dans
                        notre monde de pixels. Elles sont passées explicitement à{' '}
                        <code>stepParticle</code>, qui reste une fonction pure.
                    </p>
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
                                        <code>gravity</code>
                                    </td>
                                    <td>px/s²</td>
                                    <td>
                                        Accélération verticale, positive vers le bas. Négative, elle
                                        joue le rôle d'une poussée d'Archimède (braises, fumée).
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>drag</code>
                                    </td>
                                    <td>1/s</td>
                                    <td>
                                        Taux d'amortissement linéaire de la vitesse. Plus il est
                                        grand, plus la vitesse est freinée vite.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>DEFAULT_FORCES</code>
                                    </td>
                                    <td>
                                        <code>ParticleForces</code>
                                    </td>
                                    <td>
                                        <code>{`{ gravity: 450, drag: 0 }`}</code> : comportement de
                                        la leçon 02, sans traînée.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div className="formula" aria-label="Force et accélération">
                        <div>F = m · a</div>
                        <div>a = F / m</div>
                        <div>
                            a<sub>gravité</sub> = gravity
                        </div>
                        <div>
                            a<sub>traînée</sub> = -drag · v
                        </div>
                        <div>
                            a<sub>nette</sub> = gravity - drag · v
                        </div>
                    </div>
                </section>
                <section aria-labelledby="equations">
                    <h2 id="equations">Les équations du pas avec traînée</h2>
                    <div className="formula" aria-label="Équations d'un pas avec traînée">
                        <div>
                            <span className="comment">
                                &#47;&#47; 1. amortir la vitesse (traînée)
                            </span>
                        </div>
                        <div>d ← exp(-drag · dt)</div>
                        <div>vx ← vx · d</div>
                        <div>vy ← vy · d</div>
                        <div>
                            <span className="comment">
                                &#47;&#47; 2. ajouter la gravité (accélération → vitesse)
                            </span>
                        </div>
                        <div>vy ← vy + gravity · dt</div>
                        <div>
                            <span className="comment">&#47;&#47; 3. vitesse → position</span>
                        </div>
                        <div>x ← x + vx · dt</div>
                        <div>y ← y + vy · dt</div>
                        <div>
                            <span className="comment">&#47;&#47; 4. horloge de la particule</span>
                        </div>
                        <div>age ← age + dt</div>
                    </div>
                    <p>
                        On amortit, on ajoute l'accélération, puis on avance la position avec la
                        vitesse mise à jour : c'est l'ordre d'Euler semi-implicite. Inverser
                        position et vitesse donne un comportement incohérent dès qu'une force agit.
                    </p>
                </section>
                <section aria-labelledby="exponentiel">
                    <h2 id="exponentiel">Pourquoi l'exponentielle ?</h2>
                    <p>
                        Avec une traînée linéaire seule, l'équation continue est{' '}
                        <code>dv/dt = -drag · v</code>. Sa solution exacte sur un pas est{' '}
                        <code>v(t + dt) = v(t) · e-drag · dt</code>. En intégrant ainsi, la vitesse
                        est multipliée par un nombre strictement positif : elle ne peut ni changer
                        de signe ni exploser.
                    </p>
                    <div className="callout">
                        <p className="callout-title">Propriété utile</p>
                        <p>
                            Deux pas de <code>dt/2</code> donnent exactement le même facteur qu'un
                            pas de <code>dt</code> : <code>e-k·dt/2 · e-k·dt/2 = e-k·dt</code>.
                            L'amortissement ne dépend pas de la fréquence d'images.
                        </p>
                    </div>
                    <p>
                        À l'inverse, <code>v *= 1 - drag * dt</code> devient négatif dès que{' '}
                        <code>{`drag * dt > 1`}</code> : la particule repart à l'envers. Même avec
                        un <code>dt</code> borné, deux demi-pas ne retrouvent pas un pas complet.
                    </p>
                </section>
                <section aria-labelledby="limite">
                    <h2 id="limite">Vitesse limite</h2>
                    <p>
                        Quand la traînée compense exactement la gravité, l'accélération nette est
                        nulle et la vitesse se stabilise :
                    </p>
                    <div className="formula" aria-label="Formule de la vitesse limite">
                        <div>gravity - drag · v = 0</div>
                        <div>
                            v<sub>limite</sub> = gravity / drag
                        </div>
                    </div>
                    <ul>
                        <li>
                            <code>gravity = 240</code>, <code>drag = 1.2</code> →{' '}
                            <code>v_limite = 200 px/s</code> vers le bas.
                        </li>
                        <li>
                            <code>gravity = -90</code>, <code>drag = 1.6</code> →{' '}
                            <code>v_limite ≈ -56 px/s</code> : une braise monte en ralentissant
                            jusqu'à cette dérive lente.
                        </li>
                        <li>
                            <code>drag = 0</code> → pas de vitesse limite, accélération constante.
                        </li>
                    </ul>
                </section>
                <section aria-labelledby="code">
                    <h2 id="code">Le code de référence</h2>
                    <figure className="code-figure">
                        <figcaption>
                            Noyau pur — <code>core/particle.ts</code>
                        </figcaption>
                        <pre aria-label="Fonction stepParticle avec traînée">
                            <code>{`export interface ParticleForces {
    readonly gravity: number; // acceleration, px/s² (+y down)
    readonly drag: number; // damping rate, 1/s
}

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0 };

export function stepParticle(
    particle: Particle,
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle {
    const damping = Math.exp(-forces.drag * dt);
    const vx = particle.vx * damping;
    const vy = particle.vy * damping + forces.gravity * dt;

    return {
        ...particle,
        x: particle.x + vx * dt,
        y: particle.y + vy * dt,
        vx,
        vy,
        age: particle.age + dt,
    };
}

export function stepParticles(
    particles: readonly Particle[],
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle[] {
    const alive: Particle[] = [];

    for (const particle of particles) {
        const next = stepParticle(particle, dt, forces);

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
                            Coquille — <code>Scene.tsx</code>, les forces viennent du scénario
                        </figcaption>
                        <pre aria-label="Configuration des forces dans la scène">
                            <code>{`const EMBER_FORCES: ParticleForces = { gravity: -90, drag: 1.6 };

// dans la boucle, après l'émission
particles = stepParticles(particles, dt, EMBER_FORCES);`}</code>
                        </pre>
                    </figure>
                </section>
                <section aria-labelledby="pieges">
                    <h2 id="pieges">Pièges fréquents</h2>
                    <ul>
                        <li>
                            Amortir avec <code>1 - drag * dt</code> → la vitesse peut changer de
                            signe ou osciller dès que <code>{`drag * dt > 1`}</code>.
                        </li>
                        <li>
                            Oublier de transmettre <code>forces</code> dans{' '}
                            <code>stepParticles</code> → chaque particule avance avec les valeurs
                            par défaut.
                        </li>
                        <li>
                            Mettre la gravité en constante dans le noyau → impossible de faire
                            monter une braise ou de régler la scène sans modifier le noyau.
                        </li>
                        <li>
                            Croire que la traînée est une accélération constante → elle dépend de la
                            vitesse et s'annule quand la particule s'arrête.
                        </li>
                        <li>
                            Tester <code>isDead(particle)</code> après avoir calculé{' '}
                            <code>next</code> → la particule vit un pas de trop ; tester{' '}
                            <code>isDead(next)</code>.
                        </li>
                        <li>
                            Confondre les unités : <code>gravity</code> en px/s², <code>drag</code>{' '}
                            en 1/s, <code>dt</code> en secondes.
                        </li>
                        <li>
                            Oublier que <code>gravity</code> négative est une poussée vers le haut :
                            la « vitesse limite » est alors négative aussi.
                        </li>
                    </ul>
                </section>
                <section aria-labelledby="glossaire">
                    <h2 id="glossaire">Vocabulaire</h2>
                    <p>
                        Le glossaire complet vit dans{' '}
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
                                    <td className="term">Traînée</td>
                                    <td>drag</td>
                                    <td>
                                        <code>drag</code>, <code>ParticleForces</code>
                                    </td>
                                    <td>
                                        Force opposée à la vitesse, proportionnelle à sa norme en
                                        régime linéaire ; amortit la vitesse.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Amortissement exponentiel</td>
                                    <td>exponential damping</td>
                                    <td>
                                        <code>Math.exp(-drag · dt)</code>
                                    </td>
                                    <td>
                                        Facteur multiplicatif strictement positif appliqué à la
                                        vitesse à chaque pas ; stable quel que soit{' '}
                                        <code>drag · dt</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Vitesse limite</td>
                                    <td>terminal velocity</td>
                                    <td>
                                        <code>gravity / drag</code>
                                    </td>
                                    <td>
                                        Vitesse où gravité et traînée s'équilibrent ; l'accélération
                                        nette s'annule.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Poussée</td>
                                    <td>buoyancy</td>
                                    <td>gravité négative</td>
                                    <td>
                                        Gravité négative utilisée pour faire monter flammes, braises
                                        et fumée.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Champ de forces</td>
                                    <td>force field / forces config</td>
                                    <td>
                                        <code>ParticleForces</code>
                                    </td>
                                    <td>
                                        Ensemble explicite des accélérations et amortissements
                                        passés au noyau à chaque pas.
                                    </td>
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
                                href="https://natureofcode.com/forces/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>The Nature of Code</cite>, chapitre 2 — Forces
                            </a>{' '}
                            : <code>F = m · a</code>, accumulation des forces, vitesse limite.
                        </li>
                        <li>
                            Glenn Fiedler,{' '}
                            <a
                                href="https://gafferongames.com/post/integration_basics/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>Integration Basics</cite>
                            </a>{' '}
                            : Euler semi-implicite et stabilité de l'intégration.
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
                            : pas de temps et indépendance à la fréquence d'images.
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
                        Une formule, un signe ou une unité qui reste flou ? Pose-moi la question :
                        je suis ton professeur, on peut dérouler n'importe quel point ensemble.
                    </p>
                </div>
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson03">
                                ← Leçon 03 : La traînée freine la vitesse
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/particle-anatomy">
                                Anatomie d'une particule
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/emitter-and-population">
                                Émetteur &amp; population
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
