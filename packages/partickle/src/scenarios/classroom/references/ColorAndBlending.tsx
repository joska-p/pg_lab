import { ClassroomLink } from '../components/ClassroomLink';

export function ColorAndBlending() {
    return (
        <>
            <header>
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Couleur, courbes de vie &amp; mélange</h1>
                <p className="lede">
                    Aide-mémoire pour interpoler des propriétés sur <code>lifeFraction</code> et
                    passer du rendu opaque au mélange additif.
                </p>
            </header>
            <main>
                <section aria-labelledby="lerp">
                    <h2 id="lerp">Interpolation linéaire (lerp)</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Fonction</th>
                                    <th>Formule</th>
                                    <th>Usage</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>clamp01(t)</code>
                                    </td>
                                    <td>
                                        <code>Math.max(0, Math.min(1, t))</code>
                                    </td>
                                    <td>Borner une fraction entre 0 et 1</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>lerp(a, b, t)</code>
                                    </td>
                                    <td>
                                        <code>a + (b - a) * t</code>
                                    </td>
                                    <td>Glisser d'un nombre à un autre</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>lerpRgb(c1, c2, t)</code>
                                    </td>
                                    <td>
                                        <code>lerp</code> sur <code>r, g, b</code> +{' '}
                                        <code>Math.round</code>
                                    </td>
                                    <td>Transition douce entre deux couleurs</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>sampleGradient(stops, t)</code>
                                    </td>
                                    <td>
                                        Index <code>Math.floor(t * (n - 1))</code>
                                    </td>
                                    <td>Rampe multi-couleurs sur la durée de vie</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="blending">
                    <h2 id="blending">Modes de composition Canvas 2D</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Mode</th>
                                    <th>Effet sur les pixels</th>
                                    <th>Équivalent WebGL</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>'source-over'</code>
                                    </td>
                                    <td>Défaut : peint par-dessus le fond</td>
                                    <td>
                                        <code>SRC_ALPHA, ONE_MINUS_SRC_ALPHA</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>'lighter'</code>
                                    </td>
                                    <td>Additionne les canaux RGB (plafond 255)</td>
                                    <td>
                                        <code>SRC_ALPHA, ONE</code> (ou <code>ONE, ONE</code>)
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div className="callout">
                        <p className="callout-title">Règle d'hygiène</p>
                        <p>
                            Toujours effacer en <code>source-over</code> sur un fond sombre avant
                            d'activer <code>lighter</code>, puis restaurer <code>source-over</code>{' '}
                            à la fin de <code>draw()</code>.
                        </p>
                    </div>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson04">
                                ← Leçon 04 : Couleur de vie &amp; mélange additif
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
