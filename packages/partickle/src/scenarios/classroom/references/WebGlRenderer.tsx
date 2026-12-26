import { ClassroomLink } from '../components/ClassroomLink';

export function WebGlRenderer() {
    return (
        <>
            <header>
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Renderer WebGL2 &amp; instancing</h1>
                <p className="lede">
                    Aide-mémoire pour remplacer les sprites Canvas 2D par un seul appel de dessin
                    WebGL2 : un quad unité, un tampon d'instances, deux shaders et un cycle de vie
                    GPU propre.
                </p>
            </header>
            <main>
                <section aria-labelledby="pipeline">
                    <h2 id="pipeline">Le pipeline en une ligne</h2>
                    <div className="formula">
                        <div>
                            <span className="comment">
                                CPU (JavaScript) → GPU (WebGL2) → canvas
                            </span>
                        </div>
                        <div>
                            particles → Float32Array → buffer d'instance → vertex shader →
                            rasterizer → fragment shader → blending
                        </div>
                        <div>
                            <span className="comment">Un seul drawArraysInstanced par frame</span>
                        </div>
                    </div>
                    <p>
                        Le runtime et le hook ne changent pas : seul un module derrière{' '}
                        <code>ParticleRenderer</code> remplace la palette <code>ImageBitmap</code>{' '}
                        et les <code>drawImage</code> par un tampon d'instances et deux shaders.
                    </p>
                </section>

                <section aria-labelledby="contract">
                    <h2 id="contract">Le contrat partagé</h2>
                    <div className="code-figure">
                        <pre aria-label="Contrat renderer">
                            <code>{`// src/render/renderer.ts
export type RendererKind = 'canvas2d' | 'webgl';

export interface ParticleRenderer {
    resize(width: number, height: number, dpr: number): void;
    setPreset(preset: EffectPresetDefinition): void;
    draw(particles: readonly Particle[]): void;
    dispose(): void;
}`}</code>
                        </pre>
                    </div>
                    <ul>
                        <li>
                            <code>BlendMode = 'lighter' | 'source-over'</code> vit dans{' '}
                            <code>core/preset.ts</code> : c'est une union fermée, pas le type DOM{' '}
                            <code>GlobalCompositeOperation</code>.
                        </li>
                        <li>
                            <code>hexToRgb</code> (fonction pure de <code>core/color.ts</code>)
                            fournit les composantes du fond à <code>gl.clearColor</code>.
                        </li>
                        <li>
                            Le hook reçoit <code>renderer?: RendererKind</code> et choisit la
                            fabrique ; sa dépendance d'effet est <code>[rendererKind]</code>.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="shaders">
                    <h2 id="shaders">Coordonnées, quad et falloff</h2>
                    <div className="formula">
                        <div>clip.x = x / width * 2 − 1</div>
                        <div>clip.y = 1 − y / height * 2</div>
                        <div>offset = corner * radius * (2 / width, −2 / height)</div>
                    </div>
                    <div className="code-figure">
                        <pre aria-label="Vertex shader">
                            <code>{`#version 300 es
in vec2 a_corner;      // coin du quad unité : -1..1
in vec4 a_particle;    // x, y, radius, unused
in vec4 a_color;       // r, g, b, a dans 0..1
uniform vec2 u_resolution; // pixels CSS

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
}`}</code>
                        </pre>
                    </div>
                    <div className="code-figure">
                        <pre aria-label="Fragment shader">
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
                    </div>
                    <p>
                        Le dégradé radial du sprite est calculé par le fragment shader à partir de{' '}
                        <code>v_corner</code> : plus de palette de 16 <code>ImageBitmap</code>.
                    </p>
                </section>

                <section aria-labelledby="layout">
                    <h2 id="layout">Tampons et attributs</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Source</th>
                                    <th>Contenu</th>
                                    <th>Stride / offset</th>
                                    <th>Divisor</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>quadBuffer</code>
                                    </td>
                                    <td>
                                        4 coins <code>vec2</code> (TRIANGLE_STRIP)
                                    </td>
                                    <td>
                                        <code>0 / 0</code>
                                    </td>
                                    <td>
                                        <code>0</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>instanceBuffer</code> — <code>a_particle</code>
                                    </td>
                                    <td>
                                        <code>x, y, radius, 0</code>
                                    </td>
                                    <td>
                                        <code>32 octets / 0</code>
                                    </td>
                                    <td>
                                        <code>1</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>instanceBuffer</code> — <code>a_color</code>
                                    </td>
                                    <td>
                                        <code>r, g, b, alpha</code>
                                    </td>
                                    <td>
                                        <code>32 octets / 16</code>
                                    </td>
                                    <td>
                                        <code>1</code>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p>
                        <code>gl.vertexAttribDivisor(location, 1)</code> fait avancer l'attribut une
                        fois par instance, pas à chaque sommet. Le quad est donc partagé par toutes
                        les particules.
                    </p>
                </section>

                <section aria-labelledby="blending">
                    <h2 id="blending">Mélange &amp; fond</h2>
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
                    <ul>
                        <li>
                            Contexte opaque :{' '}
                            <code>
                                getContext('webgl2', {'{'} alpha: false, antialias: false {'}'})
                            </code>
                            .
                        </li>
                        <li>
                            Chaque frame : <code>clearColor</code> depuis{' '}
                            <code>hexToRgb(preset.background)</code>, puis{' '}
                            <code>gl.clear(gl.COLOR_BUFFER_BIT)</code>.
                        </li>
                        <li>
                            Le blending reste actif après le dessin ; il n'y a pas d'état « global »
                            à réinitialiser comme <code>globalAlpha</code> en 2D.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="lifecycle">
                    <h2 id="lifecycle">Cycle de vie des ressources GPU</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Étape</th>
                                    <th>À faire</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>Création</td>
                                    <td>
                                        compiler/linker les shaders, créer VAO +{' '}
                                        <code>quadBuffer</code> + <code>instanceBuffer</code> (
                                        <code>DYNAMIC_DRAW</code>), configurer les attributs et
                                        divisors.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>resize</code>
                                    </td>
                                    <td>
                                        <code>canvas.width/height</code> en pixels physiques puis{' '}
                                        <code>gl.viewport(0, 0, canvas.width, canvas.height)</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>setPreset</code>
                                    </td>
                                    <td>
                                        mémoriser le préréglage (fond, mélange, rayons, dégradé) ;
                                        aucune palette à construire.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>draw</code>
                                    </td>
                                    <td>
                                        clear, remplir le <code>Float32Array</code> (8 floats par
                                        particule), <code>bufferSubData</code>,{' '}
                                        <code>drawArraysInstanced</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>dispose</code>
                                    </td>
                                    <td>
                                        <code>deleteBuffer</code>, <code>deleteVertexArray</code>,{' '}
                                        <code>deleteProgram</code>.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="pitfalls">
                    <h2 id="pitfalls">Pièges à garder en tête</h2>
                    <div className="callout callout--warm">
                        <p className="callout-title">Un canvas = un type de contexte</p>
                        <p>
                            Un élément <code>&lt;canvas&gt;</code> déjà lié à un contexte 2D ne peut
                            plus fournir de contexte WebGL2 (et inversement). Pour basculer entre
                            renderers, donne une clé React différente au canvas (
                            <code>key={'{renderer}'}</code>) et laisse le hook recréer son renderer
                            dans un effet qui dépend de <code>rendererKind</code>.
                        </p>
                    </div>
                    <ul>
                        <li>
                            <code>#version 300 es</code> doit être la toute première ligne du source
                            GLSL, sans espace ni saut de ligne avant.
                        </li>
                        <li>
                            Le shader travaille en pixels CSS : <code>u_resolution</code> reçoit la
                            taille CSS, pas la taille physique du backing store ; le{' '}
                            <code>viewport</code> s'occupe du DPR.
                        </li>
                        <li>
                            L'axe <code>y</code> de WebGL monte, celui du canvas descend : le signe
                            de l'offset vertical est négatif.
                        </li>
                        <li>
                            <code>smoothstep(1.0, 0.0, d)</code> est indéfini : utilise{' '}
                            <code>1.0 - smoothstep(0.0, 1.0, d)</code> puis élève au carré.
                        </li>
                        <li>
                            Préfère un quad instancié à <code>gl.POINTS</code> : la taille maximale
                            des points et leur découpe au bord de l'écran varient selon les pilotes.
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson08">
                                ← Leçon 08 : Un renderer WebGL derrière le même contrat
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson07">
                                ← Leçon 07 : Extraire une façade React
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
