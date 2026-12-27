import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { Quiz } from '../components/Quiz';
import { TrailDemo } from '../components/TrailDemo';

export function Lesson11() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 11 · packages/partickle</p>
                <h1>Traînées lumineuses : la mémoire de l'écran</h1>
                <p className="lede">
                    Chaque frame efface le canvas et redessine des particules sans passé. Pour
                    obtenir des traînées, on arrête d'effacer : on fond l'image précédente vers le
                    fond avec la même exponentielle que la traînée des vitesses. En Canvas 2D c'est
                    un alpha de remplissage ; en WebGL c'est une cible de rendu en ping-pong. Et
                    pour voir ce qui se passe vraiment, on ajoute un HUD de debug piloté par des
                    statistiques émises à 4 Hz.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 8 min</li>
                    <li>Pratique ≈ 40 min</li>
                    <li>Rendu &amp; observabilité</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>PresetDefinition</code> accepte une persistance{' '}
                        <code>trail</code> en secondes, <code>render/trailTarget.ts</code> encapsule
                        le fondu et le ping-pong de framebuffers WebGL, le contrat{' '}
                        <code>ParticleRenderer.draw</code> reçoit <code>dt</code> et{' '}
                        <code>trail</code>, le hook émet des <code>ParticleStats</code> vers un{' '}
                        <strong>DebugOverlay</strong>, et <code>exercise11</code> montre des
                        traînées réglables en direct sur <strong>Nébuleuse</strong> et{' '}
                        <strong>Brasier</strong>.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>
                        Un point clé de la leçon 03, appliqué cette fois aux pixels plutôt qu'aux
                        vitesses.
                    </p>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                1. Pour une persistance <code>τ</code>, quel facteur de fondu donne
                                le même résultat quel que soit le découpage en frames ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <code>exp(−dt / τ)</code> },
                            { id: 'b', label: <code>1 − dt · τ</code> },
                            { id: 'c', label: <code>dt / (dt + τ)</code> },
                        ]}
                        explanation={
                            <>
                                L'exponentielle est multiplicative :{' '}
                                <code>exp(−dt₁/τ) · exp(−dt₂/τ) = exp(−(dt₁+dt₂)/τ)</code>. Deux
                                frames de 8 ms ou une frame de 16 ms laissent exactement la même
                                intensité résiduelle. C'est déjà la formule de la traînée{' '}
                                <code>v *= exp(−drag · dt)</code>.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="memoire">
                    <h2 id="memoire">Effacer, c'est oublier</h2>
                    <p>
                        Depuis la leçon 01, chaque frame commence par <code>clearRect</code> ou{' '}
                        <code>gl.clear</code> avec la couleur du fond. Le résultat est propre, mais
                        l'image précédente est jetée : une particule rapide laisse au mieux un
                        disque flou, jamais une trajectoire. Pour une traînée, il faut{' '}
                        <strong>conserver</strong> l'image précédente et la faire décroître
                        doucement vers le fond :
                    </p>
                    <div className="formula" aria-label="Fondu exponentiel de l'image précédente">
                        <div>
                            <span className="comment">
                                &#47;&#47; τ en secondes ; τ = 0 désactive les traînées
                            </span>
                        </div>
                        <div>fade ← exp(−dt / τ)</div>
                        <div>image ← fond · (1 − fade) + image_précédente · fade</div>
                    </div>
                    <p>
                        En Canvas 2D, ce mélange est exactement ce que fait <code>fillRect</code>{' '}
                        avec la couleur du fond et un alpha de <code>1 − fade</code> en mode{' '}
                        <code>source-over</code> : l'ancien pixel est recouvert du nouveau à hauteur
                        de <code>1 − fade</code>. Il suffit de remplacer le remplissage opaque par
                        ce remplissage translucide, puis de dessiner les particules avec le mode de
                        fusion du preset.
                    </p>
                    <p>
                        La persistance est une propriété visuelle de l'effet, pas une force : elle
                        se range donc avec <code>stops</code> et <code>blendMode</code> dans{' '}
                        <code>PresetDefinition</code>, avec une surcharge continue dans{' '}
                        <code>ParticleOverrides</code> pour un curseur en direct.
                    </p>
                    <figure className="code-figure">
                        <figcaption>render/trailTarget.ts — la formule partagée</figcaption>
                        <pre aria-label="trailFade">
                            <code>{`export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}

// Canvas 2D : alpha de fond = 1 - fade
context.globalCompositeOperation = 'source-over';
context.globalAlpha = 1;
context.fillStyle = rgbToCss(background, 1 - fade);
context.fillRect(0, 0, width, height);`}</code>
                        </pre>
                    </figure>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Vois la persistance en direct</h2>
                    <p>
                        Le canvas ci-dessous dessine chaque frame son fond avec l'alpha{' '}
                        <code>1 − fade</code>. À gauche, τ = 0 : le fond est opaque et les traînées
                        disparaissent. Plus tu montes τ, plus l'image précédente reste collée au
                        fond. Le petit HUD de la démo montre déjà les mêmes mesures que le futur{' '}
                        <code>DebugOverlay</code>.
                    </p>
                    <TrailDemo />
                </section>

                <section aria-labelledby="webgl">
                    <h2 id="webgl">WebGL : dessiner dans une texture au lieu du canvas</h2>
                    <p>
                        En WebGL, le framebuffer par défaut (celui du canvas) est effacé ou écrasé à
                        chaque frame ; il n'y a pas d'équivalent direct au <code>fillRect</code>{' '}
                        translucide. La solution standard est de rendre dans une{' '}
                        <strong>texture hors écran</strong> attachée à un framebuffer (FBO), puis de
                        copier cette texture vers l'écran. Comme un shader ne peut pas lire et
                        écrire la même texture dans un même passage, on en garde deux et on les
                        échange à chaque frame : c'est le <strong>ping-pong</strong>.
                    </p>
                    <ol>
                        <li>
                            <strong>begin(fade, fond)</strong> : lier le FBO <em>write</em>, régler
                            le viewport sur les pixels réels, et dessiner un quad plein écran qui
                            lit la texture <em>read</em> et écrit{' '}
                            <code>mix(fond, précédent, fade)</code>.
                        </li>
                        <li>
                            <strong>particules</strong> : dessiner la population dans le FBO{' '}
                            <em>write</em> toujours lié, avec le mélange habituel (additif ou
                            source-over).
                        </li>
                        <li>
                            <strong>present()</strong> : lier le framebuffer par défaut, dessiner un
                            quad plein écran qui copie la texture <em>write</em>, puis échanger{' '}
                            <em>read</em> et <em>write</em>.
                        </li>
                    </ol>
                    <p>
                        Sur la première frame (et après chaque redimensionnement), force{' '}
                        <code>fade = 0</code> : sans ça, tu mélangerais le fond avec une texture non
                        initialisée. Et règle <code>gl.viewport</code> à chaque changement de cible,
                        sinon le quad de fondu ou les particules seront dessinés dans la mauvaise
                        zone — c'est le piège classique rappelé par{' '}
                        <a
                            href="https://webglfundamentals.org/webgl/lessons/webgl-render-to-texture.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL Fundamentals — Render to a Texture</cite>
                        </a>
                        .
                    </p>
                    <div className="callout callout--warm">
                        <p className="callout-title">
                            Pas <code>preserveDrawingBuffer</code>
                        </p>
                        <p>
                            On pourrait être tenté de conserver le canvas avec{' '}
                            <code>preserveDrawingBuffer: true</code>, mais c'est coûteux et on ne
                            peut toujours pas relire le framebuffer par défaut dans un shader. Le
                            FBO en ping-pong est la voie propre ;{' '}
                            <a
                                href="https://webglfundamentals.org/webgl/lessons/webgl-tips.html"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>WebGL Fundamentals — Tips</cite>
                            </a>{' '}
                            détaille le sujet.
                        </p>
                    </div>
                    <p>
                        Les deux chemins WebGL de partickle (le renderer CPU{' '}
                        <code>webglRenderer.ts</code> et le moteur GPU{' '}
                        <code>gpuParticleEngine.ts</code>) peuvent partager la même cible{' '}
                        <code>TrailTarget</code> : <code>resize</code>, <code>begin</code>,{' '}
                        <code>present</code>, <code>dispose</code>.
                    </p>
                </section>

                <section aria-labelledby="contrat">
                    <h2 id="contrat">Le contrat de rendu s'élargit</h2>
                    <p>
                        Pour calculer <code>fade</code>, le renderer a besoin de <code>dt</code> et
                        de <code>trail</code>. Le contrat <code>ParticleRenderer.draw</code> devient
                        donc <code>draw(particles, dt, trail)</code>. Côté noyau,{' '}
                        <code>resolveParticleFields</code> résout <code>trail</code> comme les
                        autres champs, et <code>ParticleSystem.advance</code> renvoie les champs
                        résolus pour que le moteur CPU transmette le <code>trail</code> au rendu
                        sans re-résoudre les overrides.
                    </p>
                    <figure className="code-figure">
                        <figcaption>core/preset.ts — la persistance comme champ résolu</figcaption>
                        <pre aria-label="Résolution de trail dans le preset">
                            <code>{`export interface PresetDefinition<TId extends string = string> {
    // ... champs existants
    readonly trail?: number;
}

export interface ParticleOverrides {
    // ... champs existants
    readonly trail?: number;
    readonly pointer?: Point | null;
}

export interface ResolvedParticleFields {
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly field: ForceField;
    readonly trail: number;
}

// resolveParticleFields(...)
trail: overrides.trail ?? preset.trail ?? 0,`}</code>
                        </pre>
                    </figure>
                    <p>
                        Côté moteur GPU, <code>advance</code> garde déjà <code>dt</code> et les
                        champs résolus : il mémorise <code>lastDt</code>, <code>lastTrail</code> et
                        la dernière <code>emitRate</code> résolue pour les statistiques. Côté moteur
                        CPU, <code>advance</code> reçoit les champs résolus renvoyés par le système
                        et les transmet à <code>renderer.draw</code>.
                    </p>
                </section>

                <section aria-labelledby="debug">
                    <h2 id="debug">Un HUD de debug qui dit des choses utiles</h2>
                    <p>
                        Un compteur de FPS seul ne suffit pas. Un bon overlay répond à des questions
                        concrètes : quelle taille de canvas est réellement rendue (CSS × DPR) ? Quel
                        moteur et quel renderer tournent ? Combien de particules sont simulées ? La
                        traînée est-elle active ? Où est le pointeur ? Le HUD affiche ces mesures et
                        se met à jour à <strong>4 Hz</strong> seulement : le hook accumule les
                        frames sur une fenêtre de 250 ms, puis appelle <code>onStats</code> via{' '}
                        <code>useEffectEvent</code>. Pas de re-render React à chaque frame.
                    </p>
                    <p>
                        Deux avertissements d'honnêteté : <code>fps</code> et <code>frame</code>{' '}
                        mesurent la cadence de <code>requestAnimationFrame</code>, pas le temps GPU
                        réel (un GPU saturé peut faire décrocher le rAF, mais le détail se lit dans
                        les DevTools). Et côté moteur GPU, le nombre de particules « vivantes »
                        affiché est une estimation <code>emitRate × durée de vie moyenne</code> :
                        l'état réel vit dans les buffers GPU et on ne le relit pas au CPU à chaque
                        frame.
                    </p>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                2. Pourquoi le hook n'émet-il les statistiques que toutes les 250 ms
                                au lieu de chaque frame ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Pour laisser le GPU finir ses calculs</> },
                            { id: 'b', label: <>Pour éviter un rendu React à chaque frame</> },
                            { id: 'c', label: <>Parce que requestAnimationFrame s'arrête</> },
                        ]}
                        explanation={
                            <>
                                Mettre à jour un état React 60 fois par seconde relance des rendus
                                et peut faire chuter le framerate qu'on essaie justement de mesurer.
                                Une fenêtre de 250 ms lisse déjà la mesure et garde l'overlay
                                lisible.
                            </>
                        }
                    />
                    <p>
                        L'overlay est un petit composant réutilisable <code>DebugOverlay</code> qui
                        reçoit <code>stats</code> ; la scène le place en position absolue au-dessus
                        du canvas dans un conteneur <code>position: relative</code>, avec{' '}
                        <code>pointer-events: none</code> pour continuer à interagir avec le canvas.
                    </p>
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise11">Exercice 11</ExerciseLink> dans
                        la barre de scénarios. Le point de départ compile : preset{' '}
                        <strong>Nébuleuse</strong>, vent et champ de forces fonctionnent sur le
                        moteur GPU, et les contrôles <strong>Traînée</strong>,{' '}
                        <strong>Moteur</strong> et <strong>Rendu</strong> sont présents mais pas
                        encore branchés. Ta pratique se fait dans <code>exercise11/lib/</code> ; une
                        fois que tout marche, on promeut les changements dans <code>src/</code>{' '}
                        partagé.
                    </p>
                    <ol>
                        <li>
                            <strong>Ajouter la persistance au noyau</strong>
                            <span>
                                Dans <code>core/preset.ts</code>, ajoute <code>trail?: number</code>{' '}
                                à <code>PresetDefinition</code> et <code>ParticleOverrides</code>,{' '}
                                <code>trail: number</code> à <code>ResolvedParticleFields</code>, et
                                résous <code>overrides.trail ?? preset.trail ?? 0</code> dans{' '}
                                <code>resolveParticleFields</code>. Fais renvoyer les champs résolus
                                par <code>ParticleSystem.advance</code> dans{' '}
                                <code>runtime/particleSystem.ts</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Créer la cible de traînée WebGL</strong>
                            <span>
                                Crée <code>render/trailTarget.ts</code> : exporte{' '}
                                <code>trailFade</code> et <code>createTrailTarget(gl)</code> avec{' '}
                                <code>resize</code>, <code>begin</code>, <code>present</code>,{' '}
                                <code>dispose</code>. Deux textures RGBA8 + deux framebuffers, un
                                shader plein écran qui fait <code>mix(fond, précédent, fade)</code>,
                                échange des deux cibles dans <code>present</code>,{' '}
                                <code>fade = 0</code> sur la première frame et après un resize.
                            </span>
                        </li>
                        <li>
                            <strong>Brancher Canvas 2D et le moteur CPU</strong>
                            <span>
                                Change <code>ParticleRenderer.draw</code> en{' '}
                                <code>draw(particles, dt, trail)</code>. Dans{' '}
                                <code>canvas2DRenderer.ts</code>, calcule{' '}
                                <code>fade = trailFade(dt, trail)</code> et remplace le{' '}
                                <code>fillRect</code> opaque par un fond{' '}
                                <code>rgba(..., 1 − fade)</code>. Dans{' '}
                                <code>cpuParticleEngine.ts</code>, mémorise le <code>dt</code> et le{' '}
                                <code>trail</code> résolu reçus de <code>system.advance</code>,
                                passe les au rendu, et ajoute <code>getStats</code> (particules
                                vivantes exactes, pas de pool fixe).
                            </span>
                        </li>
                        <li>
                            <strong>Brancher les deux chemins WebGL et les stats</strong>
                            <span>
                                Ajoute <code>EngineStats</code> et <code>getStats()</code> à{' '}
                                <code>ParticleEngine</code>. Dans <code>webglRenderer.ts</code>,
                                crée un <code>TrailTarget</code>, appelle <code>resize</code>/
                                <code>begin</code> avant de dessiner les particules et{' '}
                                <code>present</code> après (et <code>dispose</code> dans{' '}
                                <code>dispose</code>). Retire le <code>clearColor</code>/
                                <code>clear</code> du fond dans les deux <code>draw</code> WebGL :
                                c'est <code>begin</code> qui écrit désormais le fond. Dans{' '}
                                <code>gpuParticleEngine.ts</code>, fais de même dans{' '}
                                <code>draw</code> avec le <code>lastDt</code>/<code>lastTrail</code>{' '}
                                de <code>advance</code>, et renvoie dans <code>getStats</code> une
                                estimation des particules vivantes + la capacité du pool.
                            </span>
                        </li>
                        <li>
                            <strong>Émettre les statistiques depuis le hook</strong>
                            <span>
                                Ajoute <code>onStats?: (stats: ParticleStats) =&gt; void</code> et
                                le type <code>ParticleStats</code> à{' '}
                                <code>useParticleCanvas.ts</code>. Toutes les 250 ms, calcule fps,
                                frame ms, dimensions CSS/pixels, DPR, moteur, renderer, preset,
                                trail, particules/pool et pointeur, puis appelle{' '}
                                <code>onStats</code> via un <code>useEffectEvent</code>. Ici le
                                renderer affiché est <code>webgl</code> quand le moteur est GPU.
                            </span>
                        </li>
                        <li>
                            <strong>Afficher l'overlay et câbler la scène</strong>
                            <span>
                                Crée <code>react/DebugOverlay.tsx</code> (panneau absolu, police
                                monospace, <code>pointer-events: none</code>). Dans{' '}
                                <code>exercise11/Scene.tsx</code>, lis <code>useTrail()</code>,{' '}
                                <code>useEngine()</code>, <code>useRenderer()</code>, passe{' '}
                                <code>trail</code> dans <code>overrides</code>, <code>onStats</code>{' '}
                                et une <code>key</code> unique par couple moteur/renderer sur le
                                canvas. Ajoute des valeurs <code>trail</code> dans{' '}
                                <code>presets.ts</code> (par exemple 0,42 s pour Nébuleuse, 0,28 s
                                pour Feu, 0,55 s pour Étincelles) puis vérifie dans le navigateur.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <p>
                                Les fichiers <code>core/preset.ts</code>,{' '}
                                <code>runtime/particleSystem.ts</code>, <code>renderer.ts</code> et{' '}
                                <code>canvas2DRenderer.ts</code> sont directs à partir des
                                consignes. Voici les morceaux qui méritent d'être vus en entier.
                            </p>
                            <figure className="code-figure">
                                <figcaption>
                                    render/trailTarget.ts — cible de traînée ping-pong
                                </figcaption>
                                <pre aria-label="Solution trailTarget.ts">
                                    <code>{`import type { Rgb } from '../core/color';

export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}

export interface TrailTarget {
    resize: (pixelWidth: number, pixelHeight: number) => void;
    begin: (fade: number, background: Rgb) => void;
    present: () => void;
    dispose: () => void;
}

const VERTEX = \`#version 300 es
precision highp float;
in vec2 a_position;
out vec2 v_uv;
void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
}\`;

const FRAGMENT = \`#version 300 es
precision mediump float;
uniform sampler2D u_texture;
uniform vec3 u_background;
uniform float u_fade;
in vec2 v_uv;
out vec4 fragColor;
void main() {
    vec3 previous = texture(u_texture, v_uv).rgb;
    fragColor = vec4(mix(u_background, previous, u_fade), 1.0);
}\`;

export function createTrailTarget(gl: WebGL2RenderingContext): TrailTarget {
    const compile = (type: number, source: string) => {
        const shader = gl.createShader(type);
        if (shader === null) throw new Error("Can't create WebGL shader");
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(gl.getShaderInfoLog(shader) ?? 'shader error');
        }
        return shader;
    };
    const program = gl.createProgram();
    if (program === null) throw new Error("Can't create WebGL program");
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) ?? 'link error');
    }

    const buffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    if (buffer === null || vao === null) throw new Error("Can't create WebGL quad");
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const makeTarget = () => {
        const texture = gl.createTexture();
        const framebuffer = gl.createFramebuffer();
        if (texture === null || framebuffer === null) throw new Error("Can't create WebGL target");
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return { texture, framebuffer };
    };
    let read = makeTarget();
    let write = makeTarget();

    const textureLocation = gl.getUniformLocation(program, 'u_texture');
    const backgroundLocation = gl.getUniformLocation(program, 'u_background');
    const fadeLocation = gl.getUniformLocation(program, 'u_fade');
    let width = 0;
    let height = 0;
    let firstFrame = true;
    let disposed = false;

    const drawQuad = (
        texture: WebGLTexture,
        fade: number,
        background: [number, number, number],
    ) => {
        gl.useProgram(program);
        gl.disable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(textureLocation, 0);
        gl.uniform3f(backgroundLocation, background[0], background[1], background[2]);
        gl.uniform1f(fadeLocation, fade);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindVertexArray(null);
    };

    return {
        resize(pixelWidth, pixelHeight) {
            if (pixelWidth === width && pixelHeight === height) return;
            width = pixelWidth;
            height = pixelHeight;
            firstFrame = true;
            for (const target of [read, write]) {
                gl.bindTexture(gl.TEXTURE_2D, target.texture);
                gl.texImage2D(
                    gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0,
                    gl.RGBA, gl.UNSIGNED_BYTE, null,
                );
                gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
                gl.framebufferTexture2D(
                    gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0,
                    gl.TEXTURE_2D, target.texture, 0,
                );
            }
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.bindTexture(gl.TEXTURE_2D, null);
        },
        begin(fade, background) {
            if (width === 0 || height === 0 || disposed) return;
            gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);
            gl.viewport(0, 0, width, height);
            drawQuad(
                read.texture,
                firstFrame ? 0 : Math.max(0, Math.min(1, fade)),
                [background.r / 255, background.g / 255, background.b / 255],
            );
            firstFrame = false;
        },
        present() {
            if (width === 0 || height === 0 || disposed) return;
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, width, height);
            drawQuad(write.texture, 1, [0, 0, 0]);
            const previous = read;
            read = write;
            write = previous;
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            for (const target of [read, write]) {
                gl.deleteTexture(target.texture);
                gl.deleteFramebuffer(target.framebuffer);
            }
            gl.deleteBuffer(buffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program);
        },
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>
                                    render/webglRenderer.ts — intégration dans draw
                                </figcaption>
                                <pre aria-label="Solution webglRenderer trail">
                                    <code>{`const trailTarget = createTrailTarget(gl);

// resize()
canvas.width = Math.round(cssWidth * dpr);
canvas.height = Math.round(cssHeight * dpr);
trailTarget.resize(canvas.width, canvas.height);

// draw(particles, dt, trail)
if (preset === null || disposed) return;
const background = hexToRgb(preset.background);
trailTarget.resize(canvas.width, canvas.height);
trailTarget.begin(trailFade(dt, trail), background);

if (particles.length > 0) {
    // ... même upload des instances et drawArraysInstanced qu'avant
}

trailTarget.present();

// dispose()
trailTarget.dispose();`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>engine/gpuParticleEngine.ts — draw et stats</figcaption>
                                <pre aria-label="Solution gpuParticleEngine trail">
                                    <code>{`const trailTarget = createTrailTarget(gl);
let lastDt = 0;
let lastTrail = 0;
let activeEstimate = 0;

// dans advance(), après resolveParticleFields :
lastDt = dt;
lastTrail = field.trail;
const averageLifetime = (preset.emitter.lifetime.min + preset.emitter.lifetime.max) / 2;
activeEstimate = Math.round(emitRate * averageLifetime);

// dans draw() :
if (disposed || preset === null || !initialized) return;
const background = hexToRgb(preset.background);
trailTarget.resize(canvas.width, canvas.height);
trailTarget.begin(trailFade(lastDt, lastTrail), background);

gl.useProgram(renderProgram);
gl.uniform2f(renderUniforms.resolution, width, height);
// ... uniforms, texture de gradient, blend, drawArraysInstanced

trailTarget.present();

// getStats()
getStats() {
    return { particles: activeEstimate, capacity: initialized ? capacity : null };
}

// dispose()
trailTarget.dispose();`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>engine/cpuParticleEngine.ts — draw et stats</figcaption>
                                <pre aria-label="Solution cpuParticleEngine trail">
                                    <code>{`let lastDt = 0;
let lastTrail = 0;

advance(dt, viewport, overrides) {
    if (preset === null) return;
    const resolved = system.advance(dt, preset, viewport, overrides);
    lastDt = dt;
    lastTrail = resolved.trail;
},
draw() {
    renderer.draw(system.particles, lastDt, lastTrail);
},
getStats() {
    return { particles: system.particles.length, capacity: null };
},`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>react/useParticleCanvas.ts — stats à 4 Hz</figcaption>
                                <pre aria-label="Solution useParticleCanvas stats">
                                    <code>{`const STATS_INTERVAL_MS = 250;

export interface ParticleStats {
    readonly fps: number;
    readonly frameMs: number;
    readonly width: number;
    readonly height: number;
    readonly dpr: number;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
    readonly engine: EngineKind;
    readonly renderer: RendererKind;
    readonly presetId: string;
    readonly trail: number;
    readonly particles: number;
    readonly capacity: number | null;
    readonly pointer: Point | null;
}

export interface ParticleCanvasOptions {
    readonly preset: PresetDefinition;
    readonly overrides?: ParticleOverrides;
    readonly renderer?: RendererKind;
    readonly engine?: EngineKind;
    readonly onStats?: (stats: ParticleStats) => void;
}

const emitStats = useEffectEvent((stats: ParticleStats) => {
    options.onStats?.(stats);
});

// dans l'effet :
let currentDpr = 1;
let statsSince = 0;
let statsFrames = 0;

// dans resize() :
currentDpr = dpr;

// dans tick(), après engine.draw() :
engine.draw();
if (statsSince === 0) statsSince = now;
statsFrames += 1;
const statsElapsed = now - statsSince;
if (statsElapsed >= STATS_INTERVAL_MS) {
    const engineStats = engine.getStats();
    const { trail } = resolveParticleFields(preset, overrides);
    emitStats({
        fps: (statsFrames * 1000) / statsElapsed,
        frameMs: statsElapsed / statsFrames,
        width,
        height,
        dpr: currentDpr,
        pixelWidth: canvas.width,
        pixelHeight: canvas.height,
        engine: engineKind,
        renderer: engineKind === 'gpu' ? 'webgl' : rendererKind,
        presetId: preset.id,
        trail,
        particles: engineStats.particles,
        capacity: engineStats.capacity,
        pointer: pointer === null ? null : { x: pointer.x, y: pointer.y },
    });
    statsSince = now;
    statsFrames = 0;
}
frameId = requestAnimationFrame(tick);`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>react/DebugOverlay.tsx — panneau de debug</figcaption>
                                <pre aria-label="Solution DebugOverlay">
                                    <code>{`import type { ParticleStats } from './useParticleCanvas';

const panelStyle = {
    position: 'absolute',
    insetBlockStart: 12,
    insetInlineStart: 12,
    zIndex: 2,
    display: 'grid',
    gridTemplateColumns: 'auto auto',
    gap: '2px 12px',
    margin: 0,
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.14)',
    background: 'rgba(10, 14, 22, 0.72)',
    color: '#e8f1f5',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 11,
    lineHeight: 1.5,
    pointerEvents: 'none',
} as const;

