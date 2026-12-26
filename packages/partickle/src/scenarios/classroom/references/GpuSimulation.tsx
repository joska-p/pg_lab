import { ClassroomLink } from '../components/ClassroomLink';

export function GpuSimulation() {
    return (
        <>
            <header>
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Simulation GPU &amp; transform feedback</h1>
                <p className="lede">
                    Aide-mémoire pour déplacer la mise à jour des particules sur le GPU : un tampon
                    d'état par particule, deux buffers en ping-pong, un pass de transform feedback
                    et un rendu instancié qui lit le même tampon.
                </p>
            </header>
            <main>
                <section aria-labelledby="pipeline">
                    <h2 id="pipeline">Le pipeline en une ligne</h2>
                    <div className="formula">
                        <div>
                            <span className="comment">
                                CPU : uniformes seulement (dt, preset, vent)
                            </span>
                        </div>
                        <div>
                            buffer état A → vertex shader update → transform feedback → buffer état
                            B
                        </div>
                        <div>
                            buffer état B → shader de rendu instancié → un seul drawArraysInstanced
                        </div>
                        <div>
                            <span className="comment">
                                swap A ↔ B à chaque frame, zéro readback
                            </span>
                        </div>
                    </div>
                    <p>
                        Avec transform feedback, la sortie du vertex shader n'est pas rasterisée :
                        elle est recopiée dans un buffer. En WebGL2, cela ne demande aucune
                        extension de texture flottante, contrairement à l'approche GPGPU par
                        ping-pong de textures.
                    </p>
                </section>

                <section aria-labelledby="layout">
                    <h2 id="layout">Le tampon d'état</h2>
                    <div className="code-figure">
                        <pre aria-label="Disposition de l'état par particule">
                            <code>{`// 8 floats = 32 octets par particule
a_state = vec4(x, y, vx, vy)        // offset 0
a_meta  = vec4(age, lifetime, seed, unused) // offset 16
// age < 0   : en attente de naissance
// 0 <= age < lifetime : vivante, intégrée
// age >= lifetime : morte, invisible jusqu'au prochain cycle`}</code>
                        </pre>
                    </div>
                    <p>
                        Le pool est un cycle par emplacement : chaque slot émet une particule par
                        cycle de durée <code>capacity / emitRate</code>. Pour que la durée de vie
                        tienne dans un cycle, on prend une marge :
                    </p>
                    <div className="formula">
                        <div>capacity = ceil(emitRate × lifetime.max × 1.15)</div>
                        <div>cycle = capacity / emitRate</div>
                        <div>age initial = (i / capacity) × cycle − cycle</div>
                    </div>
                    <p>
                        Les âges négatifs initiaux décalent les naissances uniformément : le débit
                        d'émission reste <code>emitRate</code> particules par seconde et le régime
                        établi s'installe en un cycle. Quand <code>age ≥ cycle</code>, le shader
                        réinitialise le slot avec un nouveau <code>seed</code> haché.
                    </p>
                </section>

                <section aria-labelledby="update">
                    <h2 id="update">Le pass de mise à jour</h2>
                    <ol>
                        <li>
                            Lier le programme de mise à jour, les uniformes du preset et la VAO qui
                            lit le buffer <strong>courant</strong>.
                        </li>
                        <li>
                            <code>
                                transformFeedbackVaryings(program, ['v_state', 'v_meta'],
                                INTERLEAVED_ATTRIBS)
                            </code>{' '}
                            doit être appelé <strong>avant</strong> <code>linkProgram</code>.
                        </li>
                        <li>
                            <code>bindBufferBase(TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer)</code>{' '}
                            cible le buffer <strong>suivant</strong>. Le buffer cible ne doit pas
                            être lié à <code>ARRAY_BUFFER</code> à ce moment.
                        </li>
                        <li>
                            <code>enable(RASTERIZER_DISCARD)</code>, puis{' '}
                            <code>beginTransformFeedback(POINTS)</code>,{' '}
                            <code>drawArrays(POINTS, 0, capacity)</code>,{' '}
                            <code>endTransformFeedback()</code>.
                        </li>
                        <li>
                            Délier le buffer de transform feedback, désactiver{' '}
                            <code>RASTERIZER_DISCARD</code>, puis échanger courant ↔ suivant.
                        </li>
                    </ol>
                    <div className="code-figure">
                        <pre aria-label="Séquence transform feedback">
                            <code>{`gl.bindBuffer(gl.ARRAY_BUFFER, null);
gl.bindVertexArray(readUpdateVao);
gl.enable(gl.RASTERIZER_DISCARD);
gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer);
gl.beginTransformFeedback(gl.POINTS);
gl.drawArrays(gl.POINTS, 0, capacity);
gl.endTransformFeedback();
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
gl.disable(gl.RASTERIZER_DISCARD);
// swap read <-> write (buffer + VAOs update + VAOs render)`}</code>
                        </pre>
                    </div>
                </section>

                <section aria-labelledby="render">
                    <h2 id="render">Le rendu lit le même tampon</h2>
                    <p>
                        Le programme de rendu reçoit les mêmes attributs <code>a_state</code> et{' '}
                        <code>a_meta</code>, cette fois avec{' '}
                        <code>vertexAttribDivisor(location, 1)</code> pour avancer d'une particule
                        par instance, plus le quad unité <code>a_corner</code> en diviseur 0. Le
                        vertex shader calcule <code>t = age / lifetime</code>, l'enveloppe{' '}
                        <code>sin(t·π) × peakAlpha</code>, le rayon via{' '}
                        <code>mix(startRadius, endRadius, t)</code> et échantillonne une petite
                        texture LUT (64 pixels) du dégradé du preset construite avec{' '}
                        <code>sampleGradient</code>. Si la particule est morte ou pas encore née, le
                        rayon vaut 0 : le quad dégénère et ne couvre aucun pixel.
                    </p>
                    <p>
                        Le mélange reste le même qu'en leçon 08 : fond opaque via{' '}
                        <code>clearColor</code>, <code>SRC_ALPHA, ONE</code> pour{' '}
                        <code>lighter</code>, <code>SRC_ALPHA, ONE_MINUS_SRC_ALPHA</code> pour{' '}
                        <code>source-over</code>.
                    </p>
                </section>

                <section aria-labelledby="pitfalls">
                    <h2 id="pitfalls">Pièges à garder en tête</h2>
                    <div className="callout callout--warm">
                        <p className="callout-title">Deux tampons, deux VAO par tampon</p>
                        <p>
                            Un même buffer ne peut pas être lié à <code>ARRAY_BUFFER</code> et à{' '}
                            <code>TRANSFORM_FEEDBACK_BUFFER</code> en même temps. Débrasse le tampon
                            cible de <code>ARRAY_BUFFER</code> avant <code>bindBufferBase</code>, et
                            délien le point de liaison feedback après{' '}
                            <code>endTransformFeedback</code>. La VAO d'update (diviseur 0) et la
                            VAO de rendu (diviseur 1) ne sont pas interchangeables.
                        </p>
                    </div>
                    <ul>
                        <li>
                            <code>transformFeedbackVaryings</code> s'appelle avant{' '}
                            <code>linkProgram</code> ; sinon les varyings ne sont pas capturés.
                        </li>
                        <li>
                            <code>RASTERIZER_DISCARD</code> évite d'exécuter le fragment shader
                            pendant le pass de mise à jour.
                        </li>
                        <li>
                            Ne lis jamais l'état avec <code>getBufferSubData</code> dans la boucle :
                            le CPU ne fournit que des uniformes.
                        </li>
                        <li>
                            Garde une référence de preset stable : la comparaison par identité du
                            hook déclenche <code>setPreset</code> (et donc la réinitialisation du
                            pool) dès que l'objet preset change.
                        </li>
                        <li>
                            Changer de moteur ou de renderer recrée les ressources GPU : laisse le{' '}
                            <code>key</code> React sur le canvas et le choix du moteur dans les
                            dépendances de l'effet du hook.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="sources">
                    <h2 id="sources">Sources</h2>
                    <ul>
                        <li>
                            <a
                                href="https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>WebGL2 Fundamentals — GPGPU</cite>
                            </a>{' '}
                            : exemple de particules avec transform feedback et ping-pong de buffers.
                        </li>
                        <li>
                            <a
                                href="https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/transformFeedbackVaryings"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>MDN — transformFeedbackVaryings()</cite>
                            </a>{' '}
                            : référence API et ordre d'appel avant le link.
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson09">← Leçon 09 : Le GPU simule</ClassroomLink>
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
