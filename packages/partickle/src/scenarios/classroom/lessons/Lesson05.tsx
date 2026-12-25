import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { Quiz } from '../components/Quiz';
import { SpriteDemo } from '../components/SpriteDemo';

export function Lesson05() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 05 · packages/partickle</p>
                <h1>Sprites doux &amp; palette hors écran</h1>
                <p className="lede">
                    Nos particules brillent et changent de couleur, mais leurs bords restent
                    tranchés comme des pastilles de néon. En pré-calculant quelques halos radiaux
                    sur un canvas hors écran, la flamme devient organique — et chaque particule
                    coûte un seul <code>drawImage</code>.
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
                        À la fin, <code>packages/partickle</code> remplace <code>arc()</code> par
                        une palette de sprites radiaux mise en cache une seule fois et utilise une
                        enveloppe d'opacité douce <code>sin(t · π)</code>. Tu auras exactement le
                        modèle mental des <em>point sprites</em> en WebGL.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point clé de la leçon 04, tiré de mémoire avant de continuer.</p>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                1. Quelle opération effectue le mode <code>lighter</code> sur deux
                                pixels superposés ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Il remplace simplement le pixel initial</> },
                            { id: 'b', label: <>Il additionne les trois composantes RVB</> },
                            { id: 'c', label: <>Il multiplie la teinte par transparence</> },
                        ]}
                        explanation={
                            <>
                                En mode <code>lighter</code>, Canvas 2D additionne les canaux rouge,
                                vert et bleu des pixels (plafonnés à 255) : les chevauchements
                                deviennent plus lumineux.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pourquoi-sprites">
                    <h2 id="pourquoi-sprites">
                        Pourquoi éviter arc() et createRadialGradient en boucle
                    </h2>
                    <p>
                        Dans l'exercice 04, chaque particule trace un chemin vectoriel (
                        <code>beginPath</code>, <code>arc</code>, <code>fill</code>) et fabrique une
                        chaîne CSS <code>rgba(...)</code>. Le résultat a deux limites :
                    </p>
                    <ul>
                        <li>
                            <strong>Bord dur</strong> : un disque plein passe brutalement de 100 % à
                            0 % d'opacité. Même empilés en <code>lighter</code>, on distingue des
                            cercles.
                        </li>
                        <li>
                            <strong>Piège du dégradé par particule</strong> : appeler{' '}
                            <code>context.createRadialGradient(...)</code> pour chaque particule à
                            chaque image résout le bord dur, mais oblige le moteur graphique à
                            allouer et recalculer des centaines de dégradés identiques 60 fois par
                            seconde.
                        </li>
                    </ul>
                    <p>
                        La recommandation officielle de{' '}
                        <a
                            href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas#pre-render_similar_primitives_or_repeating_objects_on_an_offscreen_canvas"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            MDN — <cite>Optimizing canvas</cite>
                        </a>{' '}
                        est simple : dessiner la forme une seule fois sur un canvas hors écran (non
                        attaché au DOM), puis la recopier rapidement avec <code>drawImage()</code>.
                    </p>
                </section>

                <section aria-labelledby="palette-cache">
                    <h2 id="palette-cache">
                        Une palette pré-calculée pour garder la courbe de couleur
                    </h2>
                    <p>
                        Contrairement à p5.js (<code>tint()</code>) ou WebGL (multiplication dans le
                        shader), Canvas 2D ne sait pas teinter un sprite blanc à coût nul lors du{' '}
                        <code>drawImage()</code>. L'astuce consiste à pré-calculer un petit tableau
                        de <strong>16 sprites</strong> répartis le long de{' '}
                        <code>sampleGradient(FIRE_STOPS, t)</code> :
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Index pur + génération unique de la palette hors écran
                        </figcaption>
                        <pre aria-label="Code paletteIndex et createSpritePalette">
                            <code>{`// Dans src/core/color.ts (pur, zéro DOM)
export function paletteIndex(t: number, size: number): number {
    if (size <= 1) {
        return 0;
    }

    return Math.min(size - 1, Math.floor(clamp01(t) * size));
}

// Dans la coquille (ex. src/scenarios/exercise05/sprite.ts)
export function createRadialSprite(color: Rgb, size = 64): HTMLCanvasElement {
    const offscreen = document.createElement('canvas');

    offscreen.width = size;
    offscreen.height = size;

    const ctx = offscreen.getContext('2d');

    if (ctx === null) {
        return offscreen;
    }

    const half = size * 0.5;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

    gradient.addColorStop(0, rgbToCss(color, 1));
    gradient.addColorStop(0.35, rgbToCss(color, 0.55));
    gradient.addColorStop(0.75, rgbToCss(color, 0.12));
    gradient.addColorStop(1, rgbToCss(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    return offscreen;
}

export function createSpritePalette(stops: readonly Rgb[], steps = 16): HTMLCanvasElement[] {
    return Array.from({ length: steps }, (_, i) => {
        const t = steps <= 1 ? 0 : i / (steps - 1);

        return createRadialSprite(sampleGradient(stops, t));
    });
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        L'œil humain ne perçoit pas la quantification sur 16 nuances dans un nuage
                        additif en mouvement, et la boucle de rendu ne fait plus que deux opérations
                        : régler <code>context.globalAlpha</code> et appeler{' '}
                        <code>context.drawImage(sprite, x - r, y - r, r * 2, r * 2)</code>.
                    </p>
                </section>

                <section aria-labelledby="enveloppe">
                    <h2 id="enveloppe">L'enveloppe d'opacité : sin(t · π)</h2>
                    <p>
                        Avec <code>alpha = 1 - t</code>, chaque particule naît brusquement à son
                        opacité maximale (<code>t = 0</code>), ce qui crée une ligne d'apparition
                        dure à la base de la flamme. En remplaçant <code>1 - t</code> par{' '}
                        <code>Math.sin(t * Math.PI)</code>, l'opacité part de <code>0</code>,
                        culmine à <code>1</code> à mi-vie (<code>t = 0.5</code>), puis s'éteint en
                        douceur à <code>0</code>.
                    </p>
                    <div className="callout callout--warm">
                        <p className="callout-title">Piège à éviter : globalAlpha</p>
                        <p>
                            Comme <code>globalCompositeOperation</code>,{' '}
                            <code>context.globalAlpha</code> persiste d'une image à la suivante.
                            Remets-le toujours à <code>1</code> avant d'effacer le fond, sinon
                            chaque frame ne recouvre que partiellement la précédente et laisse des
                            traînées fantômes involontaires.
                        </p>
                    </div>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Comparer en direct</h2>
                    <p>
                        Clique sur le bouton <strong>Rendu</strong> pour alterner entre les disques
                        nets, un sprite blanc unique et la palette de 16 sprites. Teste aussi{' '}
                        <strong>Opacité</strong> pour voir l'effet de <code>sin(t·π)</code> à la
                        base du foyer.
                    </p>
                    <SpriteDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="c"
                        question={
                            <>
                                2. Pourquoi pré-calculer une palette de sprites hors écran au lieu
                                d'appeler <code>createRadialGradient</code> dans la boucle ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Pour inverser chaque vitesse calculée</> },
                            { id: 'b', label: <>Pour supprimer chaque force appliquée</> },
                            { id: 'c', label: <>Pour remplacer chaque dégradé coûteux</> },
                        ]}
                        explanation={
                            <>
                                Les dégradés sont créés une seule fois au démarrage sur des canvas
                                hors écran. Chaque frame se résume ensuite à des appels{' '}
                                <code>drawImage</code> très rapides.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise05">Exercice 05</ExerciseLink> dans
                        le sélecteur de scénario. Le squelette est prêt dans{' '}
                        <code>src/scenarios/exercise05/</code>.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Ajouter l'index pur</strong>
                            <span>
                                Ajoute <code>paletteIndex(t, size)</code> dans{' '}
                                <code>src/core/color.ts</code> (toujours sans DOM).
                            </span>
                        </li>
                        <li>
                            <strong>Créer la palette hors écran</strong>
                            <span>
                                Crée <code>src/scenarios/exercise05/sprite.ts</code> avec{' '}
                                <code>createRadialSprite</code> et <code>createSpritePalette</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Dessiner avec drawImage</strong>
                            <span>
                                Dans <code>src/scenarios/exercise05/Scene.tsx</code>, construis la
                                palette une fois au montage du <code>useEffect</code>, puis dessine
                                chaque particule avec <code>globalAlpha = sin(t·π) * 0.45</code> et{' '}
                                <code>drawImage</code>. N'oublie pas de restaurer{' '}
                                <code>globalAlpha = 1</code> et <code>'source-over'</code>.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <figure className="code-figure">
                                <figcaption>src/core/color.ts (ajout)</figcaption>
                                <pre aria-label="Solution paletteIndex">
                                    <code>{`export function paletteIndex(t: number, size: number): number {
    if (size <= 1) {
        return 0;
    }

    return Math.min(size - 1, Math.floor(clamp01(t) * size));
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>
                                    draw() dans src/scenarios/exercise05/Scene.tsx
                                </figcaption>
                                <pre aria-label="Solution draw() dans exercise05/Scene.tsx">
                                    <code>{`const palette = createSpritePalette(FIRE_STOPS, 16);

const draw = (current: readonly Particle[]) => {
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, width, height);

    context.globalCompositeOperation = 'lighter';

    for (const particle of current) {
        const t = lifeFraction(particle);
        const alpha = Math.sin(t * Math.PI) * 0.45;
        const radius = 10 + 18 * (0.4 + 0.6 * (1 - t));
        const sprite = palette[paletteIndex(t, palette.length)];

        if (sprite === undefined) {
            continue;
        }

        context.globalAlpha = alpha;
        context.drawImage(
            sprite,
            particle.x - radius,
            particle.y - radius,
            radius * 2,
            radius * 2,
        );
    }

    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
};`}</code>
                                </pre>
                            </figure>
                        </details>
                    </div>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis la section{' '}
                        <a
                            href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas#pre-render_similar_primitives_or_repeating_objects_on_an_offscreen_canvas"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            « Pre-render similar primitives or repeating objects on an offscreen
                            canvas »
                        </a>{' '}
                        dans MDN (<cite>Optimizing canvas</cite>) : c'est exactement le principe que
                        nous appliquons ici.
                    </p>
                    <p>
                        Tu peux compléter avec{' '}
                        <a
                            href="https://natureofcode.com/particles/#image-textures-and-additive-blending"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code</cite>, ch. 4 — « Image Textures and Additive
                            Blending »
                        </a>{' '}
                        et la fiche{' '}
                        <ClassroomLink to="reference/sprites-and-offscreen">
                            Sprites hors écran &amp; enveloppes
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur le cache de sprites, la taille optimale (64 px vs 128 px)
                        ou la différence avec WebGL ? Demande-moi : je suis ton professeur, on
                        creuse ensemble.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise05">
                                Exercice 05 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson04">
                                ← Leçon 04 : Couleur de vie &amp; mélange additif
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/sprites-and-offscreen">
                                Référence : sprites hors écran
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/color-and-blending">
                                Référence : couleur &amp; mélange
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
