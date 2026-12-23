import { ExerciseLink, ClassroomLink } from '../components/ClassroomLink';
import { DragDemo } from '../components/DragDemo';
import { Quiz } from '../components/Quiz';

export function Lesson03() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 03 · packages/partickle</p>
                <h1>La traînée freine la vitesse</h1>
                <p className="lede">
                    Jusqu'ici, la gravité accélérait les particules sans fin. Une flamme, une braise
                    ou de la fumée ne tombent pas : elles montent, s'étirent, puis ralentissent. Il
                    manque une force qui dépend de la vitesse — et une façon stable de l'intégrer.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 6 min</li>
                    <li>Pratique ≈ 15 min</li>
                    <li>Canvas 2D</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>packages/partickle</code> affiche une gerbe de braises qui
                        s'élève et ralentit — et tu peux expliquer pourquoi on amortit la vitesse
                        avec <code>Math.exp(-drag * dt)</code> plutôt qu'avec{' '}
                        <code>1 - drag * dt</code>.
                    </p>
                </div>
                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point de la leçon 02, tiré de mémoire avant d'ajouter du neuf.</p>
                    <Quiz
                        answer="b"
                        question={
                            <>1. Que conserve l'accumulateur d'émission entre deux images ?</>
                        }
                        options={[
                            { id: 'a', label: <>Le nombre total de particules déjà mortes</> },
                            { id: 'b', label: <>La fraction du débit encore non émise</> },
                            { id: 'c', label: <>La vitesse moyenne de toutes les particules</> },
                        ]}
                        explanation={
                            <>
                                <code>rate * dt</code> peut valoir 0,83 ou 2,4 particule :
                                l'accumulateur garde la partie fractionnaire d'une image à l'autre
                                et déclenche une naissance par unité entière.
                            </>
                        }
                    />
                </section>
                <section aria-labelledby="pourquoi">
                    <h2 id="pourquoi">Pourquoi la gravité ne suffit pas</h2>
                    <p>
                        Avec la seule gravité, la vitesse augmente indéfiniment : chaque particule
                        finit par tomber de plus en plus vite. Dans l'air, un objet qui accélère
                        rencontre une résistance qui grandit avec sa vitesse. Quand cette résistance
                        compense exactement la gravité, l'accélération nette s'annule et la vitesse
                        se stabilise : c'est la <strong>vitesse limite</strong> (
                        <a
                            href="https://natureofcode.com/forces/#newtons-first-law"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code</cite>, ch. 2, « Newton's First Law »
                        </a>
                        ).
                    </p>
                    <p>
                        Cette résistance s'appelle la <strong>traînée</strong> (<em>drag</em>). Elle
                        s'oppose toujours à la vitesse. Dans le régime linéaire qui nous intéresse
                        ici, elle est proportionnelle à la vitesse : <code>F = -k · v</code>. Dans
                        notre monde de pixels, on prend une masse de 1 : la force et l'accélération
                        ont la même valeur numérique (
                        <a
                            href="https://natureofcode.com/forces/#newtons-second-law"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code</cite>, ch. 2, « Newton's Second Law »
                        </a>
                        ). La traînée est donc une accélération <code>a = -drag · v</code>.
                    </p>
                </section>
                <section aria-labelledby="exponentiel">
                    <h2 id="exponentiel">Amortir sans exploser : l'exponentielle</h2>
                    <p>
                        La traînée n'est pas une accélération constante : elle dépend de la vitesse
                        à chaque instant. Si on écrit naïvement <code>v *= 1 - drag * dt</code>, le
                        facteur peut devenir négatif dès que <code>{`drag * dt > 1`}</code> — la
                        particule repart en arrière, voire explose. Et deux demi-pas ne donnent pas
                        le même résultat qu'un pas complet.
                    </p>
                    <p>
                        L'équation continue <code>dv/dt = -drag · v</code> a une solution exacte sur
                        un pas <code>dt</code> : <code>v(t + dt) = v(t) · e-drag · dt</code>.
                        Autrement dit, la vitesse est multipliée par un facteur{' '}
                        <code>damping = Math.exp(-drag * dt)</code> toujours compris entre 0 et 1 :
                        elle ne change jamais de signe, et la stabilité est garantie quel que soit{' '}
                        <code>dt</code>.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Amortissement exponentiel appliqué aux deux composantes
                        </figcaption>
                        <pre aria-label="Code de l'amortissement exponentiel">
                            <code>{`const damping = Math.exp(-forces.drag * dt);

const vx = particle.vx * damping;
const vy = particle.vy * damping + forces.gravity * dt;

x = particle.x + vx * dt;
y = particle.y + vy * dt;`}</code>
                        </pre>
                    </figure>
                    <p>
                        On amortit la vitesse <em>avant</em> d'ajouter la gravité, puis on avance la
                        position avec la nouvelle vitesse : c'est toujours l'ordre d'Euler
                        semi-implicite de la leçon 01, recommandé par Glenn Fiedler dans{' '}
                        <a
                            href="https://gafferongames.com/post/integration_basics/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Integration Basics</cite>
                        </a>
                        .
                    </p>
                    <div className="callout callout--warm">
                        <p className="callout-title">Vitesse limite</p>
                        <p>
                            Quand la gravité et la traînée s'équilibrent, <code>g = drag · v</code>,
                            donc <code>v_limite = gravity / drag</code> (px/s). Avec{' '}
                            <code>gravity = 240</code> et <code>drag = 1.2</code>, la vitesse limite
                            vaut <code>200 px/s</code>. Une gravité négative (poussée d'Archimède)
                            donne une vitesse limite dirigée vers le haut : c'est notre braise.
                        </p>
                    </div>
                </section>
                <section aria-labelledby="champ">
                    <h2 id="champ">Un champ de forces explicite</h2>
                    <p>
                        Dans la leçon 02, <code>GRAVITY = 450</code> était une constante cachée dans{' '}
                        <code>particle.ts</code>. Pour réutiliser le noyau, les forces deviennent un
                        paramètre : <code>gravity</code> (accélération verticale, px/s²) et{' '}
                        <code>drag</code> (taux d'amortissement, 1/s). Les valeurs par défaut
                        reproduisent exactement l'ancien comportement, donc les scénarios des leçons
                        01 et 02 continuent de fonctionner sans modification.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Les forces passent par un paramètre explicite du noyau
                        </figcaption>
                        <pre aria-label="Interface ParticleForces et signature de stepParticle">
                            <code>{`export interface ParticleForces {
    readonly gravity: number; // acceleration, px/s² (+y down)
    readonly drag: number; // damping rate, 1/s
}

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0 };

export function stepParticle(
    particle: Particle,
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle`}</code>
                        </pre>
                    </figure>
                    <p>
                        <code>stepParticles</code> reçoit le même paramètre et le transmet à chaque{' '}
                        <code>stepParticle</code>. Le noyau reste pur : c'est la coquille (
                        <code>Scene.tsx</code>) qui décide des valeurs — par exemple une gravité
                        négative et une traînée forte pour des braises.
                    </p>
                </section>
                <section aria-labelledby="demo">
                    <h2 id="demo">Observe la traînée sur une trajectoire</h2>
                    <p>
                        Deux particules partent du même point avec la même vitesse : en gris
                        pointillé sans traînée (<code>drag = 0</code>), en orange avec la traînée
                        réglée. Augmente la traînée : l'orange monte moins haut, retombe moins vite
                        et se rapproche de sa vitesse limite. À <code>drag = 0</code>, les deux
                        trajectoires se superposent.
                    </p>
                    <DragDemo />
                </section>
                <section aria-labelledby="quiz">
                    <h2 id="quiz">Quiz éclair</h2>
                    <p>Réponds de mémoire : c'est l'effort de rappel qui fixe le modèle.</p>
                    <Quiz
                        answer="c"
                        question={<>2. Quelle opération applique l'amortissement exponentiel ?</>}
                        options={[
                            { id: 'a', label: <>Soustraire la traînée fois dt à vitesse</> },
                            { id: 'b', label: <>Multiplier la vitesse par un nombre négatif</> },
                            { id: 'c', label: <>Multiplier la vitesse par un facteur positif</> },
                        ]}
                        explanation={
                            <>
                                <code>Math.exp(-drag * dt)</code> est strictement positif et
                                inférieur à 1 : la vitesse diminue sans jamais changer de direction.
                            </>
                        }
                    />
                    <Quiz
                        answer="a"
                        question={
                            <>
                                3. En chute avec gravité <code>g</code> et traînée <code>k</code>,
                                quelle est la vitesse limite ?
                            </>
                        }
                        options={[
                            {
                                id: 'a',
                                label: <code>g / k</code>,
                            },
                            {
                                id: 'b',
                                label: <code>g × k</code>,
                            },
                            {
                                id: 'c',
                                label: <code>k / g</code>,
                            },
                        ]}
                        explanation={
                            <>
                                À l'équilibre, la gravité et la traînée s'annulent :{' '}
                                <code>g = k · v</code>, donc <code>v = g / k</code>.
                            </>
                        }
                    />
                    <Quiz
                        answer="b"
                        question={
                            <>
                                4. Pourquoi passer <code>forces</code> en paramètre de{' '}
                                <code>stepParticle</code> ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Pour déplacer la gravité dans le rendu</> },
                            { id: 'b', label: <>Pour garder le noyau pur et réglable</> },
                            { id: 'c', label: <>Pour éviter d'écrire une boucle de rendu</> },
                        ]}
                        explanation={
                            <>
                                Le noyau ne décide pas du monde : il reçoit <code>gravity</code> et{' '}
                                <code>drag</code> du shell, reste déterministe et testable, et
                                chaque scénario choisit ses forces.
                            </>
                        }
                    />
                </section>
                <section aria-labelledby="pratique">
                    <h2 id="pratique">
                        À toi de jouer dans <code>partickle</code>
                    </h2>
                    <p>
                        Le dossier <code>src/scenarios/exercise03/</code> existe déjà et il est
                        enregistré dans <code>registry.ts</code> : <code>Scenario.tsx</code> et{' '}
                        <code>Controls.tsx</code> sont prêts, il ne reste que le noyau et la scène.
                    </p>
                    <div className="task">
                        <p className="task-title">
                            Étape 1 — Ajoute la traînée dans{' '}
                            <code>packages/partickle/src/core/particle.ts</code>
                        </p>
                        <p>
                            Ajoute l'interface <code>ParticleForces</code> et la constante{' '}
                            <code>DEFAULT_FORCES</code>, puis donne à <code>stepParticle</code> et{' '}
                            <code>stepParticles</code> un troisième paramètre{' '}
                            <code>forces = DEFAULT_FORCES</code>. Le corps de{' '}
                            <code>stepParticle</code> est à toi :
                        </p>
                        <figure className="code-figure">
                            <figcaption>
                                Signature à compléter dans <code>core/particle.ts</code>
                            </figcaption>
                            <pre aria-label="Signature de stepParticle avec forces à compléter">
                                <code>{`export interface ParticleForces {
    readonly gravity: number;
    readonly drag: number;
}

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0 };

export function stepParticle(
    particle: Particle,
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle {
    throw new Error('À implémenter : amortis la vitesse, ajoute la gravité, avance.');
}`}</code>
                            </pre>
                        </figure>
                        <p>
                            <strong>Indice :</strong> calcule{' '}
                            <code>const damping = Math.exp(-forces.drag * dt);</code>, puis{' '}
                            <code>vx = particle.vx * damping</code> et{' '}
                            <code>vy = particle.vy * damping + forces.gravity * dt</code>. Avance
                            ensuite <code>x</code> et <code>y</code> avec ces nouvelles vitesses, et{' '}
                            <code>age</code> de <code>dt</code>. Dans <code>stepParticles</code>,
                            transmets <code>forces</code> à chaque <code>stepParticle</code>.
                        </p>
                        <p>
                            <strong>Au passage :</strong> dans ton <code>stepParticles</code>{' '}
                            actuel, le test est <code>if (!isDead(particle))</code> — il regarde
                            l'ancien état. Corrige en <code>if (!isDead(next))</code>, sinon chaque
                            particule vit un pas de trop (et la solution de la leçon 02 disait déjà{' '}
                            <code>next</code>).
                        </p>
                        <p className="task-title">
                            Étape 2 — Complète <code>src/scenarios/exercise03/Scene.tsx</code>
                        </p>
                        <p>
                            Remplace le contenu de ce fichier par la scène des braises. Les forces
                            sont <code>{`{ gravity: -90, drag: 1.6 }`}</code> : la gravité négative
                            pousse vers le haut, la traînée freine la vitesse initiale.
                        </p>
                        <figure className="code-figure">
                            <figcaption>
                                <code>packages/partickle/src/scenarios/exercise03/Scene.tsx</code>
                            </figcaption>
                            <pre aria-label="Fichier Scene.tsx complet pour la leçon 03">
                                <code>{`import { useEffect, useRef } from 'react';

import { createParticle, lifeFraction, stepParticles } from '../../core/particle';
import type { Particle, ParticleForces } from '../../core/particle';

const MAX_DT = 1 / 30;
const EMIT_RATE = 90;
const EMBER_FORCES: ParticleForces = { gravity: -90, drag: 1.6 };

function spawn(width: number, height: number): Particle {
    return createParticle(
        width * 0.5 + (Math.random() - 0.5) * 14,
        height * 0.84,
        (Math.random() - 0.5) * 220,
        -180 - Math.random() * 200,
        1.2 + Math.random() * 1.1,
    );
}

export function Scene() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const context = canvas.getContext('2d');

        if (context === null) {
            return;
        }

        let width = 0;
        let height = 0;
        let particles: Particle[] = [];
        let emitAccumulator = 0;
        let frameId = 0;
        let lastTime = 0;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const draw = (current: readonly Particle[]) => {
            context.clearRect(0, 0, width, height);
            context.fillStyle = '#bd5428';

            for (const particle of current) {
                const alpha = 1 - lifeFraction(particle);
                const radius = 2 + 4 * alpha;

                context.globalAlpha = alpha;
                context.beginPath();
                context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                context.fill();
            }

            context.globalAlpha = 1;
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            emitAccumulator += EMIT_RATE * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawn(width, height));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, EMBER_FORCES);
            draw(particles);
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
        };
    }, []);

    return (
        <>
            <h1>Leçon 03 — La traînée freine la vitesse</h1>
            <canvas
                ref={canvasRef}
                style={{ display: 'block', width: '100%', height: '100%' }}
            />
        </>
    );
}`}</code>
                            </pre>
                        </figure>
                        <p className="task-title">Étape 3 — Lance et vérifie</p>
                        <p>Depuis la racine du dépôt :</p>
                        <pre aria-label="Commande de lancement de partickle">
                            <code>vp -C packages/partickle dev</code>
                        </pre>
                        <p>Ouvre l'URL affichée, choisis « Exercice 03 », puis vérifie :</p>
                        <ul className="checklist">
                            <li>
                                Une gerbe de braises monte depuis le bas du stage, ralentit, puis
                                pâlit et s'éteint.
                            </li>
                            <li>
                                La population se stabilise (environ <code>90 × 1,75 ≈ 157</code>{' '}
                                particules) : les mortes sont retirées avec le test{' '}
                                <code>isDead(next)</code>.
                            </li>
                            <li>
                                Remplace temporairement <code>EMBER_FORCES</code> par{' '}
                                <code>{`{ gravity: 300, drag: 1.2 }`}</code> : la même émission
                                redevient une fontaine freinée par l'air. Puis remets{' '}
                                <code>{`{ gravity: -90, drag: 1.6 }`}</code>.
                            </li>
                            <li>
                                Avec <code>drag: 0</code> et <code>gravity: -90</code>, les braises
                                accélèrent sans limite vers le haut et quittent vite le cadre : sans
                                traînée, pas de vitesse limite.
                            </li>
                            <li>
                                Les scénarios « Exercice 01 » et « Exercice 02 » fonctionnent
                                toujours : <code>DEFAULT_FORCES</code> conserve gravité 450 et
                                traînée 0.
                            </li>
                            <li>
                                Tu sais expliquer pourquoi <code>Math.exp(-drag * dt)</code> reste
                                stable et pourquoi <code>gravity</code>/<code>drag</code> sont des
                                paramètres du noyau.
                            </li>
                        </ul>
                        <details className="solution">
                            <summary>
                                Voir la solution commentée de <code>core/particle.ts</code>
                            </summary>
                            <figure className="code-figure">
                                <pre aria-label="Solution complète du noyau particle.ts">
                                    <code>{`export interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    lifetime: number;
}

export interface ParticleForces {
    readonly gravity: number;
    readonly drag: number;
}

export const DEFAULT_FORCES: ParticleForces = { gravity: 450, drag: 0 };

export function createParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    lifetime: number,
): Particle {
    return { x, y, vx, vy, age: 0, lifetime };
}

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

export function isDead(particle: Particle): boolean {
    return particle.age >= particle.lifetime;
}

export function lifeFraction(particle: Particle): number {
    return Math.min(1, particle.age / particle.lifetime);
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
                            <p>
                                La traînée est appliquée avant la gravité, puis la position avance
                                avec la vitesse mise à jour. Le noyau reste une fonction pure : même
                                entrée, même sortie.
                            </p>
                        </details>
                    </div>
                </section>
                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis le chapitre 2 de <cite>The Nature of Code</cite> (Daniel Shiffman),{' '}
                        <a
                            href="https://natureofcode.com/forces/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            « Forces »
                        </a>{' '}
                        : en particulier « Newton's Second Law », « Force Accumulation » et
                        l'exemple de la balle qui atteint sa vitesse limite quand la résistance de
                        l'air équilibre la gravité.
                    </p>
                    <p>
                        Pour l'intégration et l'ordre des mises à jour, garde{' '}
                        <a
                            href="https://gafferongames.com/post/integration_basics/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Glenn Fiedler — <cite>Integration Basics</cite>
                        </a>{' '}
                        sous la main. La feuille de triche{' '}
                        <ClassroomLink to="reference/forces-and-drag">
                            Forces &amp; traînée
                        </ClassroomLink>{' '}
                        résume les équations et les pièges.
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une formule qui résiste, une erreur TypeScript, un doute sur{' '}
                        <code>Math.exp</code> ou sur la vitesse limite ? Demande-moi : je suis ton
                        professeur, on débrouille ça ensemble. Montre-moi ton code ou ce que tu vois
                        à l'écran.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise03">
                                Exercice 03 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson02">
                                ← Leçon 02 : Une particule devient une foule
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/forces-and-drag">
                                Référence : forces &amp; traînée
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/particle-anatomy">
                                Référence : anatomie d'une particule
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
