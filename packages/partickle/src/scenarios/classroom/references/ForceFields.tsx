import { ClassroomLink } from '../components/ClassroomLink';

export function ForceFields() {
    return (
        <>
            <header className="ref-header">
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Champs de forces &amp; interaction</h1>
                <p className="lede">
                    Aide-mémoire pour ajouter un champ de forces à un système de particules :
                    échantillonner une accélération dépendant de la position, du temps et du
                    pointeur, puis retrouver exactement le même calcul côté CPU et côté shader.
                </p>
                <ul className="meta">
                    <li>À imprimer</li>
                    <li>Champs de vecteurs</li>
                    <li>CPU + GLSL</li>
                </ul>
            </header>
            <main>
                <section aria-labelledby="definition">
                    <h2 id="definition">Gravité, vent… et champ</h2>
                    <p>
                        La gravité et le vent sont des forces <strong>uniformes</strong> : tous les
                        points de l'écran reçoivent la même accélération. Un{' '}
                        <strong>champ de forces</strong> est une fonction qui associe à chaque
                        position un vecteur accélération : <code>F(x, y) → (fx, fy)</code>. Chaque
                        particule échantillonne le champ à <em>sa</em> position à chaque frame. Les
                        accélérations s'ajoutent, comme dans{' '}
                        <a
                            href="https://natureofcode.com/autonomous-agents/#flow-fields"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>The Nature of Code — Flow Fields</cite>
                        </a>
                        .
                    </p>
                    <div className="formula" aria-label="Accélérations d'un pas avec champ">
                        <div>
                            <span className="comment">
                                &#47;&#47; champ évalué à la position courante de la particule
                            </span>
                        </div>
                        <div>F ← sampleForceField(champ, x, y, contexte)</div>
                        <div>ax ← wind + F.x</div>
                        <div>ay ← gravity + F.y</div>
                        <div>
                            <span className="comment">
                                &#47;&#47; puis le pas semi-implicite habituel
                            </span>
                        </div>
                        <div>d ← exp(-drag · dt)</div>
                        <div>vx ← vx · d + ax · dt</div>
                        <div>vy ← vy · d + ay · dt</div>
                        <div>x ← x + vx · dt</div>
                        <div>y ← y + vy · dt</div>
                    </div>
                    <p>
                        Le champ est une <strong>accélération</strong> (px/s²), pas une vitesse :
                        avec de la traînée, la vitesse se stabilise autour de <code>F / drag</code>.
                        Le contexte porte ce que le champ ne peut pas deviner : le temps écoulé
                        (pour animer le flux), la position du pointeur, et le centre du tourbillon
                        (le centre du viewport).
                    </p>
                </section>

                <section aria-labelledby="briques">
                    <h2 id="briques">Trois briques additives</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Brique</th>
                                    <th>Formule</th>
                                    <th>Effet</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <strong>Tourbillon</strong> (<code>vortex</code>)
                                    </td>
                                    <td>
                                        d = p − centre ; r = |d| ; f = max(0, 1 − r/R)² ; F = vortex
                                        · f · (−d.y, d.x) / r
                                    </td>
                                    <td>
                                        Accélération tangentielle dans un rayon R. Un signe négatif
                                        inverse le sens de rotation.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Flux</strong> (<code>flow</code>)
                                    </td>
                                    <td>
                                        a = x·scale + t·speed ; b = y·scale + 0.7·t·speed ; F = flow
                                        · (−sin a · sin b, −cos a · cos b)
                                    </td>
                                    <td>
                                        Ondes lisses animées par le temps, sans divergence (pas de
                                        sources ni de puits).
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Curseur</strong> (<code>pointer</code>)
                                    </td>
                                    <td>
                                        d = pointeur − p ; r = |d| ; f = max(0, 1 − r/R)² ; F =
                                        pointer · f · d / r
                                    </td>
                                    <td>
                                        Positive, attire vers le pointeur ; négative, repousse.
                                        Nulle si le pointeur est sorti du canvas.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div className="formula" aria-label="Valeurs par défaut du champ">
                        <div>
                            NO_FORCE_FIELD = {'{'} vortex: 0, flow: 0, pointer: 0 {'}'}
                        </div>
                        <div>radius = 220 px (rayon d'action du tourbillon et du curseur)</div>
                        <div>scale = 0.008 rad/px (fréquence spatiale du flux)</div>
                        <div>speed = 1.4 rad/s (vitesse d'animation du flux)</div>
                    </div>
                    <p>
                        Le flux est le rotationnel d'un potentiel sinusoïdal, ce qui garantit une
                        divergence nulle. Pour des flux plus organiques, la référence classique est
                        le <em>curl noise</em> de{' '}
                        <a
                            href="https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Bridson, Hourihan &amp; Nordenstam (2007)</cite>
                        </a>{' '}
                        : on remplace le potentiel trigonométrique par du bruit de Perlin, dont on
                        prend le rotationnel.
                    </p>
                </section>

                <section aria-labelledby="plomberie">
                    <h2 id="plomberie">Où vit le champ dans le code</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Fichier</th>
                                    <th>Rôle</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>core/forceField.ts</code>
                                    </td>
                                    <td>
                                        <code>Point</code>, <code>ForceField</code>,{' '}
                                        <code>NO_FORCE_FIELD</code>, <code>ForceFieldContext</code>,{' '}
                                        <code>sampleForceField</code>. Aucun DOM, aucun timer.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>core/preset.ts</code>
                                    </td>
                                    <td>
                                        <code>field?: Partial&lt;ForceField&gt;</code> sur le
                                        preset, <code>field</code> et <code>pointer</code> sur{' '}
                                        <code>ParticleOverrides</code>, fusion avec{' '}
                                        <code>NO_FORCE_FIELD</code> dans{' '}
                                        <code>resolveParticleFields</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>core/particle.ts</code>
                                    </td>
                                    <td>
                                        <code>stepParticle(..., fieldStep?)</code> ajoute{' '}
                                        <code>F.x</code> à <code>wind</code> et <code>F.y</code> à{' '}
                                        <code>gravity</code> avant d'appliquer le pas.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>runtime/particleSystem.ts</code>
                                    </td>
                                    <td>
                                        Possède <code>elapsed</code>, construit le contexte (temps,
                                        pointeur, centre viewport) et appelle{' '}
                                        <code>stepParticles</code> avec le <code>FieldStep</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>react/useParticleCanvas.ts</code>
                                    </td>
                                    <td>
                                        Écoute <code>pointermove</code> / <code>pointerleave</code>,
                                        convertit en pixels CSS locaux au canvas et injecte{' '}
                                        <code>pointer</code> dans les overrides passés à{' '}
                                        <code>engine.advance</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>engine/gpuParticleEngine.ts</code> +{' '}
                                        <code>gpuUpdate.vert.glsl</code>
                                    </td>
                                    <td>
                                        Mêmes uniforms et mêmes formules dans le vertex shader de
                                        mise à jour.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p>
                        Le moteur CPU n'a pas besoin d'être modifié : il délègue déjà au système qui
                        vient de gagner la notion de champ. C'est le signe que le noyau et le
                        contrat de moteur étaient bien placés.
                    </p>
                </section>

                <section aria-labelledby="shader">
                    <h2 id="shader">Le même calcul dans le shader</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Uniforme</th>
                                    <th>Type</th>
                                    <th>Valeur</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>u_time</code>
                                    </td>
                                    <td>float</td>
                                    <td>secondes accumulées par le moteur</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>u_pointer</code>
                                    </td>
                                    <td>vec2</td>
                                    <td>position en pixels CSS, repère du canvas</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>u_pointerActive</code>
                                    </td>
                                    <td>float</td>
                                    <td>1 si le pointeur est sur le canvas, 0 sinon</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>u_fieldVortex</code>, <code>u_fieldFlow</code>,{' '}
                                        <code>u_fieldPointer</code>
                                    </td>
                                    <td>float</td>
                                    <td>forces du champ (px/s²)</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>u_fieldRadius</code>, <code>u_fieldScale</code>,{' '}
                                        <code>u_fieldSpeed</code>
                                    </td>
                                    <td>float</td>
                                    <td>constantes du champ</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div className="code-figure">
                        <figcaption>gpuUpdate.vert.glsl — extrait</figcaption>
                        <pre aria-label="Fonction GLSL du champ de forces">
                            <code>{`vec2 fieldForce(vec2 p) {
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
}`}</code>
                        </pre>
                    </div>
                    <p>
                        Dans <code>main()</code>, on l'ajoute aux accélérations existantes avant
                        l'amortissement :
                    </p>
                    <div className="code-figure">
                        <pre aria-label="Intégration du champ dans le shader">
                            <code>{`vec2 field = fieldForce(state.xy);
state.z = state.z * damping + (u_wind + field.x) * u_dt;
state.w = state.w * damping + (u_gravity + field.y) * u_dt;`}</code>
                        </pre>
                    </div>
                </section>

                <section aria-labelledby="pieges">
                    <h2 id="pieges">Pièges à garder en tête</h2>
                    <div className="callout callout--warm">
                        <p className="callout-title">Même repère, mêmes constantes</p>
                        <p>
                            Les positions d'état sont en pixels CSS (largeur × hauteur du canvas,
                            sans DPR). Le pointeur doit donc lui aussi être converti en pixels CSS
                            locaux (<code>clientX − rect.left</code>) et jamais en pixels du backing
                            store. Toute divergence de constante (le <code>0.7</code> du flux, le
                            carré du falloff, le <code>max(dist, 1.0)</code>) rend le CPU et le GPU
                            visuellement différents.
                        </p>
                    </div>
                    <ul>
                        <li>
                            <strong>Pointeur absent</strong> : ne laisse pas{' '}
                            <code>u_pointer = (0, 0)</code> avec une force non nulle, sinon tout le
                            canvas est aspiré vers le coin haut-gauche. Utilise{' '}
                            <code>u_pointerActive</code>.
                        </li>
                        <li>
                            <strong>Temps</strong> : <code>u_time</code> est une accumulation de{' '}
                            <code>dt</code> côté moteur, pas <code>performance.now()</code> ;
                            réinitialise-le avec le preset ou le pool pour rester déterministe.
                        </li>
                        <li>
                            <strong>Rayon nul</strong> : la division par la distance ou par le rayon
                            doit être bornée (<code>max(..., 1)</code>) pour éviter NaN ou infini au
                            centre du tourbillon.
                        </li>
                        <li>
                            <strong>Centre</strong> : le tourbillon utilise le centre du viewport ;
                            le shader le retrouve avec <code>u_resolution * 0.5</code>, le CPU avec{' '}
                            <code>viewport.width / 2</code>.
                        </li>
                        <li>
                            <strong>Performance</strong> : le champ est évalué par particule et par
                            frame dans le shader de mise à jour ; aucune lecture GPU ne remonte au
                            CPU.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="sources">
                    <h2 id="sources">Sources</h2>
                    <ul className="sources">
                        <li>
                            <a
                                href="https://natureofcode.com/autonomous-agents/#flow-fields"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>The Nature of Code — Flow Fields</cite>
                            </a>{' '}
                            : intuition et visualisation d'un champ de vecteurs qui guide des
                            agents.
                        </li>
                        <li>
                            <a
                                href="https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>
                                    Bridson, Hourihan &amp; Nordenstam — Curl-Noise for Procedural
                                    Fluid Flow
                                </cite>
                            </a>{' '}
                            : pourquoi un rotationnel de potentiel donne un flux sans divergence, et
                            comment le construire avec du bruit.
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson10">
                                ← Leçon 10 : Des champs de forces interactifs
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/forces-and-drag">
                                Référence : forces &amp; traînée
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
