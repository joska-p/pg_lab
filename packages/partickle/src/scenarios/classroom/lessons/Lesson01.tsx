import { ExerciseLink, ClassroomLink } from '../components/ClassroomLink';
import { ParticleDemo } from '../components/ParticleDemo';
import { Quiz } from '../components/Quiz';

export function Lesson01() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 01 · packages/partickle</p>
                <h1>Une particule, trois équations</h1>
                <p className="lede">
                    Avant d'avoir des milliers de points, commençons par un seul : un état, un pas
                    de temps, une durée de vie — et une particule qui s'anime vraiment dans ton
                    expérience.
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
                        À la fin, <code>packages/partickle</code> affiche une particule qui naît,
                        monte, retombe, pâlit puis meurt — et tu peux expliquer pourquoi{' '}
                        <code>dt</code> se mesure en secondes, pas en images.
                    </p>
                </div>
                <section aria-labelledby="systeme">
                    <h2 id="systeme">Un système de particules, c'est une boucle</h2>
                    <p>
                        Le terme <strong>particle system</strong> vient de William T. Reeves, en
                        1983, pour un effet de <cite>Star Trek II</cite>. Sa définition tient en une
                        phrase :
                    </p>
                    <blockquote className="source-quote">
                        <p>
                            « Un système de particules est une collection de nombreuses particules
                            minuscules qui, ensemble, représentent un objet flou. Au fil du temps,
                            des particules naissent dans le système, s'y déplacent et changent, puis
                            meurent. »
                        </p>
                        <footer>
                            — William T. Reeves,{' '}
                            <a
                                href="https://doi.org/10.1145/800059.801167"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                « Particle Systems—A Technique for Modeling a Class of Fuzzy Objects
                                »
                            </a>{' '}
                            (SIGGRAPH 1983), traduction libre.
                        </footer>
                    </blockquote>
                    <p>
                        Toute la suite découle de là. Un système de particules n'est pas un
                        mystérieux moteur : c'est une boucle en quatre temps.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Émettre</strong>{' '}
                            <span>
                                Créer un état initial : position, vitesse, âge 0, durée de vie.
                            </span>
                        </li>
                        <li>
                            <strong>Intégrer</strong>{' '}
                            <span>
                                Avancer chaque particule d'un pas de temps <code>dt</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Rendre</strong>{' '}
                            <span>Dessiner à partir de l'état, sans le modifier.</span>
                        </li>
                        <li>
                            <strong>Retirer</strong>{' '}
                            <span>
                                Supprimer la particule quand <code>{`age >= lifetime`}</code>.
                            </span>
                        </li>
                    </ol>
                    <p>
                        Aujourd'hui, on implémente ces quatre temps pour <strong>une</strong> seule
                        particule. Le « retrait » sera simplement : quand elle est morte, on la
                        remplace par une nouvelle. Tu découvriras l'émetteur et les tableaux de
                        particules dans la leçon suivante.
                    </p>
                </section>
                <section aria-labelledby="etat">
                    <h2 id="etat">Un état, un pas de temps, une durée de vie</h2>
                    <h3>1. L'état tient dans un petit objet</h3>
                    <p>
                        Une particule a besoin de très peu d'information. Tout le reste (opacité,
                        taille, couleur) sera <em>dérivé</em> de ces champs au moment du rendu.
                    </p>
                    <figure className="code-figure">
                        <figcaption>L'état minimal d'une particule</figcaption>
                        <pre aria-label="Interface TypeScript Particle">
                            <code>{`export interface Particle {
    x: number;        // position horizontale, en pixels CSS
    y: number;        // position verticale, en pixels CSS
    vx: number;       // vitesse horizontale, en px/s
    vy: number;       // vitesse verticale, en px/s
    age: number;      // temps écoulé depuis la naissance, en s
    lifetime: number; // durée de vie totale, en s
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Les unités comptent : positions en pixels, vitesses en pixels par{' '}
                        <em>seconde</em>, temps en secondes. On ne stocke pas <code>alpha</code> :
                        c'est une projection de l'état, calculée au rendu.
                    </p>
                    <h3>
                        2. <code>dt</code> : le temps, pas les images
                    </h3>
                    <p>
                        Entre deux images, il s'écoule une durée <code>dt</code> en secondes. Un
                        écran à 60 Hz produit des pas de ≈ 16,7 ms ; un écran à 144 Hz des pas de ≈
                        6,9 ms. Si le mouvement est exprimé par seconde, la particule parcourt la
                        même distance dans le même temps sur les deux écrans.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Le cœur du pas de temps : gravité verticale constante
                        </figcaption>
                        <pre aria-label="Formules d'intégration d'une particule">
                            <code>{`// 1. accélération → vitesse (on met la vitesse à jour d'abord)
vy = vy + GRAVITY * dt

// 2. vitesse → position (avec la nouvelle vitesse)
x  = x + vx * dt
y  = y + vy * dt

// 3. horloge de la particule
age = age + dt`}</code>
                        </pre>
                    </figure>
                    <p>
                        C'est l'ordre qu'utilise aussi le chapitre{' '}
                        <a
                            href="https://natureofcode.com/particles/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Particle Systems
                        </a>{' '}
                        de <cite>The Nature of Code</cite> : on ajoute l'accélération à la vitesse,
                        puis la vitesse à la position. Cet ordre (dit d'Euler semi-implicite) reste
                        cohérent quand on ajoutera d'autres forces plus tard.
                    </p>
                    <h3>3. La vie est une fraction</h3>
                    <p>
                        La progression d'une particule est <code>u = age / lifetime</code>, bornée
                        entre 0 et 1. Elle vaut 0 à la naissance et tend vers 1 à la mort. Le rendu
                        s'en sert directement : <code>alpha = 1 - u</code> pour faire pâlir la
                        particule. Elle est morte dès que <code>{`age >= lifetime`}</code>.
                    </p>
                </section>
                <section aria-labelledby="demo">
                    <h2 id="demo">Observe le pas de temps en direct</h2>
                    <p>
                        Voici exactement le modèle de la leçon : gravité <code>450 px/s²</code>,
                        vitesse initiale verticale <code>-360 px/s</code>, durée de vie{' '}
                        <code>1,6 s</code>. Regarde l'âge, la vitesse et l'alpha évoluer.
                    </p>
                    <ParticleDemo />
                </section>
                <section aria-labelledby="quiz">
                    <h2 id="quiz">Quiz éclair</h2>
                    <p>
                        Réponds de mémoire, sans remonter relire : c'est l'effort de rappel qui fait
                        tenir le modèle.
                    </p>
                    <Quiz
                        answer="c"
                        question={
                            <>
                                1. Dans quel ordre met-on à jour une particule à chaque pas de temps
                                ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>La position avant la vitesse</> },
                            { id: 'b', label: <>La couleur avant la position</> },
                            { id: 'c', label: <>La vitesse avant la position</> },
                        ]}
                        explanation={
                            <>
                                On met d'abord la vitesse à jour avec l'accélération (
                                <code>vy += GRAVITY * dt</code>), puis la position avec la nouvelle
                                vitesse. La couleur appartient au rendu, pas à la simulation.
                            </>
                        }
                    />
                    <Quiz
                        answer="a"
                        question={<>2. Quelle condition signifie « la particule est morte » ?</>}
                        options={[
                            {
                                id: 'a',
                                label: <code>{`age >= lifetime`}</code>,
                            },
                            {
                                id: 'b',
                                label: <code>{`age <= lifetime`}</code>,
                            },
                            {
                                id: 'c',
                                label: <code>age == lifetime</code>,
                            },
                        ]}
                        explanation={
                            <>
                                Dès que l'âge atteint ou dépasse la durée de vie, la particule est
                                retirée. <code>{`<=`}</code> la garde en vie et <code>==</code> ne
                                serait vrai qu'à un instant précis.
                            </>
                        }
                    />
                    <Quiz
                        answer="b"
                        question={
                            <>
                                3. Pourquoi intégrer le mouvement avec un pas de temps en secondes
                                plutôt qu'en images ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>La couleur reste identique à 60 ou 144 Hz.</> },
                            { id: 'b', label: <>La vitesse reste identique à 60 ou 144 Hz.</> },
                            { id: 'c', label: <>La hauteur reste identique à 60 ou 144 Hz.</> },
                        ]}
                        explanation={
                            <>
                                <code>dt</code> est en secondes, donc <code>vitesse * dt</code>{' '}
                                parcourt la même distance par seconde quel que soit le nombre
                                d'images. Sans <code>dt</code>, un écran 144 Hz irait 2,4 fois plus
                                vite qu'un écran 60 Hz.
                            </>
                        }
                    />
                </section>
                <section aria-labelledby="pratique">
                    <h2 id="pratique">
                        À toi de jouer dans <code>partickle</code>
                    </h2>
                    <p>
                        Tu as déjà l'application scaffoldée dans <code>packages/partickle</code>. On
                        crée un petit noyau pur (<code>src/core/particle.ts</code>), puis on branche
                        une coquille Canvas 2D dans <code>src/scenarios/exercise01/Scene.tsx</code>.
                    </p>
                    <div className="task">
                        <p className="task-title">
                            Étape 1 — Écris le noyau et implémente <code>stepParticle</code>
                        </p>
                        <p>
                            Crée <code>packages/partickle/src/core/particle.ts</code> avec ce
                            contenu. Tout est fourni sauf le corps de <code>stepParticle</code> : à
                            toi de l'écrire à partir des trois équations ci-dessus.
                        </p>
                        <figure className="code-figure">
                            <figcaption>
                                <code>packages/partickle/src/core/particle.ts</code>
                            </figcaption>
                            <pre aria-label="Fichier particle.ts à compléter">
                                <code>{`export interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    lifetime: number;
}

