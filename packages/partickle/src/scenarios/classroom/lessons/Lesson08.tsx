import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { Quiz } from '../components/Quiz';
import { WebGlDemo } from '../components/WebGlDemo';

export function Lesson08() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 08 · packages/partickle</p>
                <h1>Un renderer WebGL derrière le même contrat</h1>
                <p className="lede">
                    Canvas 2D dessine chaque particule par un <code>drawImage</code>. Maintenant que
                    la façade a isolé le rendu derrière <code>ParticleRenderer</code>, on peut
                    écrire un second renderer en WebGL2 : un quad instancié, deux shaders, et un
                    seul <code>drawArraysInstanced</code> pour toute la population.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 7 min</li>
                    <li>Pratique ≈ 25 min</li>
                    <li>Rendu GPU</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>src/render/renderer.ts</code> declare le contrat partagé,{' '}
                        <code>src/render/webglRenderer.ts</code> implémente{' '}
                        <code>createWebGLRenderer</code>, et <code>useParticleCanvas</code> accepte{' '}
                        <code>renderer: 'canvas2d' | 'webgl'</code>. Dans <code>exercise08</code>,
                        tu bascules entre les deux renderers et tu montes le preset{' '}
                        <strong>Brasier</strong> (≈ 2 000 particules) sans que les draw calls WebGL
                        dépassent 1.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point clé de la leçon 07, tiré de mémoire avant de continuer.</p>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                1. Que protège le fait de lire <code>preset</code> et{' '}
                                <code>wind</code> via <code>useEffectEvent</code> dans la boucle ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>La palette uniquement, recréée à chaque frame</> },
                            { id: 'b', label: <>Le cycle de vie : la boucle ne redémarre pas</> },
                            { id: 'c', label: <>Le contexte WebGL, partagé avec Canvas 2D</> },
                        ]}
                        explanation={
                            <>
                                La boucle reste liée au montage du canvas. Les réglages sont lus à
                                chaque frame par l'Effect Event, donc changer le vent ou le
                                préréglage ne relance ni <code>requestAnimationFrame</code> ni le
                                nettoyage des ressources.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="seam">
                    <h2 id="seam">Ce que le contrat de renderer rend possible</h2>
                    <p>
                        Après la leçon 07, <code>useParticleCanvas</code> ne sait rien de Canvas 2D
                        : il possède le cycle de vie, appelle <code>system.advance(...)</code> puis{' '}
                        <code>renderer.draw(...)</code>. Le runtime et le renderer ne s'importent
                        pas entre eux ; ils ne partagent que <code>core/</code> et le contrat{' '}
                        <code>ParticleRenderer</code>.
                    </p>
                    <p>
                        C'est exactement la couture qu'il fallait pour changer de moteur de rendu.
                        On garde la même boucle, le même accumulateur d'émission, les mêmes
                        particules et les mêmes préréglages ; seule l'implémentation de{' '}
                        <code>resize</code>, <code>setPreset</code>, <code>draw</code> et{' '}
                        <code>dispose</code> change. À la différence de Canvas 2D, le GPU ne dessine
                        plus 2 000 fois une image : il reçoit un tableau de particules et un seul
                        appel de dessin.
                    </p>
                </section>

                <section aria-labelledby="contrats">
                    <h2 id="contrats">Avant le shader : deux contrats à assainir</h2>
                    <p>
                        Trois petits nettoyages rendent le passage au GPU possible sans faire fuiter
                        les types du DOM dans le noyau :
                    </p>
                    <ul>
                        <li>
                            Extraire <code>ParticleRenderer</code> et <code>RendererKind</code> dans{' '}
                            <code>src/render/renderer.ts</code>, pour que les deux renderers
                            dépendent du même fichier.
                        </li>
                        <li>
                            Remplacer <code>GlobalCompositeOperation</code> par une union fermée{' '}
                            <code>BlendMode = 'lighter' | 'source-over'</code> dans{' '}
                            <code>src/core/preset.ts</code>. Le type DOM autorise des dizaines de
                            modes que WebGL2 ne sait pas traduire ; un contrat partagé doit rester
                            sans dépendance au navigateur.
                        </li>
                        <li>
                            Ajouter <code>hexToRgb</code> dans <code>src/core/color.ts</code> pour
                            convertir <code>preset.background</code> en composantes exploitables par{' '}
                            <code>gl.clearColor</code>.
                        </li>
                    </ul>
                    <figure className="code-figure">
                        <figcaption>Le contrat partagé et le type de mélange</figcaption>
                        <pre aria-label="Contrat renderer partagé">
                            <code>{`// src/render/renderer.ts
import type { Particle } from '../core/particle';
import type { EffectPresetDefinition } from '../core/preset';

export type RendererKind = 'canvas2d' | 'webgl';

export interface ParticleRenderer {
    resize(width: number, height: number, dpr: number): void;
    setPreset(preset: EffectPresetDefinition): void;
    draw(particles: readonly Particle[]): void;
    dispose(): void;
}

// src/core/preset.ts
export type BlendMode = 'lighter' | 'source-over';

export interface EffectPresetDefinition<TId extends string = string> {
    // ...
    readonly blendMode: BlendMode;
    // ...
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Côté hook, la configuration continue de passer par{' '}
                        <code>useEffectEvent</code>. Le choix du renderer, lui, fait partie du{' '}
                        <strong>cycle de vie</strong> : il devient une dépendance de l'effet qui
                        crée et nettoie le renderer.
                    </p>
                </section>

                <section aria-labelledby="quad">
                    <h2 id="quad">
                        Un quad instancié, pas un <code>gl.POINTS</code>
                    </h2>
                    <p>
                        WebGL ne connaît ni <code>drawImage</code> ni sprite. Pour chaque particule,
                        il faut produire un petit quadrilatère couvert par un dégradé radial. On
                        pourrait tenter <code>gl.POINTS</code>, mais comme le rappelle{' '}
                        <a
                            href="https://webglfundamentals.org/webgl/lessons/webgl-drawing-without-data.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL Fundamentals — Drawing Without Data</cite>
                        </a>
                        , la taille maximale d'un point et sa découpe au bord de l'écran varient
                        selon les pilotes. On préfère donc un <strong>quad unité instancié</strong>{' '}
                        :
                    </p>
                    <ul>
                        <li>
                            un tampon statique contient les 4 coins <code>(-1, -1) … (1, 1)</code>{' '}
                            du quad, dessinés en <code>TRIANGLE_STRIP</code> ;
                        </li>
                        <li>
                            un tampon dynamique contient <strong>8 floats par particule</strong> :
                            position <code>(x, y)</code>, rayon, une case libre, puis{' '}
                            <code>r, g, b, alpha</code> normalisés dans <code>0..1</code> ;
                        </li>
                        <li>
                            <code>gl.vertexAttribDivisor(location, 1)</code> dit que les attributs
                            d'instance avancent une fois par particule, pas à chaque sommet. Un seul{' '}
                            <code>gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)</code>{' '}
                            dessine tout le monde.
                        </li>
                    </ul>
                    <p>
                        Le vertex shader convertit les pixels CSS en espace de découpe{' '}
                        <code>[-1, 1]</code> et applique l'offset du coin multiplié par le rayon.
                        Attention : l'axe <code>y</code> de WebGL monte alors que celui du canvas
                        descend, d'où le signe négatif sur l'offset vertical.
                    </p>
                    <figure className="code-figure">
                        <figcaption>Les deux shaders du renderer WebGL2</figcaption>
                        <pre aria-label="Shaders du renderer WebGL2">
                            <code>{`// Vertex shader
#version 300 es
in vec2 a_corner;
in vec4 a_particle; // x, y, radius, unused
in vec4 a_color;    // r, g, b, a in 0..1
uniform vec2 u_resolution; // CSS pixels
out vec2 v_corner;
out vec4 v_color;

void main() {
    vec2 center = vec2(
        a_particle.x / u_resolution.x * 2.0 - 1.0,
        1.0 - a_particle.y / u_resolution.y * 2.0
    );
    vec2 offset = a_corner * a_particle.z
        * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);
    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = a_color;
}

// Fragment shader
#version 300 es
precision mediump float;
in vec2 v_corner;
in vec4 v_color;
out vec4 fragColor;

void main() {
    float falloff = 1.0 - smoothstep(0.0, 1.0, length(v_corner));
    falloff *= falloff;
    fragColor = vec4(v_color.rgb, v_color.a * falloff);
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Le fragment shader remplace à lui seul la palette de 16{' '}
                        <code>ImageBitmap</code> : le dégradé est calculé par pixel à partir de la
                        distance au centre du quad. Les couleurs, le rayon et l'alpha continuent
                        d'être calculés sur le CPU à partir de <code>lifeFraction</code> et de{' '}
                        <code>sampleGradient</code>, puis envoyés dans le tampon d'instances.
                    </p>
                </section>

                <section aria-labelledby="melange">
                    <h2 id="melange">Mélange et fond en WebGL</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Préréglage</th>
                                    <th>Canvas 2D</th>
                                    <th>WebGL2</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>lighter</code>
                                    </td>
                                    <td>
                                        <code>globalCompositeOperation = 'lighter'</code>
                                    </td>
                                    <td>
                                        <code>blendFunc(SRC_ALPHA, ONE)</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>source-over</code>
                                    </td>
                                    <td>comportement par défaut</td>
                                    <td>
                                        <code>blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)</code>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p>
                        On demande un contexte opaque avec{' '}
                        <code>
                            getContext('webgl2', {'{'} alpha: false, antialias: false {'}'})
                        </code>
                        . Chaque frame commence par <code>clearColor</code> (depuis{' '}
                        <code>hexToRgb(preset.background)</code>) et <code>clear</code>, puis on
                        choisit le <code>blendFunc</code> selon <code>preset.blendMode</code>. Il
                        n'y a pas d'état <code>globalAlpha</code> persistant à remettre à zéro :
                        chaque particule porte son alpha dans le tampon.
                    </p>
                </section>

                <section aria-labelledby="cycle">
                    <h2 id="cycle">Le cycle de vie GPU et le piège du canvas</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Événement</th>
                                    <th>Renderer WebGL</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>Redimensionnement</td>
                                    <td>
                                        <code>canvas.width/height</code> puis{' '}
                                        <code>gl.viewport(...)</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>Préréglage changé</td>
                                    <td>mémoriser le preset (aucune palette à recréer)</td>
                                </tr>
                                <tr>
                                    <td>Chaque frame</td>
                                    <td>
                                        clear, <code>bufferSubData</code>, un{' '}
                                        <code>drawArraysInstanced</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>Démontage / changement</td>
                                    <td>
                                        <code>deleteBuffer</code>, <code>deleteVertexArray</code>,{' '}
                                        <code>deleteProgram</code>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div className="callout callout--warm">
                        <p className="callout-title">Un canvas ne change pas de contexte</p>
                        <p>
                            Un <code>&lt;canvas&gt;</code> déjà lié à un contexte 2D ne peut plus
                            fournir de contexte <code>webgl2</code> (et inversement). Basculer de
                            renderer impose donc une nouvelle balise : dans la scène, mets{' '}
                            <code>key={'{renderer}'}</code> sur le <code>&lt;canvas&gt;</code>, et
                            dans le hook, mets <code>rendererKind</code> dans les dépendances de{' '}
                            <code>useEffect</code>. React démonte l'ancien canvas, libère les
                            ressources, puis monte le nouveau avec un contexte neuf.
                        </p>
                    </div>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Tester la différence en direct</h2>
                    <p>
                        Bascule entre <strong>WebGL 2</strong> et <strong>Canvas 2D</strong>, puis
                        monte la <strong>densité</strong> jusqu'à dépasser le millier de particules.
                        Regarde les compteurs : fps, particules vivantes et draw calls. En Canvas
                        2D, les draw calls suivent la population ; en WebGL2, ils restent à 1.
                    </p>
                    <WebGlDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                2. Pourquoi faut-il une nouvelle balise <code>&lt;canvas&gt;</code>{' '}
                                pour passer de Canvas 2D à WebGL ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Un canvas garde un seul type de contexte</> },
                            { id: 'b', label: <>WebGL2 interdit les canvas déjà visibles</> },
                            { id: 'c', label: <>React ne met pas à jour la ref sinon</> },
                        ]}
                        explanation={
                            <>
                                La première création de contexte fixe le type pour la durée de vie
                                de l'élément. <code>key={'{renderer}'}</code> force un nouveau nœud
                                DOM, donc un contexte neuf ; l'effet du hook dépend de{' '}
                                <code>rendererKind</code> pour recréer le renderer.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise08">Exercice 08</ExerciseLink> dans
                        le sélecteur de scénario. Le point de départ est un scénario fonctionnel en
                        Canvas 2D : presets, vent, sélecteur <strong>Rendu</strong> déjà présent
                        dans <code>Controls.tsx</code>, et un preset <strong>Brasier</strong> à ≈ 2
                        000 particules pour le test de charge.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Assainir les contrats</strong>
                            <span>
                                Crée <code>src/render/renderer.ts</code> avec{' '}
                                <code>RendererKind</code> et <code>ParticleRenderer</code>,
                                importe-le dans <code>canvas2DRenderer.ts</code> et{' '}
                                <code>useParticleCanvas.ts</code>. Remplace{' '}
                                <code>GlobalCompositeOperation</code> par <code>BlendMode</code>{' '}
                                dans <code>src/core/preset.ts</code>, et ajoute{' '}
                                <code>hexToRgb</code> dans <code>src/core/color.ts</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Écrire le renderer WebGL2</strong>
                            <span>
                                Crée <code>src/render/webglRenderer.ts</code> exportant{' '}
                                <code>createWebGLRenderer(canvas): ParticleRenderer</code> : shaders
                                compilés et liés, VAO, quad unité, tampon d'instances dynamique,{' '}
                                <code>resize</code>, <code>setPreset</code>, <code>draw</code>,{' '}
                                <code>dispose</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Brancher le hook</strong>
                            <span>
                                Ajoute <code>renderer?: RendererKind</code> à{' '}
                                <code>ParticleCanvasOptions</code>, choisis{' '}
                                <code>createWebGLRenderer</code> ou{' '}
                                <code>createCanvas2DRenderer</code>, et garde{' '}
                                <code>rendererKind</code> comme dépendance du <code>useEffect</code>{' '}
                                tout en lisant <code>preset</code>/<code>wind</code> via{' '}
                                <code>useEffectEvent</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Brancher la scène</strong>
                            <span>
                                Dans <code>exercise08/Scene.tsx</code>, lis{' '}
                                <code>useRenderer()</code>, passe <code>renderer</code> au hook et
                                ajoute <code>key={'{renderer}'}</code> sur le{' '}
                                <code>&lt;canvas&gt;</code>. Vérifie que basculer Rendu redessine
                                bien l'effet courant.
                            </span>
                        </li>
                        <li>
                            <strong>Tester dans le navigateur</strong>
                            <span>
                                Compare Canvas 2D et WebGL2 sur feu, fumée, étincelles et Brasier,
                                bouge le vent, redimensionne, pousse plusieurs changements de rendu,
                                puis lance <code>vp -C packages/partickle build</code>. Aucune
                                erreur console, et les sprites ne fuient plus au démontage.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <figure className="code-figure">
                                <figcaption>src/core/color.ts — conversion hexadécimale</figcaption>
                                <pre aria-label="Solution hexToRgb">
                                    <code>{`export function hexToRgb(hex: string): Rgb {
    const normalized = hex.trim().replace(/^#/u, '');
    const expanded =
        normalized.length === 3
            ? normalized
                  .split('')
                  .map((char) => char + char)
                  .join('')
            : normalized;

    if (!/^[0-9a-f]{6}$/iu.test(expanded)) {
        throw new Error(\`Couleur hex invalide : \${hex}\`);
    }

    const value = Number.parseInt(expanded, 16);

    return {
        r: (value >> 16) & 0xff,
        g: (value >> 8) & 0xff,
        b: value & 0xff,
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/render/webglRenderer.ts</figcaption>
                                <pre aria-label="Solution src/render/webglRenderer.ts">
                                    <code>{`import type { Rgb } from '../core/color';
import { hexToRgb, lerp, sampleGradient } from '../core/color';
import type { Particle } from '../core/particle';
import { lifeFraction } from '../core/particle';
import type { EffectPresetDefinition } from '../core/preset';
import type { ParticleRenderer } from './renderer';

const FLOATS_PER_PARTICLE = 8;
const BYTES_PER_PARTICLE = FLOATS_PER_PARTICLE * 4;

const VERTEX_SHADER_SOURCE = \`#version 300 es
in vec2 a_corner;
in vec4 a_particle;
in vec4 a_color;
uniform vec2 u_resolution;
out vec2 v_corner;
out vec4 v_color;

void main() {
    vec2 center = vec2(
        a_particle.x / u_resolution.x * 2.0 - 1.0,
        1.0 - a_particle.y / u_resolution.y * 2.0
    );
    vec2 offset = a_corner * a_particle.z
        * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);
    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = a_color;
}\`;

const FRAGMENT_SHADER_SOURCE = \`#version 300 es
precision mediump float;
in vec2 v_corner;
in vec4 v_color;
out vec4 fragColor;

void main() {
    float falloff = 1.0 - smoothstep(0.0, 1.0, length(v_corner));
    falloff *= falloff;
    fragColor = vec4(v_color.rgb, v_color.a * falloff);
}\`;

function compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
): WebGLShader {
    const shader = gl.createShader(type);

    if (shader === null) {
        throw new Error("Can't create WebGL shader");
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) ?? 'unknown error';

        gl.deleteShader(shader);
        throw new Error('Shader compile failed: ' + log);
    }

    return shader;
}

function createShaderProgram(gl: WebGL2RenderingContext): WebGLProgram {
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    const program = gl.createProgram();

    if (program === null) {
        throw new Error("Can't create WebGL program");
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program) ?? 'unknown error';

        gl.deleteProgram(program);
        throw new Error('Program link failed: ' + log);
    }

    return program;
}

export function createWebGLRenderer(canvas: HTMLCanvasElement): ParticleRenderer {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

    if (gl === null) {
        throw new Error("Can't load WebGL2 context");
    }

    const program = createShaderProgram(gl);
    const cornerLocation = gl.getAttribLocation(program, 'a_corner');
    const particleLocation = gl.getAttribLocation(program, 'a_particle');
    const colorLocation = gl.getAttribLocation(program, 'a_color');
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    const vao = gl.createVertexArray();

    if (vao === null) {
        throw new Error("Can't create WebGL vertex array");
    }

    const quadBuffer = gl.createBuffer();
    const instanceBuffer = gl.createBuffer();

    if (quadBuffer === null || instanceBuffer === null) {
        throw new Error("Can't create WebGL buffer");
    }

    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(cornerLocation);
    gl.vertexAttribPointer(cornerLocation, 2, gl.FLOAT, false, 0, 0);

    let capacity = 256;

    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * BYTES_PER_PARTICLE, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(particleLocation);
    gl.vertexAttribPointer(
        particleLocation,
        4,
        gl.FLOAT,
        false,
        BYTES_PER_PARTICLE,
        0,
    );
    gl.vertexAttribDivisor(particleLocation, 1);
    gl.enableVertexAttribArray(colorLocation);
    gl.vertexAttribPointer(colorLocation, 4, gl.FLOAT, false, BYTES_PER_PARTICLE, 16);
    gl.vertexAttribDivisor(colorLocation, 1);
    gl.bindVertexArray(null);

    let width = 0;
    let height = 0;
    let preset: EffectPresetDefinition | null = null;
    let instanceData = new Float32Array(0);
    let disposed = false;

    return {
        resize(cssWidth, cssHeight, dpr) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
        },
        setPreset(nextPreset) {
            preset = nextPreset;
        },
        draw(particles) {
            if (preset === null || disposed) {
                return;
            }

            const background = hexToRgb(preset.background);

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(background.r / 255, background.g / 255, background.b / 255, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);

            const count = particles.length;

            if (count === 0) {
                return;
            }

            const needed = count * FLOATS_PER_PARTICLE;

            if (instanceData.length < needed) {
                instanceData = new Float32Array(needed);
            }

            for (let i = 0; i < count; i++) {
                const particle = particles[i];

                if (particle === undefined) {
                    continue;
                }

                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * preset.peakAlpha;
                const radius = lerp(preset.startRadius, preset.endRadius, t);
                const color: Rgb = sampleGradient(preset.stops, t);
                const offset = i * FLOATS_PER_PARTICLE;

                instanceData[offset] = particle.x;
                instanceData[offset + 1] = particle.y;
                instanceData[offset + 2] = radius;
                instanceData[offset + 3] = 0;
                instanceData[offset + 4] = color.r / 255;
                instanceData[offset + 5] = color.g / 255;
                instanceData[offset + 6] = color.b / 255;
                instanceData[offset + 7] = alpha;
            }

            gl.useProgram(program);
            gl.bindVertexArray(vao);
            gl.uniform2f(resolutionLocation, width, height);
            gl.enable(gl.BLEND);
            gl.blendFunc(
                gl.SRC_ALPHA,
                preset.blendMode === 'lighter' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA,
            );
            gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);

            if (count > capacity) {
                capacity = Math.max(count, capacity * 2);
                gl.bufferData(gl.ARRAY_BUFFER, capacity * BYTES_PER_PARTICLE, gl.DYNAMIC_DRAW);
            }

            gl.bufferSubData(gl.ARRAY_BUFFER, 0, instanceData.subarray(0, needed));
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
            gl.bindVertexArray(null);
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;
            gl.deleteBuffer(quadBuffer);
            gl.deleteBuffer(instanceBuffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(program);
            preset = null;
        },
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/react/useParticleCanvas.ts</figcaption>
                                <pre aria-label="Solution src/react/useParticleCanvas.ts">
                                    <code>{`import { useEffect, useEffectEvent, useRef } from 'react';
import type { RefObject } from 'react';

import type { EffectPresetDefinition } from '../core/preset';
import { createCanvas2DRenderer } from '../render/canvas2DRenderer';
import type { RendererKind } from '../render/renderer';
import { createWebGLRenderer } from '../render/webglRenderer';
import { createParticleSystem } from '../runtime/particleSystem';

const MAX_DT = 1 / 30;

export interface ParticleCanvasOptions {
    readonly preset: EffectPresetDefinition;
    readonly wind?: number;
    readonly renderer?: RendererKind;
}

export function useParticleCanvas(
    options: ParticleCanvasOptions,
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readOptions = useEffectEvent(() => options);
    const rendererKind = options.renderer ?? 'canvas2d';

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const renderer =
            rendererKind === 'webgl'
                ? createWebGLRenderer(canvas)
                : createCanvas2DRenderer(canvas);
        const system = createParticleSystem(Math.random);

        let width = 0;
        let height = 0;
        let frameId = 0;
        let lastTime = 0;
        let activePreset: EffectPresetDefinition | null = null;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            renderer.resize(width, height, dpr);
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const { preset, wind } = readOptions();

            if (preset !== activePreset) {
                activePreset = preset;
                renderer.setPreset(preset);
                system.reset();
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            system.advance(dt, preset, { width, height }, wind);
            renderer.draw(system.particles);
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            renderer.dispose();
        };
    }, [rendererKind]);

    return canvasRef;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/scenarios/exercise08/Scene.tsx</figcaption>
                                <pre aria-label="Solution src/scenarios/exercise08/Scene.tsx">
                                    <code>{`import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getEffectEntry } from './effects';
import { useEffectPreset, useRenderer, useWind } from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const renderer = useRenderer();
    const wind = useWind();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        wind,
        renderer,
    });

    return (
        <canvas
            key={renderer}
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
        />
    );
}`}</code>
                                </pre>
                            </figure>
                            <p>
                                Dans <code>src/render/canvas2DRenderer.ts</code>, supprime la
                                déclaration locale de <code>ParticleRenderer</code> et importe-la
                                depuis <code>./renderer</code>. Les types <code>BlendMode</code> et{' '}
                                <code>hexToRgb</code> sont désormais partagés par le noyau et les
                                deux renderers.
                            </p>
                        </details>
                    </div>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis{' '}
                        <a
                            href="https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL2 Fundamentals — Instanced Drawing</cite>
                        </a>{' '}
                        pour le mécanisme <code>vertexAttribDivisor</code> /{' '}
                        <code>drawArraysInstanced</code>, et{' '}
                        <a
                            href="https://webglfundamentals.org/webgl/lessons/webgl-drawing-without-data.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL Fundamentals — Drawing Without Data</cite>
                        </a>{' '}
                        pour les limites de <code>gl.POINTS</code> qui justifient le quad instancié.
                    </p>
                    <p>
                        Garde aussi sous la main la fiche{' '}
                        <ClassroomLink to="reference/webgl-renderer">
                            Renderer WebGL2 &amp; instancing
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur les shaders, le blending, le cycle de vie GPU ou l'envie de
                        passer à des particules simulées sur GPU (GPGPU) ? Demande-moi : je suis ton
                        professeur.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise08">
                                Exercice 08 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson07">
                                ← Leçon 07 : Extraire une façade React
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/webgl-renderer">
                                Référence : renderer WebGL2 &amp; instancing
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/react-facade">
                                Référence : façade React &amp; cycle de vie
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
