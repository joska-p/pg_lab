import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { EffectsDemo } from '../components/EffectsDemo';
import { Quiz } from '../components/Quiz';

export function Lesson06() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 06 · packages/partickle</p>
                <h1>Cône d'émission, vent &amp; trois effets</h1>
                <p className="lede">
                    Jusqu'ici, chaque <code>Scene.tsx</code> recopie une fonction{' '}
                    <code>spawn()</code> pleine de nombres magiques qui tirent les vitesses dans une
                    boîte rectangulaire. En passant à un cône polaire pur, un vent optionnel et des
                    préréglages déclaratifs, le même moteur produit feu, fumée et étincelles.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 6 min</li>
                    <li>Pratique ≈ 15 min</li>
                    <li>Architecture</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>src/core/</code> expose un émetteur polaire pur (sans{' '}
                        <code>Math.random</code>), une force <code>wind</code> rétrocompatible et
                        trois préréglages (<code>fire</code>, <code>smoke</code>,{' '}
                        <code>sparks</code>). Tu pourras passer d'un effet à l'autre dans le
                        ControlPanel sans dupliquer la boucle de simulation.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un réflexe clé de la leçon 05, tiré de mémoire avant de continuer.</p>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                1. Pourquoi réinitialiser <code>context.globalAlpha = 1</code> avant
                                de repeindre le fond ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Sinon chaque ancienne image reste visible</> },
                            { id: 'b', label: <>Sinon chaque palette semble alors effacée</> },
                            { id: 'c', label: <>Sinon chaque particule change de position</> },
                        ]}
                        explanation={
                            <>
                                Comme <code>globalCompositeOperation</code>,{' '}
                                <code>globalAlpha</code> persiste d'une frame à l'autre. Sans remise
                                à <code>1</code>, le <code>fillRect</code> du fond devient
                                semi-transparent et laisse des traînées fantômes.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="boite-vs-cone">
                    <h2 id="boite-vs-cone">Pourquoi quitter la boîte cartésienne</h2>
                    <p>
                        Dans l'exercice 05, les vitesses initiales sont tirées indépendamment sur{' '}
                        <code>vx</code> et <code>vy</code> :
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Distribution en boîte rectangulaire (ancienne approche)
                        </figcaption>
                        <pre aria-label="Ancien spawn cartésien">
                            <code>{`const vx = (Math.random() - 0.5) * 85;
const vy = -120 - Math.random() * 140;`}</code>
                        </pre>
                    </figure>
                    <p>
                        Cette formule est simple, mais elle enferme les vitesses dans un{' '}
                        <strong>rectangle</strong> : les particules dans les coins partent plus vite
                        et l'angle du jet change selon la vitesse. Comme l'explique{' '}
                        <a
                            href="https://natureofcode.com/oscillation/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code</cite>, ch. 3 — <cite>Oscillation</cite>
                        </a>
                        , un jet se décrit bien plus naturellement en{' '}
                        <strong>coordonnées polaires</strong> (une direction <code>angle</code>, une
                        ouverture <code>spread</code> et une norme <code>speed</code>), puis se
                        projette sur <code>(vx, vy)</code> avec <code>cos</code> et <code>sin</code>
                        :
                    </p>
                    <figure className="code-figure">
                        <figcaption>Cône polaire pur dans src/core/emitter.ts</figcaption>
                        <pre aria-label="Émetteur polaire pur">
                            <code>{`export interface Range {
    readonly min: number;
    readonly max: number;
}

export interface EmitterConfig {
    readonly angle: number;         // radians (-Math.PI / 2 = straight up)
    readonly spread: number;        // full cone width in radians
    readonly speed: Range;          // px / s
    readonly lifetime: Range;       // seconds
    readonly originSpreadX: number; // horizontal spawn width in px
}

export function randomInRange(range: Range, t: number): number {
    return lerp(range.min, range.max, clamp01(t));
}

export function spawnFromEmitter(
    originX: number,
    originY: number,
    emitter: EmitterConfig,
    rand: () => number,
): Particle {
    const x = originX + (rand() - 0.5) * emitter.originSpreadX;
    const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
    const speed = randomInRange(emitter.speed, rand());
    const lifetime = randomInRange(emitter.lifetime, rand());

    return createParticle(x, originY, Math.cos(angle) * speed, Math.sin(angle) * speed, lifetime);
}`}</code>
                        </pre>
                    </figure>
                </section>

                <section aria-labelledby="purete-vent">
                    <h2 id="purete-vent">Injecter rand et ajouter le vent sans rien casser</h2>
                    <p>
                        Remarque que <code>spawnFromEmitter</code> n'appelle jamais{' '}
                        <code>Math.random()</code> : il reçoit <code>rand: () =&gt; number</code>.
                        La coquille (<code>Scene.tsx</code>) lui passe <code>Math.random</code> ; un
                        test unitaire ou une démo peut lui passer un PRNG avec graine pour obtenir
                        exactement les mêmes particules à chaque exécution.
                    </p>
                    <p>
                        En parallèle, ajouter un champ optionnel <code>wind?: number</code> à{' '}
                        <code>ParticleForces</code> garde tous les anciens exercices valides sans
                        toucher une seule ligne :
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Mise à jour rétrocompatible dans src/core/particle.ts
                        </figcaption>
                        <pre aria-label="Ajout du vent dans stepParticle">
                            <code>{`export interface ParticleForces {
    readonly gravity: number;
    readonly drag: number;
    readonly wind?: number;
}

export function stepParticle(
    particle: Particle,
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
): Particle {
    const { gravity, drag, wind = 0 } = forces;
    const damping = Math.exp(-drag * dt);

    const vx = particle.vx * damping + wind * dt;
    const vy = particle.vy * damping + gravity * dt;

    return {
        ...particle,
        x: particle.x + vx * dt,
        y: particle.y + vy * dt,
        vx,
        vy,
        age: particle.age + dt,
    };
}`}</code>
                        </pre>
                    </figure>
                </section>

                <section aria-labelledby="trois-effets">
                    <h2 id="trois-effets">Un seul moteur, trois effets reconnaissables</h2>
                    <p>
                        En décrivant chaque effet par des données pures (<code>EffectPreset</code>),
                        la seule différence entre un feu, une fumée et des étincelles tient en
                        quelques nombres :
                    </p>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Effet</th>
                                    <th>Gravité / drag / vent</th>
                                    <th>Rayon (début → fin)</th>
                                    <th>Mélange</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <strong>Feu</strong>
                                    </td>
                                    <td>
                                        <code>-115 / 1.8 / 0</code>
                                    </td>
                                    <td>
                                        <code>28 → 10</code>
                                    </td>
                                    <td>
                                        <code>lighter</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Fumée</strong>
                                    </td>
                                    <td>
                                        <code>-55 / 1.4 / 28</code>
                                    </td>
                                    <td>
                                        <code>14 → 48</code>
                                    </td>
                                    <td>
                                        <code>source-over</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Étincelles</strong>
                                    </td>
                                    <td>
                                        <code>420 / 0.55 / 0</code>
                                    </td>
                                    <td>
                                        <code>9 → 3</code>
                                    </td>
                                    <td>
                                        <code>lighter</code>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p>
                        Remarque la courbe de rayon unifiée :{' '}
                        <code>lerp(preset.startRadius, preset.endRadius, t)</code> rétrécit le feu
                        et les étincelles, mais <strong>fait gonfler</strong> la fumée quand elle se
                        disperse. Et la fumée repasse en <code>source-over</code> : en mode{' '}
                        <code>lighter</code>, elle brillerait comme un nuage fluorescent !
                    </p>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Tester en direct</h2>
                    <p>
                        Fais défiler les trois effets avec le bouton <strong>Effet</strong> et
                        incline le jet avec le curseur <strong>vent</strong>. Sur les{' '}
                        <strong>Étincelles</strong>, bascule <strong>Jet</strong> pour comparer
                        l'arc circulaire du cône polaire au sommet plat d'une boîte cartésienne.
                    </p>
                    <EffectsDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                2. Quel défaut corrige un cône polaire (<code>angle</code>,{' '}
                                <code>spread</code>, <code>speed</code>) par rapport à deux plages
                                cartésiennes (<code>vx</code>, <code>vy</code>) ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Il réduit chaque vitesse des sprites</> },
                            { id: 'b', label: <>Il évite une zone carrée artificielle</> },
                            { id: 'c', label: <>Il force une teinte très lumineuse</> },
                        ]}
                        explanation={
                            <>
                                Tirer <code>angle</code> et <code>speed</code> séparément produit un
                                éventail circulaire régulier, au lieu d'un rectangle où les coins
                                vont plus vite que le centre.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise06">Exercice 06</ExerciseLink> dans
                        le sélecteur de scénario. Le squelette est prêt dans{' '}
                        <code>src/scenarios/exercise06/</code>.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Ajouter le vent optionnel</strong>
                            <span>
                                Ajoute <code>wind?: number</code> à <code>ParticleForces</code> et
                                applique <code>wind * dt</code> sur <code>vx</code> dans{' '}
                                <code>src/core/particle.ts</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Créer l'émetteur polaire pur</strong>
                            <span>
                                Crée <code>src/core/emitter.ts</code> avec <code>Range</code>,{' '}
                                <code>EmitterConfig</code>, <code>randomInRange</code> et{' '}
                                <code>spawnFromEmitter</code> (avec <code>rand</code> injecté).
                            </span>
                        </li>
                        <li>
                            <strong>Brancher les trois préréglages</strong>
                            <span>
                                Dans <code>src/scenarios/exercise06/</code>, définis{' '}
                                <code>fire</code>, <code>smoke</code> et <code>sparks</code>, ajoute
                                un sélecteur d'effet et un contrôle de vent dans{' '}
                                <code>Controls.tsx</code>, et recrée/ferme la palette{' '}
                                <code>ImageBitmap</code> uniquement quand le préréglage change.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <figure className="code-figure">
                                <figcaption>src/core/emitter.ts</figcaption>
                                <pre aria-label="Solution src/core/emitter.ts">
                                    <code>{`import { clamp01, lerp } from './color';
import { createParticle } from './particle';
import type { Particle } from './particle';

export interface Range {
    readonly min: number;
    readonly max: number;
}

export interface EmitterConfig {
    readonly angle: number;
    readonly spread: number;
    readonly speed: Range;
    readonly lifetime: Range;
    readonly originSpreadX: number;
}

export function randomInRange(range: Range, t: number): number {
    return lerp(range.min, range.max, clamp01(t));
}

export function spawnFromEmitter(
    originX: number,
    originY: number,
    emitter: EmitterConfig,
    rand: () => number,
): Particle {
    const x = originX + (rand() - 0.5) * emitter.originSpreadX;
    const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
    const speed = randomInRange(emitter.speed, rand());
    const lifetime = randomInRange(emitter.lifetime, rand());

    return createParticle(x, originY, Math.cos(angle) * speed, Math.sin(angle) * speed, lifetime);
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>
                                    Changement de palette sans recréer à chaque réglage de vent
                                </figcaption>
                                <pre aria-label="Solution changement de preset dans exercise06/Scene.tsx">
                                    <code>{`// Track the active preset id inside the rAF loop so wind sliders never
// rebuild the sprite palette, while switching presets disposes the old one.
if (activePresetId !== preset.id) {
    for (const sprite of palette) {
        sprite.close();
    }

    activePresetId = preset.id;
    palette = createSpritePalette(preset.stops, 16);
    particles = [];
    emitAccumulator = 0;
}

// Inside draw():
context.globalCompositeOperation = preset.blendMode;
const radius = lerp(preset.startRadius, preset.endRadius, t);`}</code>
                                </pre>
                            </figure>
                        </details>
                    </div>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis la section sur les coordonnées polaires dans{' '}
                        <a
                            href="https://natureofcode.com/oscillation/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code</cite>, ch. 3 — <cite>Oscillation</cite>
                        </a>{' '}
                        et le chapitre sur les émetteurs dans{' '}
                        <a
                            href="https://natureofcode.com/particles/"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            ch. 4 — <cite>Particle Systems</cite>
                        </a>
                        .
                    </p>
                    <p>
                        Garde aussi sous la main la fiche{' '}
                        <ClassroomLink to="reference/emitters-and-presets">
                            Cône polaire &amp; préréglages d'effets
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur les radians, l'injection de <code>rand</code> ou un autre
                        effet que tu aimerais modéliser (pluie, neige, confettis) ? Demande-moi : je
                        suis ton professeur.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise06">
                                Exercice 06 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson05">
                                ← Leçon 05 : Sprites doux &amp; palette hors écran
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/emitters-and-presets">
                                Référence : cône polaire &amp; préréglages
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/sprites-and-offscreen">
                                Référence : sprites hors écran
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