export const GRAVITY = 450;

export function createParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    lifetime: number,
): Particle {
    return { x, y, vx, vy, age: 0, lifetime };
}

export function stepParticle(particle: Particle, dt: number): Particle {
    throw new Error('À implémenter : mets à jour vy, x, y et age.');
}

export function isDead(particle: Particle): boolean {
    return particle.age >= particle.lifetime;
}

export function lifeFraction(particle: Particle): number {
    return Math.min(1, particle.age / particle.lifetime);
}`}</code>
                            </pre>
                        </figure>
                        <p>
                            <strong>Indice :</strong> <code>stepParticle</code> est une fonction
                            pure. Elle ne modifie pas <code>particle</code> : elle calcule une
                            nouvelle vitesse verticale, puis renvoie un nouvel objet avec{' '}
                            <code>...particle</code>, <code>x</code>, <code>y</code>,{' '}
                            <code>vy</code> et <code>age</code> mis à jour. <code>vx</code> ne
                            change pas (la gravité est verticale).
                        </p>
                        <p className="task-title">
                            Étape 2 — Remplace <code>src/scenarios/exercise01/Scene.tsx</code> par
                            la coquille
                        </p>
                        <p>
                            Tu n'as pas à inventer la plomberie : la coquille ci-dessous possède le
                            canvas, le DPR, la boucle <code>requestAnimationFrame</code>, le bornage
                            de <code>dt</code> et le nettoyage au démontage. Lis-la une fois, puis
                            copie-la.
                        </p>
                        <figure className="code-figure">
                            <figcaption>
                                <code>packages/partickle/src/scenarios/exercise01/Scene.tsx</code>
                            </figcaption>
                            <pre aria-label="Fichier Scene.tsx complet">
                                <code>{`import { useEffect, useRef } from 'react';