export function DebugOverlay({ stats }: { readonly stats: ParticleStats | null }) {
    if (stats === null) return null;
    const particules =
        stats.capacity === null
            ? String(stats.particles)
            : Math.round(stats.particles) + ' ≈ / pool ' + Math.round(stats.capacity);
    return (
        <aside style={panelStyle} aria-label="Statistiques de debug">
            <span>fps</span>
            <span>{stats.fps.toFixed(0)} · {stats.frameMs.toFixed(1)} ms</span>
            <span>canvas</span>
            <span>{stats.pixelWidth}×{stats.pixelHeight} px (dpr {stats.dpr.toFixed(1)})</span>
            <span>moteur</span>
            <span>{stats.engine} · {stats.renderer}</span>
            <span>preset</span>
            <span>{stats.presetId}</span>
            <span>traînée</span>
            <span>{stats.trail > 0 ? stats.trail.toFixed(2) + ' s' : 'aucune'}</span>
            <span>particules</span>
            <span>{particules}</span>
            <span>curseur</span>
            <span>
                {stats.pointer === null
                    ? '—'
                    : Math.round(stats.pointer.x) + ', ' + Math.round(stats.pointer.y)}
            </span>
        </aside>
    );
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>scenarios/exercise11/Scene.tsx — cible</figcaption>
                                <pre aria-label="Solution exercise11 Scene">
                                    <code>{`import { useState } from 'react';

import { DebugOverlay } from './lib/react/DebugOverlay';
import type { ParticleStats } from './lib/react/useParticleCanvas';
import { useParticleCanvas } from './lib/react/useParticleCanvas';
import { getPreset } from './presets';
import {
    useEngine,
    useFlow,
    usePointer,
    usePresetId,
    useRenderer,
    useTrail,
    useVortex,
    useWind,
} from './store';

export function Scene() {
    const presetId = usePresetId();
    const wind = useWind();
    const vortex = useVortex();
    const flow = useFlow();
    const pointer = usePointer();
    const trail = useTrail();
    const engine = useEngine();
    const renderer = useRenderer();
    const [stats, setStats] = useState<ParticleStats | null>(null);
    const canvasRef = useParticleCanvas({
        preset: getPreset(presetId),
        overrides: {
            forces: { wind },
            field: { vortex, flow, pointer },
            trail,
        },
        renderer,
        engine,
        onStats: setStats,
    });

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
                key={engine + '-' + renderer}
                ref={canvasRef}
                style={{ display: 'block', width: '100%', height: '100%' }}
            />
            <DebugOverlay stats={stats} />
        </div>
    );
}`}</code>
                                </pre>
                            </figure>
                        </details>
                    </div>
                    <ul className="checklist">
                        <li>
                            Le curseur <strong>Traînée</strong> modifie les traînées en direct, sans
                            faire disparaître les particules (les overrides ne déclenchent pas de{' '}
                            <code>setPreset</code>).
                        </li>
                        <li>
                            Moteur CPU en Canvas 2D, moteur CPU en WebGL et moteur GPU donnent des
                            traînées cohérentes ; changer de preset ou redimensionner la fenêtre ne
                            laisse pas de traînée fantôme décalée.
                        </li>
                        <li>
                            Le HUD affiche fps/frame, canvas en pixels réels, moteur/renderer,
                            preset, traînée, particules/pool et pointeur ; les valeurs se mettent à
                            jour sans faire tourner React à 60 Hz.
                        </li>
                        <li>
                            <code>vp -C packages/partickle build</code> passe et la console reste
                            propre.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis{' '}
                        <a
                            href="https://webglfundamentals.org/webgl/lessons/webgl-render-to-texture.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL Fundamentals — Render to a Texture</cite>
                        </a>{' '}
                        : tu y retrouveras les trois gestes de la leçon (créer une texture cible,
                        l'attacher à un framebuffer, régler <code>gl.viewport</code> à chaque cible)
                        et la vérification <code>gl.checkFramebufferStatus</code>. Garde aussi{' '}
                        <a
                            href="https://webglfundamentals.org/webgl/lessons/webgl-tips.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL Fundamentals — Tips</cite>
                        </a>{' '}
                        pour la question <code>preserveDrawingBuffer</code>, et la fiche{' '}
                        <ClassroomLink to="reference/trails-and-debug">
                            Traînées &amp; HUD de debug
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur les framebuffers, le ping-pong, le fondu exponentiel, le
                        HUD de debug ou l'envie de pousser vers un bloom ou un flou ? Demande-moi :
                        je suis ton professeur.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise11">
                                Exercice 11 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson10">
                                ← Leçon 10 : Des champs de forces interactifs
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/trails-and-debug">
                                Référence : traînées &amp; HUD de debug
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/gpu-simulation">
                                Référence : simulation GPU &amp; transform feedback
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
