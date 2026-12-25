import { ClassroomLink } from '../components/ClassroomLink';

export function SpritesAndOffscreen() {
    return (
        <>
            <header>
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Sprites hors écran &amp; enveloppes</h1>
                <p className="lede">
                    Aide-mémoire pour remplacer les primitives coûteuses par des sprites radiaux
                    pré-calculés, lisser l'apparition des particules et préparer la transition vers
                    les textures WebGL.
                </p>
            </header>
            <main>
                <section aria-labelledby="compare">
                    <h2 id="compare">Trois façons de dessiner une particule douce</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Approche</th>
                                    <th>Coût par frame</th>
                                    <th>Rendu</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>arc()</code> + <code>fill()</code>
                                    </td>
                                    <td>Chemin + chaîne CSS par particule</td>
                                    <td>Disques nets (effet confetti)</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>createRadialGradient</code> en boucle
                                    </td>
                                    <td>Alloue un gradient à chaque particule</td>
                                    <td>Doux, mais lourd sur CPU</td>
                                </tr>
                                <tr>
                                    <td>
                                        Palette de sprites + <code>drawImage</code>
                                    </td>
                                    <td>
                                        Un seul blit GPU/2D + <code>globalAlpha</code>
                                    </td>
                                    <td>Doux, dégradé de vie conservé</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="formula">
                    <h2 id="formula">Index de palette &amp; enveloppes</h2>
                    <div className="formula">
                        <div>
                            <span className="comment">
                                Quantifier t ∈ [0, 1] sur un cache de `size` sprites{' '}
                            </span>
                        </div>
                        <div>paletteIndex(t, size) = min(size - 1, floor(clamp01(t) * size))</div>
                        <div>
                            <span className="comment">Apparition puis disparition douce</span>
                        </div>
                        <div>envelope(t) = Math.sin(t * Math.PI)</div>
                    </div>
                    <div className="callout">
                        <p className="callout-title">Hygiène globalAlpha &amp; WebGL</p>
                        <p>
                            Remets toujours <code>context.globalAlpha = 1</code> à la fin de{' '}
                            <code>draw()</code>, sinon le fond de la frame suivante sera
                            semi-transparent (traînée fantôme). En WebGL, une seule texture radiale
                            blanche suffit : on la multiplie par la couleur de sommet directement
                            dans le fragment shader via <code>gl_PointCoord</code>.
                        </p>
                    </div>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson05">
                                ← Leçon 05 : Sprites doux &amp; palette hors écran
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/color-and-blending">
                                Référence : couleur &amp; mélange
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