import { createParticle, isDead, lifeFraction, stepParticle } from '../../core/particle';
import type { Particle } from '../../core/particle';

const MAX_DT = 1 / 30;

function spawn(width: number, height: number): Particle {
    return createParticle(
        width * 0.5,
        height * 0.78,
        (Math.random() - 0.5) * 220,
        -360,
        1.6,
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
        let particle: Particle | null = null;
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

        const draw = (current: Particle) => {
            context.clearRect(0, 0, width, height);

            const life = lifeFraction(current);
            const alpha = 1 - life;
            const radius = 5 + 5 * alpha;

            context.globalAlpha = alpha;
            context.fillStyle = '#bd5428';
            context.beginPath();
            context.arc(current.x, current.y, radius, 0, Math.PI * 2);
            context.fill();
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

            if (particle === null) {
                particle = spawn(width, height);
            }

            particle = stepParticle(particle, dt);

            if (isDead(particle)) {
                particle = spawn(width, height);
            }

            draw(particle);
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
                                La particule part du bas du stage, monte, ralentit, puis retombe.
                            </li>
                            <li>Elle devient progressivement plus pâle et plus petite.</li>
                            <li>Quand elle a « vécu » 1,6 s, une nouvelle particule recommence.</li>
                            <li>Redimensionner la fenêtre ne floute pas le rendu (DPR).</li>
                            <li>
                                En quittant l'onglet puis en revenant, elle ne se téléporte pas (dt
                                borné).
                            </li>
                            <li>
                                Tu sais dire pourquoi <code>vy</code> est mise à jour avant{' '}
                                <code>y</code>.
                            </li>
                        </ul>
                        <details className="solution">
                            <summary>
                                Voir la solution commentée de <code>stepParticle</code>
                            </summary>
                            <figure className="code-figure">
                                <pre aria-label="Solution de stepParticle">
                                    <code>{`export function stepParticle(particle: Particle, dt: number): Particle {
    const vy = particle.vy + GRAVITY * dt;

    return {
        ...particle,
        x: particle.x + particle.vx * dt,
        y: particle.y + vy * dt,
        vy,
        age: particle.age + dt,
    };
}`}</code>
                                </pre>
                            </figure>
                            <p>
                                On calcule d'abord <code>vy</code> (vitesse après la gravité), puis
                                on s'en sert pour <code>y</code>. <code>x</code>, <code>vy</code> et{' '}
                                <code>age</code> sont mis à jour sans muter l'objet reçu. C'est la
                                même fonction que celle qui anime la démo plus haut.
                            </p>
                        </details>
                    </div>
                </section>
                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Pour ancrer tout ça, lis la section{' '}
                        <a
                            href="https://natureofcode.com/particles/#a-single-particle"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            « A Single Particle »
                        </a>{' '}
                        du chapitre 4 de <cite>The Nature of Code</cite> (Daniel Shiffman) : tu y
                        retrouveras exactement position, vitesse, accélération et durée de vie, avec
                        des exemples interactifs. Les exemples sont en p5.js, mais le code est
                        transposable ligne à ligne en Canvas 2D.
                    </p>
                    <p>
                        La source d'origine, plus conceptuelle, est l'article de Reeves (1983) cité
                        plus haut. Tu n'as pas besoin de le lire en entier aujourd'hui : la phrase
                        sur les particules qui naissent, évoluent et meurent est le cœur de la
                        leçon.
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Un point bloqué, une erreur TypeScript, une question sur <code>dt</code> ou
                        sur la boucle ? Demande-moi : je suis ton professeur, on débrouille ça
                        ensemble. N'hésite pas à me montrer ton code ou une capture de ce que tu
                        vois à l'écran.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise01">
                                Exercice 01 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/particle-anatomy">
                                Référence : anatomie d'une particule
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson02">
                                Leçon 02 : Une particule devient une foule →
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
