import { ExerciseLink, ClassroomLink } from '../components/ClassroomLink';
import { EmitterDemo } from '../components/EmitterDemo';
import { Quiz } from '../components/Quiz';

export function Lesson02() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 02 · packages/partickle</p>
                <h1>Une particule devient une foule</h1>
                <p className="lede">
                    Tu sais faire naître, bouger et mourir une particule. Une fontaine, une flamme,
                    de la fumée : ce sont des centaines de particules émises en continu. Deux idées
                    suffisent — un débit qui s'accumule, et une population qui retire ses mortes.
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
                        À la fin, <code>packages/partickle</code> affiche une fontaine de particules
                        continue — et tu peux expliquer pourquoi un émetteur à 30 particules/s ne
                        crée pas 30 particules à chaque image.
                    </p>
                </div>
                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>
                        La leçon 01 n'est pas perdue : on la récupère de mémoire avant d'ajouter du
                        neuf.
                    </p>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                1. Dans <code>stepParticle</code>, dans quel ordre se fait la mise à
                                jour ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Position puis vitesse puis âge</> },
                            { id: 'b', label: <>Vitesse puis position puis âge</> },
                            { id: 'c', label: <>Âge puis position puis vitesse</> },
                        ]}
                        explanation={
                            <>
                                On met d'abord la vitesse à jour avec la gravité (
                                <code>vy += GRAVITY * dt</code>), puis la position avec cette
                                nouvelle vitesse, puis l'âge. C'est l'ordre d'Euler semi-implicite
                                de la leçon 01.
                            </>
                        }
                    />
                </section>
                <section aria-labelledby="population">
                    <h2 id="population">De une particule à une population</h2>
                    <p>
                        Jusqu'ici, il n'y avait qu'une particule : quand elle mourait, on la
                        remplaçait. Pour une fontaine ou une flamme, il en faut beaucoup à la fois,
                        et à des âges différents. Reeves définissait déjà le système de particules
                        comme « une collection de nombreuses particules minuscules qui, ensemble,
                        représentent un objet flou » (
                        <a
                            href="https://doi.org/10.1145/800059.801167"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            SIGGRAPH 1983
                        </a>
                        ).
                    </p>
                    <p>
                        Le noyau ne change presque pas : <code>Particle</code> reste la même. On
                        ajoute deux choses autour : une <strong>population</strong> (un tableau{' '}
                        <code>particles: Particle[]</code>) et un <strong>émetteur</strong> — un
                        point d'origine et un <strong>débit</strong> en particules par seconde.
                    </p>
                </section>
                <section aria-labelledby="emetteur">
                    <h2 id="emetteur">L'émetteur : un débit, pas un compte par image</h2>
                    <p>
                        Un émetteur à 120 particules/s n'émet pas un nombre entier de particules par
                        image. À 60 Hz, <code>dt ≈ 1/60 s</code> : <code>120 × dt = 2</code>{' '}
                        particules par image. À 144 Hz, <code>dt ≈ 1/144 s</code> :{' '}
                        <code>120 × dt ≈ 0,83</code> particule. On ne peut pas créer 0,83 particule
                        — et le nombre par image changerait avec la fréquence de l'écran.
                    </p>
                    <p>
                        La solution est un <strong>accumulateur d'émission</strong> : à chaque image
                        on ajoute le dû (<code>rate * dt</code>) à un compteur, puis on crée une
                        particule par unité entière disponible. Le reste fractionnaire attend
                        l'image suivante.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            L'accumulateur d'émission : le débit est en particules par seconde
                        </figcaption>
                        <pre aria-label="Code de l'accumulateur d'émission">
                            <code>{`// Add what the emission rate owes for this dt
emitAccumulator += EMIT_RATE * dt;

// Spawn one particle per whole unit owed; keep the fractional remainder
while (emitAccumulator >= 1) {
    particles.push(spawn(width, height));
    emitAccumulator -= 1;
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        C'est le même principe que l'accumulateur de pas fixe décrit par Glenn
                        Fiedler dans{' '}
                        <a
                            href="https://gafferongames.com/post/fix_your_timestep/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Fix Your Timestep!</cite>
                        </a>{' '}
                        : on transforme une quantité continue en un nombre entier d'actions. Un{' '}
                        <code>while</code>, pas un <code>if</code> : avec un <code>dt</code> borné à{' '}
                        <code>1/30 s</code>, 120 particules/s peuvent demander jusqu'à 4 naissances
                        d'un coup.
                    </p>
                </section>
                <section aria-labelledby="retrait">
                    <h2 id="retrait">La population : avancer, retirer</h2>
                    <p>
                        Une population se met à jour en un seul passage : pour chaque particule, on
                        appelle <code>stepParticle</code>, et on ne garde que celles qui ne sont pas
                        mortes. Retirer les mortes n'est pas du rangement : sans retrait, le tableau
                        grandit sans fin et l'application ralentit — c'est exactement ce que montre
                        Shiffman dans{' '}
                        <a
                            href="https://natureofcode.com/particles/#an-array-of-particles"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>An Array of Particles</cite>
                        </a>
                        .
                    </p>
                    <p>
                        Dans <code>particle.ts</code>, on ajoute donc une fonction pure{' '}
                        <code>stepParticles(particles, dt)</code> qui renvoie un{' '}
                        <strong>nouveau</strong> tableau des particules avancées et encore vivantes.
                        La coquille peut alors boucler : émettre selon le débit, avancer la
                        population, dessiner.
                    </p>
                    <div className="callout callout--warm">
                        <p className="callout-title">
                            Où vit <code>Math.random</code> ?
                        </p>
                        <p>
                            La position de départ et le jitter de vitesse de <code>spawn(...)</code>{' '}
                            utilisent <code>Math.random</code>. Ce tirage reste dans la coquille (
                            <code>Scene.tsx</code>), comme <code>requestAnimationFrame</code> et la
                            mesure de <code>dt</code> : le noyau, lui, reste déterministe et
                            testable (
                            <span>
                                functional core / imperative shell (
                                <code>docs/conventions/01-principles.md</code>)
                            </span>
                            ).
                        </p>
                    </div>
                </section>
                <section aria-labelledby="demo">
                    <h2 id="demo">Observe le débit et l'accumulateur</h2>
                    <p>
                        Baisse le débit vers 2 particules/s : l'accumulateur monte par fractions et
                        une particule naît environ toutes les 0,5 s. À 120/s, plusieurs naissent à
                        chaque image. Le compteur « vivantes » ne grandit pas indéfiniment : les
                        mortes sont retirées à chaque pas.
                    </p>
                    <EmitterDemo />
                </section>
                <section aria-labelledby="quiz">
                    <h2 id="quiz">Quiz éclair</h2>
                    <p>
                        Réponds de mémoire, sans remonter relire : c'est l'effort de rappel qui fixe
                        le modèle.
                    </p>
                    <Quiz
                        answer="c"
                        question={<>2. À quoi sert l'accumulateur d'émission dans la boucle ?</>}
                        options={[
                            { id: 'a', label: <>Il trie les particules selon leur âge</> },
                            { id: 'b', label: <>Il calcule la gravité de chaque image</> },
                            { id: 'c', label: <>Il garde la fraction de particule due</> },
                        ]}
                        explanation={
                            <>
                                <code>rate * dt</code> peut valoir 0,83 ou 2,4 particule :
                                l'accumulateur conserve la partie fractionnaire d'une image à
                                l'autre et déclenche une naissance par unité entière.
                            </>
                        }
                    />
                    <Quiz
                        answer="a"
                        question={
                            <>
                                3. Que fait <code>stepParticles(particles, dt)</code> à chaque pas ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Il avance et garde les états vivants</> },
                            { id: 'b', label: <>Il avance et jette les états vivants</> },
                            { id: 'c', label: <>Il avance et garde les états anciens</> },
                        ]}
                        explanation={
                            <>
                                Chaque particule est avancée par{' '}
                                <code>stepParticle(particle, dt)</code> ; seules celles pour
                                lesquelles <code>!isDead(next)</code> est vrai entrent dans le
                                nouveau tableau.
                            </>
                        }
                    />
                    <Quiz
                        answer="c"
                        question={<>4. Quelle règle respecte le découpage noyau / coquille ?</>}
                        options={[
                            { id: 'a', label: <>Le noyau tire, la coquille calcule</> },
                            { id: 'b', label: <>Le rendu tire, la coquille calcule</> },
                            { id: 'c', label: <>La coquille tire, le noyau calcule</> },
                        ]}
                        explanation={
                            <>
                                <code>Math.random</code> vit dans la coquille (<code>spawn</code>),
                                avec le canvas, l'horloge et <code>requestAnimationFrame</code>. Le
                                noyau <code>particle.ts</code> reste sans aléatoire ni effet de
                                bord.
                            </>
                        }
                    />
                </section>
                <section aria-labelledby="pratique">
                    <h2 id="pratique">
                        À toi de jouer dans <code>partickle</code>
                    </h2>
                    <p>
                        On part de ton <code>particle.ts</code> de la leçon 01. On y ajoute une
                        fonction pure, puis on remplace la coquille pour gérer toute la population.
                    </p>
                    <div className="task">
                        <p className="task-title">
                            Étape 1 — Ajoute <code>stepParticles</code> dans{' '}
                            <code>particle.ts</code>
                        </p>
                        <p>
                            Écris cette fonction dans{' '}
                            <code>packages/partickle/src/core/particle.ts</code>. Le corps est à toi
                            : renvoie un nouveau tableau, sans modifier <code>particles</code>.
                        </p>
                        <figure className="code-figure">
                            <figcaption>
                                Signature à compléter dans <code>particle.ts</code>
                            </figcaption>
                            <pre aria-label="Fonction stepParticles à compléter">
                                <code>{`export function stepParticles(
    particles: readonly Particle[],
    dt: number,
): Particle[] {
    throw new Error('À implémenter : avance chaque particule et ne garde que les vivantes.');
}`}</code>
                            </pre>
                        </figure>
                        <p>
                            <strong>Indice :</strong> crée un tableau <code>alive</code>, parcours{' '}
                            <code>particles</code> avec une boucle <code>for...of</code>, calcule{' '}
                            <code>const next = stepParticle(particle, dt)</code>, puis ajoute{' '}
                            <code>next</code> à <code>alive</code> seulement si{' '}
                            <code>!isDead(next)</code>. Renvoie <code>alive</code>.
                        </p>
                        <p className="task-title">
                            Étape 2 — Remplace <code>src/scenarios/exercise02/Scene.tsx</code> par
                            la coquille
                        </p>
                        <p>
                            Elle possède le canvas, le DPR, la boucle{' '}
                            <code>requestAnimationFrame</code>, le <code>dt</code> borné, l'émetteur
                            et l'accumulateur. Lis-la une fois, puis copie-la.
                        </p>
                        <figure className="code-figure">
                            <figcaption>
                                <code>packages/partickle/src/scenarios/exercise02/Scene.tsx</code>
                            </figcaption>
                            <pre aria-label="Fichier Scene.tsx complet pour l'émetteur">
                                <code>{`import { useEffect, useRef } from 'react';

import { createParticle, lifeFraction, stepParticles } from '../../core/particle';
import type { Particle } from '../../core/particle';

const MAX_DT = 1 / 30;
const EMIT_RATE = 120;

function spawn(width: number, height: number): Particle {
    return createParticle(
        width * 0.5 + (Math.random() - 0.5) * 12,
        height * 0.8,
        (Math.random() - 0.5) * 320,
        -260 - Math.random() * 180,
        1.1 + Math.random() * 0.9,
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

            particles = stepParticles(particles, dt);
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
        <canvas
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
        />
    );
}`}</code>
                            </pre>
                        </figure>
                        <p className="task-title">Étape 3 — Lance et vérifie</p>
                        <p>Depuis la racine du dépôt :</p>
                        <pre aria-label="Commande de lancement de partickle">
                            <code>vp -C packages/partickle dev</code>
                        </pre>
                        <p>Ouvre l'URL affichée, puis vérifie ces critères :</p>
                        <ul className="checklist">
                            <li>
                                Une fontaine continue de particules orange jaillit du bas du stage,
                                monte puis retombe.
                            </li>
                            <li>Les particules pâlissent et rétrécissent avant de disparaître.</li>
                            <li>
                                La population se stabilise (environ <code>120 × 1,55 ≈ 186</code>{' '}
                                particules) : les mortes sont retirées.
                            </li>
                            <li>Redimensionner la fenêtre ne floute pas le rendu (DPR).</li>
                            <li>
                                En quittant l'onglet puis en revenant, pas de rafale anormale (
                                <code>dt</code> borné, <code>while</code> gère le reste).
                            </li>
                            <li>
                                Essai : remplace temporairement <code>EMIT_RATE = 120</code> par{' '}
                                <code>EMIT_RATE = 3</code>. Les particules naissent une par une,
                                espacées d'environ 1/3 s — c'est l'accumulateur. Puis remets{' '}
                                <code>120</code>.
                            </li>
                            <li>
                                Tu sais expliquer pourquoi on n'écrit pas{' '}
                                <code>EMIT_RATE * dt</code> particules directement dans le tableau.
                            </li>
                        </ul>
                        <details className="solution">
                            <summary>
                                Voir la solution commentée de <code>stepParticles</code>
                            </summary>
                            <figure className="code-figure">
                                <pre aria-label="Solution de stepParticles">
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
                            <p>
                                Intégration et retrait en un seul passage. Le tableau reçu et ses
                                particules ne sont jamais mutés : <code>stepParticle</code> renvoie
                                déjà un nouvel objet.
                            </p>
                        </details>
                    </div>
                </section>
                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis la section{' '}
                        <a
                            href="https://natureofcode.com/particles/#a-particle-emitter"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            « A Particle Emitter »
                        </a>{' '}
                        du chapitre 4 de <cite>The Nature of Code</cite> (Daniel Shiffman) : tu y
                        retrouveras l'origine de l'émetteur et la boucle qui parcourt le tableau à
                        l'envers pour retirer les mortes. Les exemples sont en p5.js, mais le modèle
                        se transpose ligne à ligne en Canvas 2D.
                    </p>
                    <p>
                        Pour le même modèle en version « production » (émetteur, durée de vie,
                        recyclage des particules mortes), garde{' '}
                        <a
                            href="https://learnopengl.com/In-Practice/2D-Game/Particles"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            LearnOpenGL — Particles
                        </a>{' '}
                        sous la main : on y reviendra quand on passera aux shaders.
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Un point bloqué, une erreur TypeScript, une question sur l'accumulateur ou
                        sur le retrait ? Demande-moi : je suis ton professeur, on débrouille ça
                        ensemble. N'hésite pas à me montrer ton code ou ce que tu vois à l'écran.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise02">
                                Exercice 02 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson01">
                                ← Leçon 01 : Une particule, trois équations
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/emitter-and-population">
                                Référence : émetteur &amp; population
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
