import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { GpuDemo } from '../components/GpuDemo';
import { Quiz } from '../components/Quiz';

export function Lesson09() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 09 · packages/partickle</p>
                <h1>Le GPU simule : transform feedback et ping-pong</h1>
                <p className="lede">
                    Le renderer WebGL2 dessine des dizaines de milliers de particules en un appel,
                    mais le CPU passe encore chaque frame à créer des objets, les intégrer et
                    téléverser leurs données. On déplace maintenant toute la population sur le GPU :
                    un tampon d'état par particule, deux buffers échangés à chaque frame, et un seul
                    vertex shader pour vieillir, renaître et dessiner.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 8 min</li>
                    <li>Pratique ≈ 35 min</li>
                    <li>Calcul GPU</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>ParticleEngine</code> unifie les moteurs derrière le hook,{' '}
                        <code>src/render/gpuParticleEngine.ts</code> implémente la mise à jour via
                        transform feedback et le rendu depuis le même tampon d'état, et{' '}
                        <code>exercise09</code> bascule entre le moteur CPU et le moteur GPU sur le
                        preset <strong>Brasier</strong> (≈ 40 000 particules vivantes) sans qu'un
                        seul flottant ne remonte au CPU.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point clé de la leçon 08, tiré de mémoire avant de continuer.</p>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                1. Que fait <code>gl.vertexAttribDivisor(location, 1)</code> sur un
                                attribut de particule ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Il avance l'attribut une fois par sommet</> },
                            { id: 'b', label: <>Il avance l'attribut une fois par instance</> },
                            { id: 'c', label: <>Il avance l'attribut une fois par image</> },
                        ]}
                        explanation={
                            <>
                                Le quad a 4 sommets mais une seule particule par instance : avec un
                                diviseur de 1, les 4 sommets d'un quad lisent le même état de
                                particule, et l'attribut passe à la particule suivante à l'instance
                                suivante.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="goulot">
                    <h2 id="goulot">Le dessin est réglé, la simulation reste sur le CPU</h2>
                    <p>
                        Depuis la leçon 08, un seul <code>drawArraysInstanced</code> dessine toute
                        la population. Mais chaque frame, JavaScript exécute encore :
                    </p>
                    <ul>
                        <li>
                            la boucle d'émission et <code>stepParticles</code>, qui alloue de
                            nouveaux objets <code>Particle</code> pour chaque particule vivante ;
                        </li>
                        <li>
                            le parcours de <code>particles</code> pour calculer rayon, couleur et
                            alpha, puis le remplissage d'un <code>Float32Array</code> de 8 floats
                            par particule ;
                        </li>
                        <li>
                            <code>gl.bufferSubData</code>, qui téléverse ce tableau à chaque frame.
                        </li>
                    </ul>
                    <p>
                        À quelques milliers de particules, ça tient. À 40 000, la boucle JS et le
                        ramasse-miettes deviennent le goulot, alors que le GPU attend. Le remède est
                        de laisser l'état des particules vivre dans un buffer GPU et de le mettre à
                        jour avec la puissance de calcul du GPU lui-même.
                    </p>
                    <p>
                        Deux approches existent en WebGL2 : le ping-pong de textures flottantes
                        (GPGPU classique, qui exige souvent l'extension{' '}
                        <code>EXT_color_buffer_float</code>) ou le{' '}
                        <strong>transform feedback</strong>, où la sortie du vertex shader est
                        recopiée dans un buffer au lieu d'être rasterisée. Comme nous avons déjà des
                        buffers et un pipeline de quads instanciés, le{' '}
                        <a
                            href="https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>GPGPU de WebGL2 Fundamentals</cite>
                        </a>{' '}
                        est ici le chemin le plus direct : un buffer est un tableau 1D de valeurs,
                        et le shader de mise à jour lit une particule par sommet.
                    </p>
                </section>

                <section aria-labelledby="moteur">
                    <h2 id="moteur">Un moteur derrière le hook, pas un renderer de plus</h2>
                    <p>
                        Notre contrat <code>ParticleRenderer</code> reçoit un tableau de{' '}
                        <code>Particle</code> venant du CPU. Il ne correspond plus au moteur GPU,
                        qui possède sa propre simulation et n'a plus de tableau JS à dessiner. On
                        introduit donc un contrat plus large, <code>ParticleEngine</code>, qui
                        regroupe <code>resize</code>, <code>setPreset</code>, <code>advance</code>,{' '}
                        <code>draw</code> et <code>dispose</code>.
                    </p>
                    <p>
                        Le moteur CPU emballe l'existant : <code>createParticleSystem</code> + un{' '}
                        <code>ParticleRenderer</code>. Le moteur GPU fera les deux sur la carte. Le
                        hook <code>useParticleCanvas</code> ne change presque pas : il choisit le
                        moteur au montage, garde <code>useEffectEvent</code> pour lire{' '}
                        <code>preset</code> et <code>wind</code> sans redémarrer la boucle, et met{' '}
                        <code>engineKind</code> à côté de <code>rendererKind</code> dans les
                        dépendances de son effet.
                    </p>
                    <figure className="code-figure">
                        <figcaption>Le contrat de moteur et le moteur CPU</figcaption>
                        <pre aria-label="ParticleEngine et moteur CPU">
                            <code>{`// src/runtime/particleEngine.ts
import type { EffectPresetDefinition } from '../core/preset';
import type { Viewport } from './particleSystem';

export type EngineKind = 'cpu' | 'gpu';

export interface ParticleEngine {
    resize(width: number, height: number, dpr: number): void;
    setPreset(preset: EffectPresetDefinition): void;
    advance(
        dt: number,
        preset: EffectPresetDefinition,
        viewport: Viewport,
        wind?: number,
    ): void;
    draw(): void;
    dispose(): void;
}

// src/runtime/cpuParticleEngine.ts
import type { ParticleRenderer } from '../render/renderer';
import type { ParticleEngine } from './particleEngine';
import { createParticleSystem } from './particleSystem';

export function createCpuParticleEngine(
    renderer: ParticleRenderer,
    rand: () => number,
): ParticleEngine {
    const system = createParticleSystem(rand);

    return {
        resize(width, height, dpr) {
            renderer.resize(width, height, dpr);
        },
        setPreset(preset) {
            renderer.setPreset(preset);
            system.reset();
        },
        advance(dt, preset, viewport, wind) {
            system.advance(dt, preset, viewport, wind);
        },
        draw() {
            renderer.draw(system.particles);
        },
        dispose() {
            renderer.dispose();
        },
    };
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Dans le hook, on remplace les appels séparés au renderer et au système par{' '}
                        <code>engine.setPreset</code>, <code>engine.advance</code> et{' '}
                        <code>engine.draw</code>. Le choix du moteur fait partie du cycle de vie :
                    </p>
                    <figure className="code-figure">
                        <figcaption>Choix du moteur dans useParticleCanvas</figcaption>
                        <pre aria-label="Hook avec choix du moteur">
                            <code>{`export interface ParticleCanvasOptions {
    readonly preset: EffectPresetDefinition;
    readonly wind?: number;
    readonly renderer?: RendererKind;
    readonly engine?: EngineKind;
}

// ...
const rendererKind = options.renderer ?? 'canvas2d';
const engineKind = options.engine ?? 'cpu';

useEffect(() => {
    const engine: ParticleEngine =
        engineKind === 'gpu'
            ? createGpuParticleEngine(canvas)
            : createCpuParticleEngine(createRenderer(rendererKind)(canvas), Math.random);

    // ...
    engine.resize(width, height, dpr);
    // ...
    if (preset !== activePreset) {
        activePreset = preset;
        engine.setPreset(preset);
    }
    engine.advance(dt, preset, { width, height }, wind);
    engine.draw();
    // ...
    return () => {
        cancelAnimationFrame(frameId);
        observer.disconnect();
        engine.dispose();
    };
}, [engineKind, rendererKind]);`}</code>
                        </pre>
                    </figure>
                    <p>
                        Côté scène, un <code>key={`{engine}`}</code> sur le canvas garantit que
                        passer de CPU à GPU recrée le canvas et le contexte WebGL. Le preset doit
                        rester une référence stable : ne le recrée pas avec un spread à chaque
                        rendu, sinon le hook rappelle <code>setPreset</code> et réinitialise le pool
                        à chaque mouvement de curseur.
                    </p>
                </section>

                <section aria-labelledby="etat">
                    <h2 id="etat">Un état par particule, huit floats, deux buffers</h2>
                    <p>
                        Le GPU n'a pas de tableau d'objets <code>Particle</code> : on stocke une
                        particule comme deux <code>vec4</code> successifs, soit 8 floats (32
                        octets). Le premier porte la position et la vitesse, le second l'âge, la
                        durée de vie et une graine aléatoire :
                    </p>
                    <div className="formula">
                        <div>a_state = vec4(x, y, vx, vy) — offset 0</div>
                        <div>a_meta = vec4(age, lifetime, seed, 0) — offset 16</div>
                        <div>stride = 32 octets par particule</div>
                    </div>
                    <p>
                        Sur le CPU, à la création du moteur, on remplit le premier buffer avec des
                        particules en attente d'être intégrées. L'âge initial est négatif et étalé
                        sur tout un cycle : chaque slot entre en vie quand son âge franchit 0, ce
                        qui répartit les naissances uniformément au lieu de faire partir tout le
                        monde en même temps.
                    </p>
                    <p>
                        Ensuite, à chaque frame, le shader de mise à jour reçoit un pas de temps{' '}
                        <code>u_dt</code> et les paramètres du preset en uniformes. Si l'âge dépasse
                        la durée du cycle, le slot renaît à l'origine de l'émetteur avec une
                        nouvelle graine hachée ; s'il est vivant, on applique la même intégration
                        semi-implicite que dans le noyau CPU (<code>exp(-drag · dt)</code>, vent et
                        gravité), directement sur les deux <code>vec4</code>. Le débit d'émission
                        est conservé en définissant le cycle comme <code>capacity / emitRate</code>{' '}
                        : chaque slot émet une particule par cycle, donc <code>emitRate</code> par
                        seconde au total.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            gpuUpdate.vert.glsl — naître, vieillir, renaître en un seul pass
                        </figcaption>
                        <pre aria-label="Shader de mise à jour transform feedback">
                            <code>{`#version 300 es
precision highp float;

in vec4 a_state;
in vec4 a_meta;

uniform float u_dt;
uniform vec2 u_resolution;
uniform float u_originY;
uniform float u_cycle;
uniform float u_gravity;
uniform float u_drag;
uniform float u_wind;
uniform float u_angle;
uniform float u_spread;
uniform vec2 u_speed;
uniform vec2 u_lifetime;
uniform float u_originSpreadX;

out vec4 v_state;
out vec4 v_meta;

float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
}

void spawn(inout vec4 state, inout vec4 meta, float seed) {
    float angle = u_angle + (hash(seed + 17.0) - 0.5) * u_spread;
    float speed = mix(u_speed.x, u_speed.y, hash(seed + 41.0));
    float lifetime = mix(u_lifetime.x, u_lifetime.y, hash(seed + 73.0));

    state = vec4(
        u_resolution.x * 0.5 + (hash(seed + 1.0) - 0.5) * u_originSpreadX,
        u_resolution.y * u_originY,
        cos(angle) * speed,
        sin(angle) * speed
    );
    meta = vec4(0.0, lifetime, seed, 0.0);
}

void main() {
    vec4 state = a_state;
    vec4 meta = a_meta;
    float age = meta.x + u_dt;
    float seed = meta.z;

    if (age >= u_cycle) {
        age -= u_cycle;
        seed = mod(seed + 1.0, 4096.0);
        spawn(state, meta, seed);
    }
    meta.x = age;

    if (age >= 0.0 && age < meta.y) {
        float damping = exp(-u_drag * u_dt);
        state.z = state.z * damping + u_wind * u_dt;
        state.w = state.w * damping + u_gravity * u_dt;
        state.x += state.z * u_dt;
        state.y += state.w * u_dt;
    }

    v_state = state;
    v_meta = meta;
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Pour capturer ces deux sorties, le programme de mise à jour est lié avec{' '}
                        <code>
                            transformFeedbackVaryings(program, ['v_state', 'v_meta'],
                            INTERLEAVED_ATTRIBS)
                        </code>{' '}
                        <strong>avant</strong> <code>linkProgram</code>. Le pass lui-même ne
                        rasterise rien : on active <code>RASTERIZER_DISCARD</code>, on lie le buffer
                        cible au point de transform feedback, puis{' '}
                        <code>beginTransformFeedback(POINTS)</code> +{' '}
                        <code>drawArrays(POINTS, 0, capacity)</code>. On désactive ensuite le
                        discard, on délien le buffer et on échange courant et suivant.
                    </p>
                    <div className="callout callout--warm">
                        <p className="callout-title">Un buffer ne peut pas être lié deux fois</p>
                        <p>
                            Le buffer cible (celui qu'on écrit) ne doit pas être lié à{' '}
                            <code>ARRAY_BUFFER</code> au moment du{' '}
                            <code>bindBufferBase(TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer)</code>.
                            On termine donc la mise à jour par{' '}
                            <code>bindBufferBase(..., null)</code> et on remet{' '}
                            <code>ARRAY_BUFFER</code> à <code>null</code> avant de lier la cible.
                            Comme les attributs changent de diviseur entre update et rendu (0 contre
                            1), on garde deux VAO par buffer : une pour lire en <code>POINTS</code>,
                            une pour dessiner les quads instanciés.
                        </p>
                    </div>
                    <figure className="code-figure">
                        <figcaption>Le ping-pong dans advance()</figcaption>
                        <pre aria-label="Séquence de update et swap">
                            <code>{`gl.useProgram(updateProgram);
// ... uniformes dt, preset, vent ...
gl.bindBuffer(gl.ARRAY_BUFFER, null);
gl.bindVertexArray(readUpdateVao);
gl.enable(gl.RASTERIZER_DISCARD);
gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, transformFeedback);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer);
gl.beginTransformFeedback(gl.POINTS);
gl.drawArrays(gl.POINTS, 0, capacity);
gl.endTransformFeedback();
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
gl.disable(gl.RASTERIZER_DISCARD);
gl.bindVertexArray(null);
// swap readBuffer <-> writeBuffer et leurs VAO update/render`}</code>
                        </pre>
                    </figure>
                </section>

                <section aria-labelledby="rendu">
                    <h2 id="rendu">Dessiner depuis le même tampon</h2>
                    <p>
                        Le pass de rendu ne reçoit plus de tableau de particules : il lit
                        directement le buffer d'état courant avec <code>a_state</code> et{' '}
                        <code>a_meta</code> en diviseur 1, plus le quad unité <code>a_corner</code>{' '}
                        en diviseur 0. Pour chaque instance, le vertex shader calcule :
                    </p>
                    <ul>
                        <li>
                            <code>t = clamp(age / lifetime, 0, 1)</code> et une particule morte ou
                            pas encore née reçoit un rayon nul (le quad dégénère, aucun pixel n'est
                            écrit) ;
                        </li>
                        <li>
                            l'alpha <code>sin(t · π) · peakAlpha</code> et le rayon{' '}
                            <code>mix(startRadius, endRadius, t)</code> ;
                        </li>
                        <li>
                            la couleur en échantillonnant une petite texture 64×1 construite sur le
                            CPU avec <code>sampleGradient</code> à chaque changement de preset.
                        </li>
                    </ul>
                    <p>
                        Le fragment shader garde le même falloff radial que la leçon 08, et le
                        mélange reste lu dans <code>preset.blendMode</code> (<code>lighter</code> →{' '}
                        <code>SRC_ALPHA, ONE</code> ; <code>source-over</code> →{' '}
                        <code>SRC_ALPHA, ONE_MINUS_SRC_ALPHA</code>). Un seul{' '}
                        <code>drawArraysInstanced(TRIANGLE_STRIP, 0, 4, capacity)</code> dessine
                        tout le pool, particules mortes comprises, mais à coût infime.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            gpuRender.vert.glsl — couleur et enveloppe depuis l'état
                        </figcaption>
                        <pre aria-label="Vertex shader de rendu GPU">
                            <code>{`#version 300 es
precision highp float;

in vec2 a_corner;
in vec4 a_state;
in vec4 a_meta;

uniform vec2 u_resolution;
uniform float u_startRadius;
uniform float u_endRadius;
uniform float u_peakAlpha;
uniform sampler2D u_gradient;

out vec2 v_corner;
out vec4 v_color;

void main() {
    float age = a_meta.x;
    float lifetime = a_meta.y;
    bool alive = age >= 0.0 && age < lifetime;
    float t = alive ? clamp(age / max(lifetime, 0.0001), 0.0, 1.0) : 1.0;
    float alpha = alive ? sin(t * 3.14159265) * u_peakAlpha : 0.0;
    float radius = alive ? mix(u_startRadius, u_endRadius, t) : 0.0;
    vec3 color = textureLod(u_gradient, vec2(t, 0.5), 0.0).rgb;

    vec2 center = vec2(
        a_state.x / u_resolution.x * 2.0 - 1.0,
        1.0 - a_state.y / u_resolution.y * 2.0
    );
    vec2 offset = a_corner * radius
        * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);

    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = vec4(color, alpha);
}`}</code>
                        </pre>
                    </figure>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Comparer les moteurs en direct</h2>
                    <p>
                        Le démo ci-dessous lance le preset <strong>Brasier</strong> (48 000
                        émissions par seconde, ≈ 40 000 particules vivantes) sur le moteur{' '}
                        <strong>GPU</strong> puis sur le <strong>CPU</strong>. Regarde les fps et la
                        population ; le pool GPU indique la taille du tampon d'état, et le vent
                        déplace les particules sans réinitialiser le pool.
                    </p>
                    <GpuDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                2. Pourquoi le moteur GPU échange-t-il deux tampons d'état à chaque
                                frame ?
                            </>
                        }
                        options={[
                            {
                                id: 'a',
                                label: <>Un tampon ne peut être lu et écrit simultanément</>,
                            },
                            {
                                id: 'b',
                                label: <>Le GPU exige deux tampons pour compiler ses shaders</>,
                            },
                            {
                                id: 'c',
                                label: <>Le navigateur interdit les mises à jour en place</>,
                            },
                        ]}
                        explanation={
                            <>
                                Le vertex shader lit l'état courant et transform feedback écrit le
                                nouvel état dans un autre buffer. Une fois le pass terminé, on
                                échange les rôles : le tampon fraîchement écrit devient la source du
                                rendu et de la mise à jour suivante, sans jamais copier les données.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise09">Exercice 09</ExerciseLink> dans
                        le sélecteur de scénario. Le point de départ est un scénario fonctionnel sur
                        le moteur CPU + renderer WebGL2 : presets (dont <strong>Brasier</strong>, 48
                        000 émissions par seconde), vent, et un sélecteur <strong>Moteur</strong>{' '}
                        CPU/GPU déjà présent dans <code>Controls.tsx</code> mais pas encore branché.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Extraire le contrat de moteur</strong>
                            <span>
                                Crée <code>src/runtime/particleEngine.ts</code> avec{' '}
                                <code>EngineKind</code> et <code>ParticleEngine</code>, puis{' '}
                                <code>src/runtime/cpuParticleEngine.ts</code> qui emballe{' '}
                                <code>createParticleSystem</code> et un{' '}
                                <code>ParticleRenderer</code> existant.
                            </span>
                        </li>
                        <li>
                            <strong>Basculer le hook sur les moteurs</strong>
                            <span>
                                Ajoute <code>engine?: EngineKind</code> à{' '}
                                <code>ParticleCanvasOptions</code>, construis{' '}
                                <code>createGpuParticleEngine</code> ou{' '}
                                <code>
                                    createCpuParticleEngine(createRenderer(rendererKind)(canvas),
                                    Math.random)
                                </code>{' '}
                                dans l'effet, remplace renderer + système par{' '}
                                <code>engine.setPreset/advance/draw/dispose</code> et ajoute{' '}
                                <code>engineKind</code> aux dépendances de l'effet.
                            </span>
                        </li>
                        <li>
                            <strong>Écrire le moteur GPU</strong>
                            <span>
                                Crée <code>src/render/gpuParticleEngine.ts</code> et ses shaders (
                                <code>gpuUpdate.vert.glsl</code>, <code>gpuRender.vert.glsl</code>,{' '}
                                <code>gpuRender.frag.glsl</code>, plus un fragment vide pour
                                l'update). Buffer d'état de 8 floats, capacité dérivée de{' '}
                                <code>emitRate × lifetime.max × 1.15</code>, deux buffers A/B, un{' '}
                                <code>WebGLTransformFeedback</code>, deux programmes et une texture
                                LUT de dégradé de 64 pixels mise à jour dans <code>setPreset</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Brancher la scène</strong>
                            <span>
                                Dans <code>exercise09/Scene.tsx</code>, lis <code>useEngine()</code>
                                , passe <code>engine</code> et <code>renderer: 'webgl'</code> au
                                hook, mets <code>key={`{engine}`}</code> sur le canvas. Garde{' '}
                                <code>preset: getEffectEntry(effectPresetId)</code> tel quel, sans
                                spread, pour conserver une référence stable.
                            </span>
                        </li>
                        <li>
                            <strong>Tester dans le navigateur</strong>
                            <span>
                                Compare <strong>Brasier</strong> en CPU puis en GPU, bouge le vent,
                                change d'effet, redimensionne, reviens au moteur CPU : le rendu doit
                                rester identique en apparence, avec beaucoup plus de fps et une
                                population dix fois plus grande côté GPU. Aucune erreur console,
                                puis lance <code>vp -C packages/partickle build</code>.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <figure className="code-figure">
                                <figcaption>src/runtime/particleEngine.ts</figcaption>
                                <pre aria-label="Solution particleEngine.ts">
                                    <code>{`import type { EffectPresetDefinition } from '../core/preset';
import type { Viewport } from './particleSystem';

export type EngineKind = 'cpu' | 'gpu';

export interface ParticleEngine {
    resize(width: number, height: number, dpr: number): void;
    setPreset(preset: EffectPresetDefinition): void;
    advance(
        dt: number,
        preset: EffectPresetDefinition,
        viewport: Viewport,
        wind?: number,
    ): void;
    draw(): void;
    dispose(): void;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/runtime/cpuParticleEngine.ts</figcaption>
                                <pre aria-label="Solution cpuParticleEngine.ts">
                                    <code>{`import type { ParticleRenderer } from '../render/renderer';
import type { ParticleEngine } from './particleEngine';
import { createParticleSystem } from './particleSystem';

export function createCpuParticleEngine(
    renderer: ParticleRenderer,
    rand: () => number,
): ParticleEngine {
    const system = createParticleSystem(rand);

    return {
        resize(width, height, dpr) {
            renderer.resize(width, height, dpr);
        },
        setPreset(preset) {
            renderer.setPreset(preset);
            system.reset();
        },
        advance(dt, preset, viewport, wind) {
            system.advance(dt, preset, viewport, wind);
        },
        draw() {
            renderer.draw(system.particles);
        },
        dispose() {
            renderer.dispose();
        },
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/react/useParticleCanvas.ts</figcaption>
                                <pre aria-label="Solution useParticleCanvas.ts">
                                    <code>{`import { useEffect, useEffectEvent, useRef } from 'react';
import type { RefObject } from 'react';

import type { EffectPresetDefinition } from '../core/preset';
import { createGpuParticleEngine } from '../render/gpuParticleEngine';
import type { RendererKind } from '../render/renderer';
import { createRenderer } from '../render/renderer';
import { createCpuParticleEngine } from '../runtime/cpuParticleEngine';
import type { EngineKind, ParticleEngine } from '../runtime/particleEngine';

const MAX_DT = 1 / 30;

export interface ParticleCanvasOptions {
    readonly preset: EffectPresetDefinition;
    readonly wind?: number;
    readonly renderer?: RendererKind;
    readonly engine?: EngineKind;
}

export function useParticleCanvas(
    options: ParticleCanvasOptions,
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readOptions = useEffectEvent(() => options);
    const rendererKind = options.renderer ?? 'canvas2d';
    const engineKind = options.engine ?? 'cpu';

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const engine: ParticleEngine =
            engineKind === 'gpu'
                ? createGpuParticleEngine(canvas)
                : createCpuParticleEngine(createRenderer(rendererKind)(canvas), Math.random);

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
            engine.resize(width, height, dpr);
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
                engine.setPreset(preset);
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            engine.advance(dt, preset, { width, height }, wind);
            engine.draw();
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            engine.dispose();
        };
    }, [engineKind, rendererKind]);

    return canvasRef;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/render/gpuUpdate.vert.glsl</figcaption>
                                <pre aria-label="Solution gpuUpdate.vert.glsl">
                                    <code>{`#version 300 es
precision highp float;

in vec4 a_state;
in vec4 a_meta;

uniform float u_dt;
uniform vec2 u_resolution;
uniform float u_originY;
uniform float u_cycle;
uniform float u_gravity;
uniform float u_drag;
uniform float u_wind;
uniform float u_angle;
uniform float u_spread;
uniform vec2 u_speed;
uniform vec2 u_lifetime;
uniform float u_originSpreadX;

out vec4 v_state;
out vec4 v_meta;

float hash(float n) {
    return fract(sin(n * 12.9898) * 43758.5453);
}

void spawn(inout vec4 state, inout vec4 meta, float seed) {
    float angle = u_angle + (hash(seed + 17.0) - 0.5) * u_spread;
    float speed = mix(u_speed.x, u_speed.y, hash(seed + 41.0));
    float lifetime = mix(u_lifetime.x, u_lifetime.y, hash(seed + 73.0));

    state = vec4(
        u_resolution.x * 0.5 + (hash(seed + 1.0) - 0.5) * u_originSpreadX,
        u_resolution.y * u_originY,
        cos(angle) * speed,
        sin(angle) * speed
    );
    meta = vec4(0.0, lifetime, seed, 0.0);
}

void main() {
    vec4 state = a_state;
    vec4 meta = a_meta;
    float age = meta.x + u_dt;
    float seed = meta.z;

    if (age >= u_cycle) {
        age -= u_cycle;
        seed = mod(seed + 1.0, 4096.0);
        spawn(state, meta, seed);
    }
    meta.x = age;

    if (age >= 0.0 && age < meta.y) {
        float damping = exp(-u_drag * u_dt);
        state.z = state.z * damping + u_wind * u_dt;
        state.w = state.w * damping + u_gravity * u_dt;
        state.x += state.z * u_dt;
        state.y += state.w * u_dt;
    }

    v_state = state;
    v_meta = meta;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/render/gpuRender.vert.glsl</figcaption>
                                <pre aria-label="Solution gpuRender.vert.glsl">
                                    <code>{`#version 300 es
precision highp float;

in vec2 a_corner;
in vec4 a_state;
in vec4 a_meta;

uniform vec2 u_resolution;
uniform float u_startRadius;
uniform float u_endRadius;
uniform float u_peakAlpha;
uniform sampler2D u_gradient;

out vec2 v_corner;
out vec4 v_color;

void main() {
    float age = a_meta.x;
    float lifetime = a_meta.y;
    bool alive = age >= 0.0 && age < lifetime;
    float t = alive ? clamp(age / max(lifetime, 0.0001), 0.0, 1.0) : 1.0;
    float alpha = alive ? sin(t * 3.14159265) * u_peakAlpha : 0.0;
    float radius = alive ? mix(u_startRadius, u_endRadius, t) : 0.0;
    vec3 color = textureLod(u_gradient, vec2(t, 0.5), 0.0).rgb;

    vec2 center = vec2(
        a_state.x / u_resolution.x * 2.0 - 1.0,
        1.0 - a_state.y / u_resolution.y * 2.0
    );
    vec2 offset = a_corner * radius
        * vec2(2.0 / u_resolution.x, -2.0 / u_resolution.y);

    gl_Position = vec4(center + offset, 0.0, 1.0);
    v_corner = a_corner;
    v_color = vec4(color, alpha);
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/render/gpuRender.frag.glsl</figcaption>
                                <pre aria-label="Solution gpuRender.frag.glsl">
                                    <code>{`#version 300 es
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
                            <figure className="code-figure">
                                <figcaption>src/render/gpuParticleEngine.ts</figcaption>
                                <pre aria-label="Solution gpuParticleEngine.ts">
                                    <code>{`import type { Rgb } from '../core/color';
import { hexToRgb, sampleGradient } from '../core/color';
import type { EffectPresetDefinition } from '../core/preset';
import type { Viewport } from '../runtime/particleSystem';
import type { ParticleEngine } from '../runtime/particleEngine';
import FRAGMENT_SHADER_SOURCE from './gpuRender.frag.glsl?raw';
import VERTEX_SHADER_SOURCE from './gpuRender.vert.glsl?raw';
import UPDATE_VERTEX_SHADER_SOURCE from './gpuUpdate.vert.glsl?raw';

const FLOATS_PER_PARTICLE = 8;
const STRIDE = FLOATS_PER_PARTICLE * 4;
const GRADIENT_STEPS = 64;
const POOL_MARGIN = 1.15;
const UPDATE_FRAGMENT_SHADER_SOURCE = \`#version 300 es
precision mediump float;
void main() {}\`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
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

function createProgram(
    gl: WebGL2RenderingContext,
    vertexSource: string,
    fragmentSource: string,
    varyings?: readonly string[],
): WebGLProgram {
    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();

    if (program === null) {
        throw new Error("Can't create WebGL program");
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);

    if (varyings !== undefined) {
        gl.transformFeedbackVaryings(program, [...varyings], gl.INTERLEAVED_ATTRIBS);
    }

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

function requireBuffer(buffer: WebGLBuffer | null): WebGLBuffer {
    if (buffer === null) {
        throw new Error("Can't create WebGL buffer");
    }

    return buffer;
}

function requireVao(vao: WebGLVertexArrayObject | null): WebGLVertexArrayObject {
    if (vao === null) {
        throw new Error("Can't create WebGL vertex array");
    }

    return vao;
}

function createStateVao(
    gl: WebGL2RenderingContext,
    buffer: WebGLBuffer,
    stateLocation: number,
    metaLocation: number,
    divisor: number,
): WebGLVertexArrayObject {
    const vao = requireVao(gl.createVertexArray());

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(stateLocation);
    gl.vertexAttribPointer(stateLocation, 4, gl.FLOAT, false, STRIDE, 0);
    gl.vertexAttribDivisor(stateLocation, divisor);
    gl.enableVertexAttribArray(metaLocation);
    gl.vertexAttribPointer(metaLocation, 4, gl.FLOAT, false, STRIDE, 16);
    gl.vertexAttribDivisor(metaLocation, divisor);
    gl.bindVertexArray(null);

    return vao;
}

function buildGradient(stops: readonly Rgb[]): Uint8Array {
    const data = new Uint8Array(GRADIENT_STEPS * 4);

    for (let i = 0; i < GRADIENT_STEPS; i += 1) {
        const t = i / (GRADIENT_STEPS - 1);
        const color = sampleGradient(stops, t);
        const offset = i * 4;

        data[offset] = color.r;
        data[offset + 1] = color.g;
        data[offset + 2] = color.b;
        data[offset + 3] = 255;
    }

    return data;
}

function computeCapacity(preset: EffectPresetDefinition): number {
    const rate = Math.max(preset.emitRate, 0.001);

    return Math.max(1, Math.ceil(rate * preset.emitter.lifetime.max * POOL_MARGIN));
}

function createInitialState(
    capacity: number,
    cycleDuration: number,
    preset: EffectPresetDefinition,
    width: number,
    height: number,
    rand: () => number,
): Float32Array {
    const data = new Float32Array(capacity * FLOATS_PER_PARTICLE);
    const originX = width * 0.5;
    const originY = height * preset.originY;
    const { emitter } = preset;

    for (let i = 0; i < capacity; i += 1) {
        const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
        const speed = emitter.speed.min + (emitter.speed.max - emitter.speed.min) * rand();
        const lifetime =
            emitter.lifetime.min + (emitter.lifetime.max - emitter.lifetime.min) * rand();
        const offset = i * FLOATS_PER_PARTICLE;

        data[offset] = originX + (rand() - 0.5) * emitter.originSpreadX;
        data[offset + 1] = originY;
        data[offset + 2] = Math.cos(angle) * speed;
        data[offset + 3] = Math.sin(angle) * speed;
        data[offset + 4] = (i / capacity) * cycleDuration - cycleDuration;
        data[offset + 5] = lifetime;
        data[offset + 6] = rand() * 4096;
    }

    return data;
}

export function createGpuParticleEngine(
    canvas: HTMLCanvasElement,
    rand: () => number = Math.random,
): ParticleEngine {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });

    if (gl === null) {
        throw new Error("Can't load WebGL2 context");
    }

    const updateProgram = createProgram(
        gl,
        UPDATE_VERTEX_SHADER_SOURCE,
        UPDATE_FRAGMENT_SHADER_SOURCE,
        ['v_state', 'v_meta'],
    );
    const renderProgram = createProgram(gl, VERTEX_SHADER_SOURCE, FRAGMENT_SHADER_SOURCE);

    const updateStateLocation = gl.getAttribLocation(updateProgram, 'a_state');
    const updateMetaLocation = gl.getAttribLocation(updateProgram, 'a_meta');
    const updateUniforms = {
        dt: gl.getUniformLocation(updateProgram, 'u_dt'),
        resolution: gl.getUniformLocation(updateProgram, 'u_resolution'),
        originY: gl.getUniformLocation(updateProgram, 'u_originY'),
        cycle: gl.getUniformLocation(updateProgram, 'u_cycle'),
        gravity: gl.getUniformLocation(updateProgram, 'u_gravity'),
        drag: gl.getUniformLocation(updateProgram, 'u_drag'),
        wind: gl.getUniformLocation(updateProgram, 'u_wind'),
        angle: gl.getUniformLocation(updateProgram, 'u_angle'),
        spread: gl.getUniformLocation(updateProgram, 'u_spread'),
        speed: gl.getUniformLocation(updateProgram, 'u_speed'),
        lifetime: gl.getUniformLocation(updateProgram, 'u_lifetime'),
        originSpreadX: gl.getUniformLocation(updateProgram, 'u_originSpreadX'),
    };
    const renderStateLocation = gl.getAttribLocation(renderProgram, 'a_state');
    const renderMetaLocation = gl.getAttribLocation(renderProgram, 'a_meta');
    const renderCornerLocation = gl.getAttribLocation(renderProgram, 'a_corner');
    const renderUniforms = {
        resolution: gl.getUniformLocation(renderProgram, 'u_resolution'),
        startRadius: gl.getUniformLocation(renderProgram, 'u_startRadius'),
        endRadius: gl.getUniformLocation(renderProgram, 'u_endRadius'),
        peakAlpha: gl.getUniformLocation(renderProgram, 'u_peakAlpha'),
        gradient: gl.getUniformLocation(renderProgram, 'u_gradient'),
    };

    const transformFeedback = gl.createTransformFeedback();
    const gradientTexture = gl.createTexture();
    const quadBuffer = requireBuffer(gl.createBuffer());
    const stateBufferA = requireBuffer(gl.createBuffer());
    const stateBufferB = requireBuffer(gl.createBuffer());

    if (transformFeedback === null || gradientTexture === null) {
        throw new Error("Can't create WebGL resources");
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    const updateVaoA = createStateVao(
        gl,
        stateBufferA,
        updateStateLocation,
        updateMetaLocation,
        0,
    );
    const updateVaoB = createStateVao(
        gl,
        stateBufferB,
        updateStateLocation,
        updateMetaLocation,
        0,
    );
    const renderVaoA = createStateVao(
        gl,
        stateBufferA,
        renderStateLocation,
        renderMetaLocation,
        1,
    );
    const renderVaoB = createStateVao(
        gl,
        stateBufferB,
        renderStateLocation,
        renderMetaLocation,
        1,
    );

    for (const vao of [renderVaoA, renderVaoB]) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.enableVertexAttribArray(renderCornerLocation);
        gl.vertexAttribPointer(renderCornerLocation, 2, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(renderCornerLocation, 0);
    }

    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, gradientTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);

    let width = 0;
    let height = 0;
    let capacity = 0;
    let cycleDuration = 1;
    let preset: EffectPresetDefinition | null = null;
    let needsReset = false;
    let initialized = false;
    let disposed = false;
    let readBuffer = stateBufferA;
    let writeBuffer = stateBufferB;
    let readUpdateVao = updateVaoA;
    let writeUpdateVao = updateVaoB;
    let readRenderVao = renderVaoA;
    let writeRenderVao = renderVaoB;

    const initializeState = () => {
        if (preset === null || width === 0 || height === 0) {
            return;
        }

        capacity = computeCapacity(preset);
        cycleDuration = capacity / Math.max(preset.emitRate, 0.001);
        const initial = createInitialState(
            capacity,
            cycleDuration,
            preset,
            width,
            height,
            rand,
        );

        gl.bindBuffer(gl.ARRAY_BUFFER, stateBufferA);
        gl.bufferData(gl.ARRAY_BUFFER, initial, gl.DYNAMIC_COPY);
        gl.bindBuffer(gl.ARRAY_BUFFER, stateBufferB);
        gl.bufferData(gl.ARRAY_BUFFER, capacity * STRIDE, gl.DYNAMIC_COPY);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        readBuffer = stateBufferA;
        writeBuffer = stateBufferB;
        readUpdateVao = updateVaoA;
        writeUpdateVao = updateVaoB;
        readRenderVao = renderVaoA;
        writeRenderVao = renderVaoB;
        initialized = true;
        needsReset = false;
    };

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
            needsReset = true;
            const pixels = buildGradient(nextPreset.stops);

            gl.bindTexture(gl.TEXTURE_2D, gradientTexture);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA8,
                GRADIENT_STEPS,
                1,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                pixels,
            );
            gl.bindTexture(gl.TEXTURE_2D, null);
        },
        advance(dt, _preset, _viewport, wind) {
            if (disposed || preset === null) {
                return;
            }

            if (needsReset || !initialized) {
                initializeState();
            }

            if (!initialized) {
                return;
            }

            gl.useProgram(updateProgram);
            gl.uniform1f(updateUniforms.dt, dt);
            gl.uniform2f(updateUniforms.resolution, width, height);
            gl.uniform1f(updateUniforms.originY, preset.originY);
            gl.uniform1f(updateUniforms.cycle, cycleDuration);
            gl.uniform1f(updateUniforms.gravity, preset.forces.gravity);
            gl.uniform1f(updateUniforms.drag, preset.forces.drag);
            gl.uniform1f(updateUniforms.wind, wind ?? preset.forces.wind);
            gl.uniform1f(updateUniforms.angle, preset.emitter.angle);
            gl.uniform1f(updateUniforms.spread, preset.emitter.spread);
            gl.uniform2f(
                updateUniforms.speed,
                preset.emitter.speed.min,
                preset.emitter.speed.max,
            );
            gl.uniform2f(
                updateUniforms.lifetime,
                preset.emitter.lifetime.min,
                preset.emitter.lifetime.max,
            );
            gl.uniform1f(updateUniforms.originSpreadX, preset.emitter.originSpreadX);

            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            gl.bindVertexArray(readUpdateVao);
            gl.enable(gl.RASTERIZER_DISCARD);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, transformFeedback);
            gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer);
            gl.beginTransformFeedback(gl.POINTS);
            gl.drawArrays(gl.POINTS, 0, capacity);
            gl.endTransformFeedback();
            gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
            gl.disable(gl.RASTERIZER_DISCARD);
            gl.bindVertexArray(null);

            const previousBuffer = readBuffer;
            readBuffer = writeBuffer;
            writeBuffer = previousBuffer;
            const previousUpdate = readUpdateVao;
            readUpdateVao = writeUpdateVao;
            writeUpdateVao = previousUpdate;
            const previousRender = readRenderVao;
            readRenderVao = writeRenderVao;
            writeRenderVao = previousRender;
        },
        draw() {
            if (disposed || preset === null || !initialized) {
                return;
            }

            const background = hexToRgb(preset.background);

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(background.r / 255, background.g / 255, background.b / 255, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(renderProgram);
            gl.uniform2f(renderUniforms.resolution, width, height);
            gl.uniform1f(renderUniforms.startRadius, preset.startRadius);
            gl.uniform1f(renderUniforms.endRadius, preset.endRadius);
            gl.uniform1f(renderUniforms.peakAlpha, preset.peakAlpha);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, gradientTexture);
            gl.uniform1i(renderUniforms.gradient, 0);
            gl.enable(gl.BLEND);
            gl.blendFunc(
                gl.SRC_ALPHA,
                preset.blendMode === 'lighter' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA,
            );
            gl.bindVertexArray(readRenderVao);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, capacity);
            gl.bindVertexArray(null);
        },
        dispose() {
            if (disposed) {
                return;
            }

            disposed = true;
            gl.deleteTransformFeedback(transformFeedback);
            gl.deleteTexture(gradientTexture);
            gl.deleteBuffer(quadBuffer);
            gl.deleteBuffer(stateBufferA);
            gl.deleteBuffer(stateBufferB);
            gl.deleteVertexArray(updateVaoA);
            gl.deleteVertexArray(updateVaoB);
            gl.deleteVertexArray(renderVaoA);
            gl.deleteVertexArray(renderVaoB);
            gl.deleteProgram(updateProgram);
            gl.deleteProgram(renderProgram);
        },
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/scenarios/exercise09/Scene.tsx</figcaption>
                                <pre aria-label="Solution exercise09 Scene.tsx">
                                    <code>{`import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getEffectEntry } from './effects';
import { useEffectPreset, useEngine, useWind } from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const wind = useWind();
    const engine = useEngine();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        wind,
        renderer: 'webgl',
        engine,
    });

    return (
        <canvas
            key={engine}
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
        />
    );
}`}</code>
                                </pre>
                            </figure>
                        </details>
                    </div>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis la section « Now let's do it with transform feedback » de{' '}
                        <a
                            href="https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>WebGL2 Fundamentals — GPGPU</cite>
                        </a>{' '}
                        et l'exemple de particules associé : il montre exactement le ping-pong de
                        buffers et la boucle <code>bindTransformFeedback → drawArrays → swap</code>.
                        Garde aussi{' '}
                        <a
                            href="https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/transformFeedbackVaryings"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>MDN — transformFeedbackVaryings()</cite>
                        </a>{' '}
                        pour l'ordre d'appel avant <code>linkProgram</code>.
                    </p>
                    <p>
                        Garde sous la main la fiche{' '}
                        <ClassroomLink to="reference/gpu-simulation">
                            Simulation GPU &amp; transform feedback
                        </ClassroomLink>{' '}
                        et celle du{' '}
                        <ClassroomLink to="reference/webgl-renderer">
                            renderer WebGL2 &amp; instancing
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur transform feedback, le ping-pong, les bindings de buffers
                        ou l'envie de descendre encore d'un niveau (textures flottantes, compute
                        shaders, collisions GPU) ? Demande-moi : je suis ton professeur.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise09">
                                Exercice 09 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson08">
                                ← Leçon 08 : Un renderer WebGL derrière le même contrat
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/gpu-simulation">
                                Référence : simulation GPU &amp; transform feedback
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
