import { ClassroomLink } from '../components/ClassroomLink';

export function TrailsAndDebug() {
    return (
        <>
            <header className="ref-header">
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Traînées &amp; HUD de debug</h1>
                <p className="lede">
                    Aide-mémoire pour garder la mémoire de l'écran d'une frame à l'autre
                    (persistance par fondu exponentiel, cible de rendu WebGL en ping-pong) et pour
                    instrumenter la boucle de rendu avec un overlay de statistiques utile.
                </p>
                <ul className="meta">
                    <li>À imprimer</li>
                    <li>Feedback &amp; framebuffers</li>
                    <li>Observabilité</li>
                </ul>
            </header>
            <main>
                <section aria-labelledby="fondu">
                    <h2 id="fondu">Un fondu exponentiel, comme la traînée</h2>
                    <p>
                        Effacer le canvas avec un fond opaque chaque frame jette l'image précédente.
                        Pour garder une traînée, on mélange l'image précédente avec le fond au lieu
                        de l'écraser. La persistance <code>τ</code> (secondes) réutilise la même
                        décroissance exponentielle que la traînée des vitesses :
                    </p>
                    <div className="formula" aria-label="Fondu de persistance">
                        <div>
                            <span className="comment">
                                &#47;&#47; τ &gt; 0 : secondes de persistance ; τ = 0 : pas de
                                traînée
                            </span>
                        </div>
                        <div>fade ← exp(−dt / τ)</div>
                        <div>nouveau ← mélange(fond, précédent, fade)</div>
                        <div>
                            <span className="comment">
                                &#47;&#47; soit un alpha de fond = 1 − fade
                            </span>
                        </div>
                        <div>alphaFond ← 1 − fade</div>
                    </div>
                    <p>
                        En Canvas 2D, il suffit de remplir le fond avec{' '}
                        <code>rgbToCss(fond, 1 − fade)</code> en mode <code>source-over</code> :
                        c'est exactement le mélange ci-dessus, puis les particules sont dessinées
                        par-dessus avec le mode de fusion du preset. En WebGL, le framebuffer par
                        défaut est effacé à chaque frame : il faut rendre l'accumulation dans une
                        texture hors écran.
                    </p>
                </section>

                <section aria-labelledby="cible">
                    <h2 id="cible">WebGL : une cible de rendu en ping-pong</h2>
                    <p>
                        Un <strong>framebuffer</strong> (FBO) est un ensemble de pièces jointes où
                        dessiner au lieu du canvas ; sa pièce jointe couleur est une{' '}
                        <code>texture</code> que le shader suivant peut lire. On ne peut pas lire et
                        écrire la même texture dans un même passage : on en garde donc deux,
                        <em>read</em> et <em>write</em>, et on les échange à chaque frame.
                    </p>
                    <ol>
                        <li>
                            <strong>begin(fade, fond)</strong> : lier le FBO <em>write</em>, régler
                            le viewport sur sa taille en pixels réels, dessiner un quad plein écran
                            qui lit la texture <em>read</em> et sort{' '}
                            <code>mix(fond, précédent, fade)</code>.
                        </li>
                        <li>
                            <strong>Dessiner les particules</strong> dans le FBO <em>write</em>{' '}
                            toujours lié, avec le mélange additif ou <code>source-over</code> du
                            preset.
                        </li>
                        <li>
                            <strong>present()</strong> : lier le framebuffer par défaut, régler le
                            viewport sur le canvas, dessiner un quad plein écran qui copie la
                            texture <em>write</em> à l'écran ; puis échanger <em>read</em> et{' '}
                            <em>write</em>.
                        </li>
                    </ol>
                    <figure className="code-figure">
                        <figcaption>render/trailTarget.ts — l'essentiel</figcaption>
                        <pre aria-label="Cible de traînée WebGL">
                            <code>{`export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}

// Shader du quad plein écran :
//   vec3 previous = texture(u_texture, v_uv).rgb;
//   fragColor = vec4(mix(u_background, previous, u_fade), 1.0);

begin(fade, background) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);
    gl.viewport(0, 0, width, height);
    // texture = read.texture, u_fade = firstFrame ? 0 : fade
    drawFullScreenQuad();
    firstFrame = false;
}

present() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    // texture = write.texture, u_fade = 1, u_background = 0
    drawFullScreenQuad();
    const previous = read;
    read = write;
    write = previous;
}`}</code>
                        </pre>
                    </figure>
                </section>

                <section aria-labelledby="contrat">
                    <h2 id="contrat">Ce que le rendu ajoute au contrat</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Élément</th>
                                    <th>Rôle</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>PresetDefinition.trail?: number</code>
                                    </td>
                                    <td>
                                        Persistance par défaut du preset, en secondes.{' '}
                                        <code>0</code> ou absent = pas de traînée.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>ParticleOverrides.trail?: number</code>
                                    </td>
                                    <td>
                                        Surcharge continue (curseur) résolue par{' '}
                                        <code>resolveParticleFields</code>, sans recréer le preset.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>draw(particles, dt, trail)</code>
                                    </td>
                                    <td>
                                        Le renderer a besoin de <code>dt</code> pour un fondu
                                        indépendant du framerate, et de <code>trail</code> (τ) pour
                                        calculer <code>fade</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>system.advance(...)</code>
                                    </td>
                                    <td>
                                        Renvoie les champs résolus (dont <code>trail</code>) pour
                                        que le moteur CPU les transmette au rendu sans re-résoudre
                                        les overrides.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="hud">
                    <h2 id="hud">Un HUD de debug utile, sans mentir</h2>
                    <p>
                        Un overlay de statistiques sert à répondre à des questions concrètes :
                        est-ce que je tiens 60 images/s ? Quelle taille de canvas et quel DPR je
                        paie vraiment ? Quel moteur et quel renderer tournent ? Combien de
                        particules sont simulées ? La traînée est-elle active ? Les valeurs sont
                        émises par <code>useParticleCanvas</code> via un callback{' '}
                        <code>onStats</code> (lu par <code>useEffectEvent</code>) et lissées sur une
                        fenêtre de 250 ms pour ne pas déclencher un rendu React à chaque frame.
                    </p>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Mesure</th>
                                    <th>À quoi elle sert</th>
                                    <th>Piège</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>fps · frame ms</td>
                                    <td>
                                        Cadence de <code>requestAnimationFrame</code> et temps entre
                                        deux frames.
                                    </td>
                                    <td>
                                        Ce n'est pas le temps GPU : si le GPU sature, le navigateur
                                        peut bloquer le rAF, mais un GPU très chargé peut aussi
                                        décrocher sans que JS croie ralentir. Utilise les DevTools
                                        pour le détail.
                                    </td>
                                </tr>
                                <tr>
                                    <td>canvas px · DPR</td>
                                    <td>
                                        Taille réelle du backing store (CSS × DPR borné à 2) : le
                                        coût de remplissage croît avec les pixels, pas avec la
                                        taille CSS.
                                    </td>
                                    <td>
                                        Oublier le DPR rend un rendu flou ; le laisser monter à 3
                                        sur mobile quadruple le travail.
                                    </td>
                                </tr>
                                <tr>
                                    <td>moteur · renderer</td>
                                    <td>
                                        Vérifier quel chemin s'exécute réellement (GPU ignore le
                                        renderer Canvas 2D).
                                    </td>
                                    <td>
                                        Comparer deux scènes sans lire le HUD peut faire croire à
                                        une régression alors que le mauvais moteur tourne.
                                    </td>
                                </tr>
                                <tr>
                                    <td>particules · pool</td>
                                    <td>
                                        CPU : nombre exact de particules vivantes. GPU : estimation{' '}
                                        <code>emitRate × durée de vie moyenne</code> à comparer à la
                                        capacité du pool.
                                    </td>
                                    <td>
                                        Le pool GPU est fixe et recyclé ; « vivantes » est une
                                        estimation, pas une lecture GPU.
                                    </td>
                                </tr>
                                <tr>
                                    <td>traînée τ</td>
                                    <td>
                                        Confirmer que le curseur modifie bien <code>trail</code> et
                                        voir le <code>fade</code> par frame correspondant.
                                    </td>
                                    <td>
                                        À τ trop grand, l'écran sature en couleur et les nouvelles
                                        particules deviennent illisibles.
                                    </td>
                                </tr>
                                <tr>
                                    <td>curseur</td>
                                    <td>
                                        Déboguer les champs qui dépendent du pointeur (aimant) et
                                        vérifier que <code>pointerleave</code> le remet à{' '}
                                        <code>null</code>.
                                    </td>
                                    <td>
                                        Comparer des coordonnées CSS et des coordonnées de backing
                                        store.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="pieges">
                    <h2 id="pieges">Pièges à garder en tête</h2>
                    <div className="callout callout--warm">
                        <p className="callout-title">Viewport et taille de cible</p>
                        <p>
                            Après <code>gl.bindFramebuffer</code>, règle toujours{' '}
                            <code>gl.viewport</code> sur la taille de la cible en pixels réels (pas
                            en pixels CSS). Quand le canvas est redimensionné, recrée la taille des
                            textures des FBO ; sinon le viewport déborde ou le rendu est décalé.
                        </p>
                    </div>
                    <ul>
                        <li>
                            <strong>Première frame</strong> : ne mélange pas une texture non
                            initialisée ; force <code>fade = 0</code> sur la première frame (et
                            après un redimensionnement) pour repartir d'un fond propre.
                        </li>
                        <li>
                            <strong>Ne pas échantillonner la cible liée</strong> : une texture ne
                            peut pas être lue et écrite dans le même draw. C'est pour ça qu'on
                            utilise deux FBO et qu'on échange après <code>present</code>.
                        </li>
                        <li>
                            <strong>État du mélange</strong> : désactive <code>gl.BLEND</code>{' '}
                            pendant le fondu et la copie plein écran ; réactive-le pour les
                            particules.
                        </li>
                        <li>
                            <strong>Nettoyage</strong> : supprime les deux textures, les deux FBO,
                            le VAO, le buffer du quad et le programme dans <code>dispose()</code>.
                        </li>
                        <li>
                            <strong>React</strong> : ne stocke pas les stats dans un état mis à jour
                            à chaque frame ; laisse le hook accumuler et émettre à 4 Hz.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="sources">
                    <h2 id="sources">Sources</h2>
                    <ul className="sources">
                        <li>
                            <a
                                href="https://webglfundamentals.org/webgl/lessons/webgl-render-to-texture.html"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>WebGL Fundamentals — Render to a Texture</cite>
                            </a>{' '}
                            : création d'une texture cible, attachement au framebuffer,{' '}
                            <code>gl.viewport</code> et <code>checkFramebufferStatus</code>.
                        </li>
                        <li>
                            <a
                                href="https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>WebGL2 Fundamentals — GPGPU</cite>
                            </a>{' '}
                            : ping-pong de textures et règle « ne pas lire et écrire la même cible
                            ».
                        </li>
                        <li>
                            <a
                                href="https://webglfundamentals.org/webgl/lessons/webgl-tips.html"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>WebGL Fundamentals — Tips</cite>
                            </a>{' '}
                            : pourquoi <code>preserveDrawingBuffer</code> n'est pas la bonne
                            solution pour accumuler une image.
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson11">
                                ← Leçon 11 : Traînées lumineuses &amp; HUD de debug
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/gpu-simulation">
                                Référence : simulation GPU &amp; transform feedback
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/webgl-renderer">
                                Référence : renderer WebGL2 &amp; instancing
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
