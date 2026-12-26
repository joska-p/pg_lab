import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { ForceFieldDemo } from '../components/ForceFieldDemo';
import { Quiz } from '../components/Quiz';

export function Lesson10() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 10 · packages/partickle</p>
                <h1>Des champs de forces interactifs</h1>
                <p className="lede">
                    La gravité et le vent donnent la même accélération à toutes les particules. Un
                    champ de forces, lui, répond à la question « quelle accélération subit-on ici ?
                    ». On ajoute maintenant trois briques — un tourbillon, un flux animé et un
                    aimant sous le curseur — au noyau et au shader de mise à jour GPU, sans toucher
                    au contrat des moteurs.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 8 min</li>
                    <li>Pratique ≈ 35 min</li>
                    <li>Champs de vecteurs</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>core/forceField.ts</code> échantillonne un champ pur, le
                        shader <code>gpuUpdate.vert.glsl</code> applique exactement les mêmes
                        formules, le pointeur du canvas est transmis sans re-render, et{' '}
                        <code>exercise10</code> fait tourbillonner <strong>Nébuleuse</strong> et
                        attire les particules sous le curseur.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point clé de la leçon 09, tiré de mémoire avant de continuer.</p>
                    <Quiz
                        answer="b"
                        question={
                            <>
                                1. Depuis la leçon 09, où vit l'état complet d'une particule du
                                moteur GPU ?
                            </>
                        }
                        options={[
                            {
                                id: 'a',
                                label: <>Dans un tableau JavaScript téléversé à chaque frame</>,
                            },
                            { id: 'b', label: <>Dans un tampon GPU lu et écrit par les shaders</> },
                            {
                                id: 'c',
                                label: <>Dans une texture RGBA échantillonnée par le rendu</>,
                            },
                        ]}
                        explanation={
                            <>
                                Le moteur GPU ne renvoie plus les particules au CPU : un tampon
                                d'état de 8 floats par particule est lu par le shader de mise à
                                jour, écrit dans le second tampon par transform feedback, puis
                                échangé à chaque frame. Le rendu lit le même tampon.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="champ">
                    <h2 id="champ">Deux forces uniformes, un champ</h2>
                    <p>
                        <code>gravity</code> et <code>wind</code> sont des forces{' '}
                        <strong>uniformes</strong> : tous les points de l'écran reçoivent le même
                        vecteur. C'est suffisant pour une flamme ou de la fumée, mais aucune
                        particule ne « voit » où elle est. Un <strong>champ de forces</strong> est
                        une fonction qui associe à chaque position une accélération :
                    </p>
                    <div className="formula">
                        <div>F(x, y) → (fx, fy)</div>
                        <div>
                            <span className="comment">
                                &#47;&#47; chaque particule échantillonne le champ à SA position
                            </span>
                        </div>
                        <div>ax ← wind + F.x</div>
                        <div>ay ← gravity + F.y</div>
                    </div>
                    <p>
                        Comme les forces s'additionnent, un champ n'est pas un nouveau système :
                        c'est une accélération de plus ajoutée à <code>wind</code> et{' '}
                        <code>gravity</code> avant l'amortissement par la traînée. Le champ est
                        évalué à la position <em>courante</em> de la particule, puis le pas
                        semi-implicite habituel s'applique :
                    </p>
                    <div className="formula" aria-label="Pas semi-implicite avec champ">
                        <div>d ← exp(-drag · dt)</div>
                        <div>vx ← vx · d + (wind + F.x) · dt</div>
                        <div>vy ← vy · d + (gravity + F.y) · dt</div>
                        <div>x ← x + vx · dt</div>
                        <div>y ← y + vy · dt</div>
                    </div>
                    <p>
                        Le champ a donc besoin de contexte : le <strong>temps</strong> écoulé pour
                        animer un flux, la <strong>position du pointeur</strong> pour l'aimant, et
                        le <strong>centre du viewport</strong> pour le tourbillon. Ces entrées
                        restent explicites : le noyau demeure pur, le shell fournit le temps et le
                        pointeur. Pour la visualisation et l'intuition, garde sous la main la
                        section{' '}
                        <a
                            href="https://natureofcode.com/autonomous-agents/#flow-fields"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Flow Fields</cite> de The Nature of Code
                        </a>
                        .
                    </p>
                </section>

                <section aria-labelledby="briques">
                    <h2 id="briques">Trois briques, une seule fonction</h2>
                    <p>
                        Un champ est une somme de briques indépendantes. Chacune produit une
                        accélération en px/s² et vaut zéro quand son réglage est nul ; on peut donc
                        toutes les activer sans branchement supplémentaire.
                    </p>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Brique</th>
                                    <th>Idée</th>
                                    <th>Formule (p = position)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <strong>Tourbillon</strong>
                                    </td>
                                    <td>
                                        Accélération tangentielle autour du centre, qui s'éteint
                                        au-delà du rayon R.
                                    </td>
                                    <td>
                                        d = p − centre ; r = |d| ; f = max(0, 1 − r/R)² ; F = vortex
                                        · f · (−d.y, d.x) / max(r, 1)
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Flux</strong>
                                    </td>
                                    <td>
                                        Ondes lisses animées par le temps, qui tourbillonnent sans
                                        créer ni accumuler de matière.
                                    </td>
                                    <td>
                                        a = x·scale + t·speed ; b = y·scale + 0,7·t·speed ; F = flow
                                        · (−sin a · sin b, −cos a · cos b)
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Curseur</strong>
                                    </td>
                                    <td>
                                        Aimant radial autour du pointeur : positif il attire,
                                        négatif il repousse.
                                    </td>
                                    <td>
                                        d = pointeur − p ; r = |d| ; f = max(0, 1 − r/R)² ; F =
                                        pointer · f · d / max(r, 1)
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p>
                        Pourquoi ce flux n'a-t-il ni source ni puits ? Ses deux composantes sont le
                        rotationnel d'un potentiel sinusoïdal, ce qui rend sa divergence nulle :
                        <code>∂Fx/∂x + ∂Fy/∂y = 0</code>. Les particules s'y déplacent le long de
                        courbes fermées sans s'entasser. Pour un flux encore plus organique, on
                        remplace le potentiel trigonométrique par du bruit de Perlin avant de
                        prendre le rotationnel : c'est le <em>curl noise</em> de{' '}
                        <a
                            href="https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Bridson, Hourihan &amp; Nordenstam (2007)</cite>
                        </a>
                        .
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            core/forceField.ts — le champ pur, sans DOM ni horloge
                        </figcaption>
                        <pre aria-label="Solution forceField.ts">
                            <code>{`export interface Point {
    readonly x: number;
    readonly y: number;
}

export interface ForceField {
    readonly vortex: number;
    readonly flow: number;
    readonly pointer: number;
    readonly radius: number;
    readonly scale: number;
    readonly speed: number;
}

export const NO_FORCE_FIELD: ForceField = {
    vortex: 0,
    flow: 0,
    pointer: 0,
    radius: 220,
    scale: 0.008,
    speed: 1.4,
};

export interface ForceFieldContext {
    readonly time: number;
    readonly pointer: Point | null;
    readonly center: Point;
}

export function sampleForceField(
    field: ForceField,
    x: number,
    y: number,
    context: ForceFieldContext,
): Point {
    let fx = 0;
    let fy = 0;

    if (field.vortex !== 0) {
        const dx = x - context.center.x;
        const dy = y - context.center.y;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / Math.max(field.radius, 1));
        const factor = (field.vortex * falloff * falloff) / Math.max(distance, 1);

        fx += -dy * factor;
        fy += dx * factor;
    }

    if (field.flow !== 0) {
        const a = x * field.scale + context.time * field.speed;
        const b = y * field.scale + context.time * field.speed * 0.7;

        fx += -field.flow * Math.sin(a) * Math.sin(b);
        fy += -field.flow * Math.cos(a) * Math.cos(b);
    }

    if (field.pointer !== 0 && context.pointer !== null) {
        const dx = context.pointer.x - x;
        const dy = context.pointer.y - y;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / Math.max(field.radius, 1));
        const factor = (field.pointer * falloff * falloff) / Math.max(distance, 1);

        fx += dx * factor;
        fy += dy * factor;
    }

    return { x: fx, y: fy };
}`}</code>
                        </pre>
                    </figure>
                    <div className="callout callout--warm">
                        <p className="callout-title">Le piège du centre</p>
                        <p>
                            <code>max(distance, 1)</code> et <code>max(field.radius, 1)</code> ne
                            sont pas cosmétiques : au centre du tourbillon ou sous le pointeur, la
                            distance peut valoir 0 ou être très petite. Sans borne, on divise par
                            zéro et le shader propage des <code>NaN</code> à toute la particule.
                        </p>
                    </div>
                </section>

                <section aria-labelledby="plomberie">
                    <h2 id="plomberie">Un champ qui traverse la couture existante</h2>
                    <p>
                        Le champ se glisse dans les types déjà en place. Un preset peut définir un
                        champ par défaut (<code>field?: Partial&lt;ForceField&gt;</code>), et les
                        réglages continus passent toujours par <code>ParticleOverrides</code>, qui
                        gagne <code>field</code> et <code>pointer</code>. La fusion avec{' '}
                        <code>NO_FORCE_FIELD</code> se fait dans <code>resolveParticleFields</code>,
                        au même endroit que <code>wind</code> et <code>emitRate</code>.
                    </p>
                    <figure className="code-figure">
                        <figcaption>core/preset.ts — résolution du champ</figcaption>
                        <pre aria-label="Extrait preset.ts">
                            <code>{`export interface PresetDefinition<TId extends string = string> {
    // ... champs existants
    readonly field?: Partial<ForceField>;
}

export interface ParticleOverrides {
    readonly emitRate?: number;
    readonly forces?: Partial<ParticleForces>;
    readonly field?: Partial<ForceField>;
    readonly pointer?: Point | null;
}

export interface ResolvedParticleFields {
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly field: ForceField;
}

export function resolveParticleFields(
    preset: PresetDefinition,
    overrides: ParticleOverrides = {},
): ResolvedParticleFields {
    return {
        emitRate: overrides.emitRate ?? preset.emitRate,
        forces: {
            gravity: overrides.forces?.gravity ?? preset.forces.gravity,
            drag: overrides.forces?.drag ?? preset.forces.drag,
            wind: overrides.forces?.wind ?? preset.forces.wind,
        },
        field: {
            ...NO_FORCE_FIELD,
            ...preset.field,
            ...overrides.field,
        },
    };
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Dans le noyau, <code>stepParticle</code> et <code>stepParticles</code>{' '}
                        acceptent un paramètre optionnel <code>fieldStep</code> qui regroupe le
                        champ et son contexte. S'il est absent, le comportement des leçons
                        précédentes est strictement inchangé. Le système de particules, lui, tient
                        désormais <code>elapsed</code>, construit le contexte (temps, pointeur,
                        centre du viewport) et le remet à zéro dans <code>reset()</code>.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            core/particle.ts — ajouter le champ aux accélérations
                        </figcaption>
                        <pre aria-label="Extrait particle.ts">
                            <code>{`export interface FieldStep {
    readonly field: ForceField;
    readonly context: ForceFieldContext;
}

export function stepParticle(
    particle: Particle,
    dt: number,
    forces: ParticleForces = DEFAULT_FORCES,
    fieldStep?: FieldStep,
): Particle {
    const { gravity, drag, wind = 0 } = forces;
    const damping = Math.exp(-drag * dt);
    let ax = wind;
    let ay = gravity;

    if (fieldStep !== undefined) {
        const force = sampleForceField(
            fieldStep.field,
            particle.x,
            particle.y,
            fieldStep.context,
        );

        ax += force.x;
        ay += force.y;
    }

    const vx = particle.vx * damping + ax * dt;
    const vy = particle.vy * damping + ay * dt;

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
                    <figure className="code-figure">
                        <figcaption>runtime/particleSystem.ts — temps et contexte</figcaption>
                        <pre aria-label="Extrait particleSystem.ts">
                            <code>{`export function createParticleSystem(rand: () => number): ParticleSystem {
    let particles: Particle[] = [];
    let emitAccumulator = 0;
    let elapsed = 0;

    return {
        get particles() {
            return particles;
        },
        advance(dt, preset, viewport, overrides) {
            const { emitRate, forces, field } = resolveParticleFields(preset, overrides);

            elapsed += dt;

            const fieldStep = {
                field,
                context: {
                    time: elapsed,
                    pointer: overrides?.pointer ?? null,
                    center: { x: viewport.width * 0.5, y: viewport.height * 0.5 },
                },
            };

            emitAccumulator += emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawnPresetParticle(preset, viewport, rand));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, forces, fieldStep);
        },
        reset() {
            particles = [];
            emitAccumulator = 0;
            elapsed = 0;
        },
    };
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        Le pointeur est un événement DOM : il n'a rien à faire dans le noyau. C'est
                        le hook <code>useParticleCanvas</code> qui écoute <code>pointermove</code>{' '}
                        et <code>pointerleave</code> sur le canvas, convertit les coordonnées en
                        pixels CSS locaux et les injecte dans les overrides au moment d'appeler{' '}
                        <code>engine.advance</code>. Aucun état React n'est mis à jour au passage du
                        pointeur : pas de re-render, juste une variable lue à chaque frame.
                    </p>
                    <figure className="code-figure">
                        <figcaption>react/useParticleCanvas.ts — suivre le pointeur</figcaption>
                        <pre aria-label="Extrait useParticleCanvas.ts">
                            <code>{`let pointer: Point | null = null;

const handlePointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();

    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
};

const handlePointerLeave = () => {
    pointer = null;
};

canvas.addEventListener('pointermove', handlePointerMove);
canvas.addEventListener('pointerleave', handlePointerLeave);

// ... dans la boucle de frame :
engine.advance(dt, { width, height }, { ...overrides, pointer });

// ... dans le nettoyage :
canvas.removeEventListener('pointermove', handlePointerMove);
canvas.removeEventListener('pointerleave', handlePointerLeave);`}</code>
                        </pre>
                    </figure>
                    <p>
                        Et le moteur CPU ? Il n'a pas besoin d'être modifié : il délègue déjà tout
                        au système de particules. Les overrides, le temps et le pointeur traversent
                        la même façade <code>ParticleEngine</code>.
                    </p>
                </section>

                <section aria-labelledby="shader">
                    <h2 id="shader">Le même calcul dans le shader de mise à jour</h2>
                    <p>
                        Sur le GPU, le champ se calcule par particule dans le vertex shader de
                        transform feedback : c'est lui qui possède déjà <code>state.xy</code>, la
                        position courante. On lui ajoute des uniformes pour les réglages du champ,
                        le temps accumulé et le pointeur.
                    </p>
                    <figure className="code-figure">
                        <figcaption>engine/gpuUpdate.vert.glsl — extrait</figcaption>
                        <pre aria-label="Extrait gpuUpdate.vert.glsl">
                            <code>{`uniform float u_time;
uniform vec2 u_pointer;
uniform float u_pointerActive;
uniform float u_fieldVortex;
uniform float u_fieldFlow;
uniform float u_fieldPointer;
uniform float u_fieldRadius;
uniform float u_fieldScale;
uniform float u_fieldSpeed;

vec2 fieldForce(vec2 p) {
    vec2 force = vec2(0.0);
    vec2 center = u_resolution * 0.5;

    vec2 d = p - center;
    float dist = length(d);
    float falloff = max(0.0, 1.0 - dist / max(u_fieldRadius, 1.0));
    force += vec2(-d.y, d.x) * (u_fieldVortex * falloff * falloff / max(dist, 1.0));

    float a = p.x * u_fieldScale + u_time * u_fieldSpeed;
    float b = p.y * u_fieldScale + u_time * u_fieldSpeed * 0.7;
    force += -u_fieldFlow * vec2(sin(a) * sin(b), cos(a) * cos(b));

    if (u_pointerActive > 0.5) {
        vec2 pd = u_pointer - p;
        float pdist = length(pd);
        float pfalloff = max(0.0, 1.0 - pdist / max(u_fieldRadius, 1.0));
        force += pd * (u_fieldPointer * pfalloff * pfalloff / max(pdist, 1.0));
    }

    return force;
}

// dans main(), à la place de l'ancienne intégration :
vec2 field = fieldForce(state.xy);
float damping = exp(-u_drag * u_dt);
state.z = state.z * damping + (u_wind + field.x) * u_dt;
state.w = state.w * damping + (u_gravity + field.y) * u_dt;
state.x += state.z * u_dt;
state.y += state.w * u_dt;`}</code>
                        </pre>
                    </figure>
                    <p>
                        Côté JavaScript, <code>gpuParticleEngine.ts</code> enregistre les nouvelles
                        localisations d'uniformes, accumule <code>elapsed</code>, et téléverse le
                        champ résolu et le pointeur à chaque frame. Le booléen{' '}
                        <code>pointer === null</code> devient <code>u_pointerActive</code> (0 ou 1)
                        : sans lui, un pointeur absent avec des coordonnées <code>(0, 0)</code>{' '}
                        attirerait tout vers le coin haut-gauche.
                    </p>
                    <figure className="code-figure">
                        <figcaption>engine/gpuParticleEngine.ts — extraits</figcaption>
                        <pre aria-label="Extrait gpuParticleEngine.ts">
                            <code>{`// localisations, à côté des uniformes existantes :
const updateUniforms = {
    // ... dt, resolution, originY, cycle, gravity, drag, wind, angle, spread, speed, lifetime, originSpreadX
    time: gl.getUniformLocation(updateProgram, 'u_time'),
    pointer: gl.getUniformLocation(updateProgram, 'u_pointer'),
    pointerActive: gl.getUniformLocation(updateProgram, 'u_pointerActive'),
    fieldVortex: gl.getUniformLocation(updateProgram, 'u_fieldVortex'),
    fieldFlow: gl.getUniformLocation(updateProgram, 'u_fieldFlow'),
    fieldPointer: gl.getUniformLocation(updateProgram, 'u_fieldPointer'),
    fieldRadius: gl.getUniformLocation(updateProgram, 'u_fieldRadius'),
    fieldScale: gl.getUniformLocation(updateProgram, 'u_fieldScale'),
    fieldSpeed: gl.getUniformLocation(updateProgram, 'u_fieldSpeed'),
};

// dans advance(dt, _viewport, overrides) :
const { emitRate, forces, field } = resolveParticleFields(preset, overrides);
const pointer = overrides?.pointer ?? null;

elapsed += dt;

gl.useProgram(updateProgram);
gl.uniform1f(updateUniforms.dt, dt);
gl.uniform1f(updateUniforms.time, elapsed);
gl.uniform2f(updateUniforms.pointer, pointer?.x ?? 0, pointer?.y ?? 0);
gl.uniform1f(updateUniforms.pointerActive, pointer === null ? 0 : 1);
gl.uniform1f(updateUniforms.fieldVortex, field.vortex);
gl.uniform1f(updateUniforms.fieldFlow, field.flow);
gl.uniform1f(updateUniforms.fieldPointer, field.pointer);
gl.uniform1f(updateUniforms.fieldRadius, field.radius);
gl.uniform1f(updateUniforms.fieldScale, field.scale);
gl.uniform1f(updateUniforms.fieldSpeed, field.speed);`}</code>
                        </pre>
                    </figure>
                    <p>
                        Remets <code>elapsed = 0</code> dans <code>initializeState()</code> : quand
                        le preset change, le pool repart de zéro et la phase du flux aussi.
                    </p>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Voir le champ avant de l'écrire</h2>
                    <p>
                        La démo ci-dessous dessine le vecteur <code>F(x, y)</code> sur une grille de
                        flèches, puis fait vivre quelques particules dans exactement le même champ.
                        Active ou coupe le tourbillon et le flux, puis survole le canvas pour
                        déplacer l'aimant et changer son signe.
                    </p>
                    <ForceFieldDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                2. Pourquoi le shader a-t-il besoin de <code>u_pointerActive</code>{' '}
                                en plus de <code>u_pointer</code> ?
                            </>
                        }
                        options={[
                            {
                                id: 'a',
                                label: (
                                    <>Parce que (0, 0) est un point valide qui attirerait tout</>
                                ),
                            },
                            {
                                id: 'b',
                                label: <>Parce que WebGL interdit les uniformes vec2 nuls</>,
                            },
                            {
                                id: 'c',
                                label: <>Parce que le pointeur vit dans un tampon GPU d'état</>,
                            },
                        ]}
                        explanation={
                            <>
                                Quand le pointeur sort du canvas, le hook passe <code>null</code> ;
                                on ne peut pas téléverser <code>null</code> dans un{' '}
                                <code>vec2</code>. Avec <code>(0, 0)</code> et une force non nulle,
                                tout le canvas serait aspiré vers le coin haut-gauche. Le drapeau{' '}
                                <code>u_pointerActive</code> éteint proprement l'aimant.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise10">Exercice 10</ExerciseLink> dans
                        le sélecteur de scénario. Le point de départ est un scénario GPU WebGL2
                        fonctionnel : preset <strong>Nébuleuse</strong>, vent, et trois curseurs{' '}
                        <strong>Tourbillon</strong>, <strong>Flux</strong> et{' '}
                        <strong>Curseur</strong> déjà présents dans <code>Controls.tsx</code> mais
                        pas encore branchés. Les chemins ci-dessous sont relatifs à la copie locale
                        de l'exercice, <code>src/scenarios/exercise10/lib/</code> ; une fois
                        l'exercice terminé, elle sera promue dans la bibliothèque partagée.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Écrire le champ dans le noyau</strong>
                            <span>
                                Crée <code>core/forceField.ts</code> (types,{' '}
                                <code>NO_FORCE_FIELD</code>, <code>ForceFieldContext</code>,{' '}
                                <code>sampleForceField</code>). Ajoute{' '}
                                <code>field?: Partial&lt;ForceField&gt;</code> à{' '}
                                <code>PresetDefinition</code>, <code>field</code> et{' '}
                                <code>pointer</code> à <code>ParticleOverrides</code>, et fusionne{' '}
                                <code>
                                    {'{ ...NO_FORCE_FIELD, ...preset.field, ...overrides.field }'}
                                </code>{' '}
                                dans <code>resolveParticleFields</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Brancher le pas d'intégration</strong>
                            <span>
                                Ajoute <code>FieldStep</code> et un paramètre optionnel{' '}
                                <code>fieldStep</code> à <code>stepParticle</code> /{' '}
                                <code>stepParticles</code>. Échantillonne le champ à{' '}
                                <code>particle.x, particle.y</code> et ajoute ses composantes à{' '}
                                <code>wind</code> et <code>gravity</code> avant le calcul de{' '}
                                <code>vx, vy</code>. Dans <code>runtime/particleSystem.ts</code>,
                                ajoute <code>elapsed</code>, construis le contexte (temps, pointeur
                                repris de <code>overrides?.pointer</code>, centre du viewport) et
                                passe le <code>fieldStep</code> à <code>stepParticles</code>.
                                Réinitialise <code>elapsed</code> dans <code>reset()</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Répliquer dans le shader GPU</strong>
                            <span>
                                Ajoute les uniformes du champ et <code>fieldForce(vec2 p)</code> à{' '}
                                <code>engine/gpuUpdate.vert.glsl</code>, puis remplace l'intégration
                                de <code>state.z/w</code> par <code>(u_wind + field.x)</code> et{' '}
                                <code>(u_gravity + field.y)</code>. Dans{' '}
                                <code>engine/gpuParticleEngine.ts</code>, enregistre les nouvelles
                                localisations, accumule <code>elapsed</code>, résous{' '}
                                <code>field</code> via <code>resolveParticleFields</code> et
                                téléverse le tout (avec <code>u_pointerActive</code> à 0 ou 1). Le
                                moteur CPU reste inchangé.
                            </span>
                        </li>
                        <li>
                            <strong>Suivre le pointeur dans le hook</strong>
                            <span>
                                Dans <code>react/useParticleCanvas.ts</code>, garde une variable{' '}
                                <code>pointer: Point | null</code> dans l'effet, mets-la à jour sur{' '}
                                <code>pointermove</code> (coordonnées locales au canvas en pixels
                                CSS) et remets-la à <code>null</code> sur <code>pointerleave</code>.
                                Passe <code>{'{ ...overrides, pointer }'}</code> à{' '}
                                <code>engine.advance</code> et retire les écouteurs dans le
                                nettoyage.
                            </span>
                        </li>
                        <li>
                            <strong>Allumer les réglages dans la scène</strong>
                            <span>
                                Dans <code>exercise10/Scene.tsx</code>, lis <code>useVortex()</code>
                                , <code>useFlow()</code> et <code>usePointer()</code> et ajoute{' '}
                                <code>field: {'{ vortex, flow, pointer }'}</code> à{' '}
                                <code>overrides</code>, à côté de <code>forces: {'{ wind }'}</code>.
                                Vérifie dans le navigateur : Nébuleuse tournoie, le flux ondule, le
                                curseur attire ou repousse selon le signe, et couper les trois
                                forces redonne un simple halo au repos.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <p>
                                Les fichiers <code>core/forceField.ts</code>,{' '}
                                <code>core/preset.ts</code>, <code>core/particle.ts</code>,{' '}
                                <code>runtime/particleSystem.ts</code>,{' '}
                                <code>engine/gpuUpdate.vert.glsl</code> et{' '}
                                <code>react/useParticleCanvas.ts</code> sont détaillés ci-dessus.
                                Voici le reste du câblage.
                            </p>
                            <figure className="code-figure">
                                <figcaption>
                                    engine/gpuParticleEngine.ts — état et initialisation
                                </figcaption>
                                <pre aria-label="Solution gpuParticleEngine état">
                                    <code>{`let width = 0;
let height = 0;
let capacity = 0;
let cycleDuration = 1;
let preset: PresetDefinition | null = null;
let needsReset = false;
let initialized = false;
let disposed = false;
let elapsed = 0;

const initializeState = () => {
    if (preset === null || width === 0 || height === 0) {
        return;
    }

    capacity = computeCapacity(preset);
    cycleDuration = capacity / Math.max(preset.emitRate, 0.001);
    elapsed = 0;
    // ... même initialisation des deux tampons et des VAO qu'en leçon 09
};`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>engine/gpuParticleEngine.ts — advance()</figcaption>
                                <pre aria-label="Solution gpuParticleEngine advance">
                                    <code>{`advance(dt, _viewport, overrides) {
    if (disposed || preset === null) {
        return;
    }

    if (needsReset || !initialized) {
        initializeState();
    }

    if (!initialized) {
        return;
    }

    const { emitRate, forces, field } = resolveParticleFields(preset, overrides);
    const pointer = overrides?.pointer ?? null;

    elapsed += dt;

    gl.useProgram(updateProgram);
    gl.uniform1f(updateUniforms.dt, dt);
    gl.uniform1f(updateUniforms.time, elapsed);
    gl.uniform2f(updateUniforms.pointer, pointer?.x ?? 0, pointer?.y ?? 0);
    gl.uniform1f(updateUniforms.pointerActive, pointer === null ? 0 : 1);
    gl.uniform1f(updateUniforms.fieldVortex, field.vortex);
    gl.uniform1f(updateUniforms.fieldFlow, field.flow);
    gl.uniform1f(updateUniforms.fieldPointer, field.pointer);
    gl.uniform1f(updateUniforms.fieldRadius, field.radius);
    gl.uniform1f(updateUniforms.fieldScale, field.scale);
    gl.uniform1f(updateUniforms.fieldSpeed, field.speed);
    gl.uniform2f(updateUniforms.resolution, width, height);
    gl.uniform1f(updateUniforms.originY, preset.originY);
    gl.uniform1f(updateUniforms.cycle, capacity / Math.max(emitRate, 0.001));
    gl.uniform1f(updateUniforms.gravity, forces.gravity);
    gl.uniform1f(updateUniforms.drag, forces.drag);
    gl.uniform1f(updateUniforms.wind, forces.wind);
    gl.uniform1f(updateUniforms.angle, preset.emitter.angle);
    gl.uniform1f(updateUniforms.spread, preset.emitter.spread);
    gl.uniform2f(updateUniforms.speed, preset.emitter.speed.min, preset.emitter.speed.max);
    gl.uniform2f(
        updateUniforms.lifetime,
        preset.emitter.lifetime.min,
        preset.emitter.lifetime.max,
    );
    gl.uniform1f(updateUniforms.originSpreadX, preset.emitter.originSpreadX);

    // ... même pass transform feedback + swap qu'en leçon 09
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>scenarios/exercise10/Scene.tsx — cible</figcaption>
                                <pre aria-label="Solution exercise10 Scene.tsx">
                                    <code>{`import { getEffectEntry } from './effects';
import { useParticleCanvas } from './lib/react/useParticleCanvas';
import {
    useEffectPreset,
    useFlow,
    usePointer,
    useVortex,
    useWind,
} from './store';

export function Scene() {
    const effectPresetId = useEffectPreset();
    const wind = useWind();
    const vortex = useVortex();
    const flow = useFlow();
    const pointer = usePointer();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectPresetId),
        overrides: {
            forces: { wind },
            field: { vortex, flow, pointer },
        },
        renderer: 'webgl',
        engine: 'gpu',
    });

    return (
        <canvas
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: '100%' }}
        />
    );
}`}</code>
                                </pre>
                            </figure>
                        </details>
                    </div>
                    <ul className="checklist">
                        <li>
                            Les trois curseurs modifient l'effet en direct, sans faire disparaître
                            les particules (les overrides ne déclenchent pas de{' '}
                            <code>setPreset</code>).
                        </li>
                        <li>
                            Quand le curseur sort du canvas, l'aimant s'éteint au lieu d'attirer
                            vers le coin.
                        </li>
                        <li>
                            Tourner le vent ou changer d'effet ne casse ni le temps du flux ni la
                            stabilité du rendu ; aucune erreur dans la console.
                        </li>
                        <li>
                            <code>vp -C packages/partickle build</code> passe.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis la section « Flow Fields » de{' '}
                        <a
                            href="https://natureofcode.com/autonomous-agents/#flow-fields"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code — Flow Fields</cite>
                        </a>{' '}
                        : elle montre comment dessiner et suivre un champ de vecteurs, exactement
                        comme la démo ci-dessus. Puis parcours{' '}
                        <a
                            href="https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Curl-Noise for Procedural Fluid Flow</cite>
                        </a>{' '}
                        de Bridson, Hourihan et Nordenstam pour comprendre pourquoi un rotationnel
                        de potentiel donne un flux sans divergence.
                    </p>
                    <p>
                        Garde aussi sous la main la fiche{' '}
                        <ClassroomLink to="reference/force-fields">
                            Champs de forces &amp; interaction
                        </ClassroomLink>{' '}
                        et celle des{' '}
                        <ClassroomLink to="reference/forces-and-drag">
                            forces &amp; de la traînée
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur les champs de vecteurs, la parité CPU/GPU, les uniforms de
                        pointeur ou l'envie de pousser vers le curl noise, des collisions ou des
                        textures ? Demande-moi : je suis ton professeur.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise10">
                                Exercice 10 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson09">← Leçon 09 : Le GPU simule</ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/force-fields">
                                Référence : champs de forces &amp; interaction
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
