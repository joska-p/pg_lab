import { BlendingDemo } from '../components/BlendingDemo';
import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { Quiz } from '../components/Quiz';

export function Lesson04() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 04 · packages/partickle</p>
                <h1>Couleur de vie &amp; mélange additif</h1>
                <p className="lede">
                    Nos braises montent et ralentissent, mais elles ressemblent encore à des
                    confettis orange tous identiques. Pour obtenir une vraie flamme, chaque
                    particule doit changer de couleur au fil de sa vie et additionner sa lumière à
                    celle de ses voisines.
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
                        À la fin, <code>packages/partickle</code> transforme la gerbe de braises en
                        une flamme lumineuse grâce à un dégradé piloté par <code>lifeFraction</code>{' '}
                        et au mode <code>lighter</code> — deux briques que tu retrouveras à
                        l'identique en WebGL.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point de la leçon 03, tiré de mémoire avant d'ajouter du neuf.</p>
                    <Quiz
                        answer="c"
                        question={
                            <>
                                1. Pourquoi amortir la vitesse avec{' '}
                                <code>Math.exp(-drag * dt)</code> ?
                            </>
                        }
                        options={[
                            {
                                id: 'a',
                                label: <>Pour accélérer les particules quand le pas grandit</>,
                            },
                            {
                                id: 'b',
                                label: <>Pour éviter d'utiliser la gravité dans la boucle</>,
                            },
                            {
                                id: 'c',
                                label: <>Pour garder un facteur positif quel que soit dt</>,
                            },
                        ]}
                        explanation={
                            <>
                                <code>Math.exp(-drag * dt)</code> reste toujours compris entre 0 et
                                1 : la vitesse ne s'inverse jamais et la simulation reste stable,
                                même si <code>dt</code> varie.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="courbes-vie">
                    <h2 id="courbes-vie">Faire évoluer la couleur sur lifeFraction</h2>
                    <p>
                        Nous avons déjà <code>lifeFraction(particle)</code>, un nombre{' '}
                        <code>t</code> qui glisse de <code>0</code> (naissance) à <code>1</code>{' '}
                        (mort). C'est l'axe parfait pour piloter une courbe visuelle : une étincelle
                        naît blanc-jaune très chaude, passe à l'orange vif, puis rougit avant de
                        disparaître.
                    </p>
                    <p>
                        L'outil universel pour passer progressivement d'une valeur <code>a</code> à
                        une valeur <code>b</code> s'appelle l'
                        <strong>interpolation linéaire</strong> (<em>lerp</em>) :
                    </p>
                    <figure className="code-figure">
                        <figcaption>Interpolation linéaire scalaire et couleur RVB</figcaption>
                        <pre aria-label="Code de lerp et lerpRgb">
                            <code>{`export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

export function lerpRgb(from: Rgb, to: Rgb, t: number): Rgb {
    const k = clamp01(t);

    return {
        r: Math.round(lerp(from.r, to.r, k)),
        g: Math.round(lerp(from.g, to.g, k)),
        b: Math.round(lerp(from.b, to.b, k)),
    };
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Avec plusieurs étapes (<code>stops</code>), on découpe <code>[0, 1]</code>{' '}
                        en segments égaux : si on a 3 couleurs (blanc chaud → orange → rouge
                        braise),
                        <code>t ∈ [0, 0.5]</code> interpole entre le blanc et l'orange, et{' '}
                        <code>t ∈ [0.5, 1]</code> entre l'orange et le rouge. Comme{' '}
                        <code>particle.ts</code>, ces fonctions sont purement mathématiques et n'ont
                        aucune dépendance au DOM ou au Canvas.
                    </p>
                </section>

                <section aria-labelledby="additif">
                    <h2 id="additif">Mélange normal vs mélange additif</h2>
                    <p>
                        Par défaut, Canvas 2D dessine en mode <code>source-over</code> : chaque
                        nouveau disque recouvre partiellement ceux qui sont dessous. Quand dix
                        braises se superposent, la zone reste terne — la dixième masque les neuf
                        premières.
                    </p>
                    <p>
                        En passant{' '}
                        <a
                            href="https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <code>context.globalCompositeOperation = 'lighter'</code>
                        </a>
                        , le canvas n'écrase plus les pixels : il <strong>additionne</strong> les
                        canaux rouge, vert et bleu (plafonnés à 255). Là où peu de particules se
                        croisent, la lueur reste rouge ou orange ; au cœur de l'émetteur, les sommes
                        saturent vers le jaune et le blanc incandescent (
                        <a
                            href="https://natureofcode.com/particles/#image-textures-and-additive-blending"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code</cite>, ch. 4, « Additive Blending »
                        </a>
                        ).
                    </p>
                    <div className="callout callout--warm">
                        <p className="callout-title">Deux pièges du mode lighter</p>
                        <p>
                            1. <strong>Fond sombre obligatoire</strong> : sur un fond blanc (255,
                            255, 255), additionner de la lumière donne toujours du blanc — on ne
                            voit rien. Il faut effacer le canvas avec un fond sombre avant d'activer{' '}
                            <code>lighter</code>.
                            <br />
                            2. <strong>Restaurer le mode</strong> : remets{' '}
                            <code>context.globalCompositeOperation = 'source-over'</code> à la fin
                            de <code>draw()</code>, sinon le fond sombre de l'image suivante serait
                            lui aussi additionné !
                        </p>
                    </div>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Observer la différence en direct</h2>
                    <p>
                        Bascule entre <code>source-over</code> et <code>lighter</code>, puis active
                        ou coupe le dégradé de vie pour voir ce que chaque brique apporte.
                    </p>
                    <BlendingDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                2. Pourquoi un fond blanc rend-il le mélange <code>lighter</code>{' '}
                                invisible ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Car les canaux sont déjà saturés au maximum</> },
                            { id: 'b', label: <>Car le canvas ignore alpha en mode additif</> },
                            { id: 'c', label: <>Car la gravité inverse les couleurs claires</> },
                        ]}
                        explanation={
                            <>
                                Sur du blanc <code>(255, 255, 255)</code>, toute addition de lumière
                                reste plafonnée à <code>255</code> : la particule ne se distingue
                                pas du fond.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise04">Exercice 04</ExerciseLink> dans
                        le sélecteur de scénario. Le squelette est prêt dans{' '}
                        <code>src/scenarios/exercise04/</code>.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Ajouter le module pur</strong>
                            <span>
                                Crée <code>src/core/color.ts</code> avec <code>Rgb</code>,{' '}
                                <code>clamp01</code>, <code>lerp</code>, <code>lerpRgb</code>,{' '}
                                <code>sampleGradient</code> et <code>rgbToCss</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Petite retouche dans particle.ts</strong>
                            <span>
                                Dans <code>stepParticle</code> de <code>src/core/particle.ts</code>,
                                pense à amortir aussi <code>vx</code> (
                                <code>vx = vx * damping</code>) pour que la traînée freine
                                horizontalement.
                            </span>
                        </li>
                        <li>
                            <strong>Rendre la flamme dans exercise04/Scene.tsx</strong>
                            <span>
                                Remplis le fond en sombre (<code>#12100e</code>), active{' '}
                                <code>globalCompositeOperation = 'lighter'</code>, calcule la
                                couleur avec <code>sampleGradient(FIRE_STOPS, t)</code>, puis
                                restaure <code>'source-over'</code>.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <figure className="code-figure">
                                <figcaption>src/core/color.ts</figcaption>
                                <pre aria-label="Solution src/core/color.ts">
                                    <code>{`export interface Rgb {
    readonly r: number;
    readonly g: number;
    readonly b: number;
}

export function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

export function lerpRgb(from: Rgb, to: Rgb, t: number): Rgb {
    const k = clamp01(t);

    return {
        r: Math.round(lerp(from.r, to.r, k)),
        g: Math.round(lerp(from.g, to.g, k)),
        b: Math.round(lerp(from.b, to.b, k)),
    };
}

const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export function sampleGradient(stops: readonly Rgb[], t: number): Rgb {
    const first = stops[0];

    if (first === undefined) {
        return WHITE;
    }

    if (stops.length === 1) {
        return first;
    }

    const scaled = clamp01(t) * (stops.length - 1);
    const index = Math.min(Math.floor(scaled), stops.length - 2);
    const from = stops[index] ?? first;
    const to = stops[index + 1] ?? from;

    return lerpRgb(from, to, scaled - index);
}

export function rgbToCss(color: Rgb, alpha = 1): string {
    return \`rgba(\${color.r}, \${color.g}, \${color.b}, \${clamp01(alpha)})\`;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>
                                    draw() dans src/scenarios/exercise04/Scene.tsx
                                </figcaption>
                                <pre aria-label="Solution draw() dans exercise04/Scene.tsx">
                                    <code>{`const FIRE_STOPS: readonly Rgb[] = [
    { r: 255, g: 244, b: 190 },
    { r: 255, g: 138, b: 28 },
    { r: 189, g: 40, b: 16 },
];

const draw = (current: readonly Particle[]) => {
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = '#12100e';
    context.fillRect(0, 0, width, height);

    context.globalCompositeOperation = 'lighter';

    for (const particle of current) {
        const t = lifeFraction(particle);
        const alpha = (1 - t) * 0.55;
        const radius = 3 + 7 * (1 - t);
        const color = sampleGradient(FIRE_STOPS, t);

        context.fillStyle = rgbToCss(color, alpha);
        context.beginPath();
        context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
        context.fill();
    }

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
                        Lis la fin du chapitre 4 de <cite>The Nature of Code</cite> (Daniel
                        Shiffman),{' '}
                        <a
                            href="https://natureofcode.com/particles/#image-textures-and-additive-blending"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            « Image Textures and Additive Blending »
                        </a>{' '}
                        : il y montre exactement le passage du rendu normal au rendu additif sur des
                        particules de feu.
                    </p>
                    <p>
                        Tu peux aussi consulter{' '}
                        <a
                            href="https://learnopengl.com/In-Practice/2D-Game/Particles"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            LearnOpenGL — <cite>Particles</cite>
                        </a>{' '}
                        (qui utilise <code>GL_SRC_ALPHA, GL_ONE</code>, l'équivalent WebGL de{' '}
                        <code>'lighter'</code>) et la fiche{' '}
                        <ClassroomLink to="reference/color-and-blending">
                            Couleur &amp; mélange
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Un doute sur l'interpolation entre plusieurs stops, sur le rendu additif ou
                        sur <code>vx * damping</code> ? Demande-moi : je suis ton professeur, on
                        regarde ça ensemble.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise04">
                                Exercice 04 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson05">
                                Suite : Leçon 05 — Sprites doux &amp; palette hors écran →
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson03">
                                ← Leçon 03 : La traînée freine la vitesse
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/color-and-blending">
                                Référence : couleur &amp; mélange
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/forces-and-drag">
                                Référence : forces &amp; traînée
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
