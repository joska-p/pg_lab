import { ClassroomLink } from '../components/ClassroomLink';

export function EmittersAndPresets() {
    return (
        <>
            <header>
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Cône polaire &amp; préréglages d'effets</h1>
                <p className="lede">
                    Aide-mémoire pour paramétrer l'émission en coordonnées polaires, injecter un
                    générateur aléatoire pur et décrire plusieurs effets sans dupliquer le moteur.
                </p>
            </header>
            <main>
                <section aria-labelledby="polar">
                    <h2 id="polar">Conversion polaire → cartésien</h2>
                    <div className="formula">
                        <div>
                            <span className="comment">
                                Tirer un angle centré sur `angle` de largeur `spread`
                            </span>
                        </div>
                        <div>theta = angle + (rand() - 0.5) * spread</div>
                        <div>speed = lerp(speedRange.min, speedRange.max, rand())</div>
                        <div>
                            <span className="comment">Projeter sur (vx, vy)</span>
                        </div>
                        <div>vx = Math.cos(theta) * speed</div>
                        <div>vy = Math.sin(theta) * speed</div>
                    </div>
                    <p>
                        En coordonnées écran Canvas 2D (<code>+y</code> vers le bas),{' '}
                        <code>-Math.PI / 2</code> pointe droit vers le haut, <code>0</code> vers la
                        droite et <code>Math.PI / 2</code> vers le bas.
                    </p>
                </section>

                <section aria-labelledby="pure-rng">
                    <h2 id="pure-rng">Pureté du cœur &amp; vent rétrocompatible</h2>
                    <div className="callout">
                        <p className="callout-title">Injecter rand: () =&gt; number</p>
                        <p>
                            Le cœur ne doit jamais appeler <code>Math.random()</code>. Passer{' '}
                            <code>rand</code> en paramètre permet à la coquille de fournir{' '}
                            <code>Math.random</code>, tandis que les démos et les tests passent un
                            PRNG déterministe avec graine.
                        </p>
                    </div>
                    <div className="formula">
                        <div>
                            <span className="comment">
                                {'// ParticleForces reste compatible avec { gravity, drag }'}
                            </span>
                        </div>
                        <div>const {`{ gravity, drag, wind = 0 }`} = forces;</div>
                        <div>const damping = Math.exp(-drag * dt);</div>
                        <div>vx = particle.vx * damping + wind * dt;</div>
                        <div>vy = particle.vy * damping + gravity * dt;</div>
                    </div>
                </section>

                <section aria-labelledby="presets">
                    <h2 id="presets">Anatomie de trois effets classiques</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Effet</th>
                                    <th>Forces (g, drag, vent)</th>
                                    <th>Rayon (début → fin)</th>
                                    <th>Mélange</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <strong>Feu</strong>
                                    </td>
                                    <td>
                                        <code>-115, 1.8, 0</code>
                                    </td>
                                    <td>
                                        <code>28 → 10</code>
                                    </td>
                                    <td>
                                        <code>lighter</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Fumée</strong>
                                    </td>
                                    <td>
                                        <code>-55, 1.4, 28</code>
                                    </td>
                                    <td>
                                        <code>14 → 48</code>
                                    </td>
                                    <td>
                                        <code>source-over</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <strong>Étincelles</strong>
                                    </td>
                                    <td>
                                        <code>420, 0.55, 0</code>
                                    </td>
                                    <td>
                                        <code>9 → 3</code>
                                    </td>
                                    <td>
                                        <code>lighter</code>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson06">
                                ← Leçon 06 : Cône d'émission, vent &amp; trois effets
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/sprites-and-offscreen">
                                Référence : sprites hors écran
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
