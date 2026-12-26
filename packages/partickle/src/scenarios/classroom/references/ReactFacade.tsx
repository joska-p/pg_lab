import { ClassroomLink } from '../components/ClassroomLink';

export function ReactFacade() {
    return (
        <>
            <header>
                <p className="eyebrow">Référence · packages/partickle</p>
                <h1>Façade React &amp; cycle de vie</h1>
                <p className="lede">
                    Aide-mémoire pour séparer la simulation, le rendu et la boucle React : un
                    contrat déclaratif partagé, trois modules, et un hook qui garde la boucle en vie
                    pendant que la configuration change.
                </p>
            </header>
            <main>
                <section aria-labelledby="layers">
                    <h2 id="layers">Sens de dépendance</h2>
                    <div className="formula">
                        <div>
                            <span className="comment">Scénario → façade → implémentation</span>
                        </div>
                        <div>scenarios/exerciseNN → react/useParticleCanvas</div>
                        <div>react → runtime/particleSystem + render/canvas2DRenderer</div>
                        <div>runtime + render → core/preset + core maths</div>
                        <div>
                            <span className="comment">
                                Aucun retour : pas de React dans runtime
                            </span>
                        </div>
                    </div>
                    <div className="ref-grid">
                        <div className="ref-card">
                            <h3>
                                <code>core/preset.ts</code>
                            </h3>
                            <p>
                                Le contrat déclaratif <code>EffectPreset</code> : émission, forces,{' '}
                                <code>originY</code>, dégradé, rayons, alpha, mélange, fond.
                            </p>
                        </div>
                        <div className="ref-card">
                            <h3>
                                <code>runtime/particleSystem.ts</code>
                            </h3>
                            <p>
                                Objet vivant sans React ni DOM : possède <code>particles</code>,{' '}
                                <code>emitAccumulator</code> et <code>rand</code> injecté.
                            </p>
                        </div>
                        <div className="ref-card">
                            <h3>
                                <code>render/canvas2DRenderer.ts</code>
                            </h3>
                            <p>
                                Possède le contexte, la taille/DPr, la palette{' '}
                                <code>ImageBitmap</code> et sa libération via <code>dispose()</code>
                                .
                            </p>
                        </div>
                        <div className="ref-card">
                            <h3>
                                <code>react/useParticleCanvas.ts</code>
                            </h3>
                            <p>
                                Possède le cycle de vie : montage du canvas,{' '}
                                <code>ResizeObserver</code>, <code>requestAnimationFrame</code>,
                                nettoyage.
                            </p>
                        </div>
                    </div>
                </section>

                <section aria-labelledby="contracts">
                    <h2 id="contracts">Les trois contrats</h2>
                    <div className="code-figure">
                        <pre aria-label="Contrats runtime et renderer">
                            <code>{`export interface ParticleSystem {
    readonly particles: readonly Particle[];
    advance(dt: number, preset: EffectPreset, viewport: Viewport, wind?: number): void;
    reset(): void;
}

export interface ParticleRenderer {
    resize(cssWidth: number, cssHeight: number, dpr: number): void;
    setPreset(preset: EffectPreset): void;
    draw(particles: readonly Particle[]): void;
    dispose(): void;
}

export interface ParticleCanvasOptions {
    readonly preset: EffectPreset;
    readonly wind?: number;
}

export function useParticleCanvas(
    options: ParticleCanvasOptions,
): RefObject<HTMLCanvasElement | null>;`}</code>
                        </pre>
                    </div>
                    <p>
                        <code>wind</code> est optionnel : omis, le runtime lit{' '}
                        <code>preset.forces.wind</code> ; fourni, il surcharge le préréglage pour la
                        frame. Le hook retourne la ref à poser sur le <code>&lt;canvas&gt;</code> du
                        scénario, qui garde la main sur la mise en page.
                    </p>
                </section>

                <section aria-labelledby="lifecycle">
                    <h2 id="lifecycle">Qui réagit à quoi</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Événement</th>
                                    <th>Boucle</th>
                                    <th>Palette</th>
                                    <th>Population</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>Vent modifié</td>
                                    <td>inchangée</td>
                                    <td>inchangée</td>
                                    <td>inchangée, force relue</td>
                                </tr>
                                <tr>
                                    <td>Préréglage changé</td>
                                    <td>inchangée</td>
                                    <td>fermée puis recréée</td>
                                    <td>
                                        remise à zéro (<code>reset()</code>)
                                    </td>
                                </tr>
                                <tr>
                                    <td>Redimensionnement</td>
                                    <td>inchangée</td>
                                    <td>inchangée</td>
                                    <td>conservée</td>
                                </tr>
                                <tr>
                                    <td>Démontage canvas</td>
                                    <td>
                                        <code>cancelAnimationFrame</code>
                                    </td>
                                    <td>
                                        <code>close()</code> via <code>dispose()</code>
                                    </td>
                                    <td>libérée avec le système</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="pitfalls">
                    <h2 id="pitfalls">Pièges à garder en tête</h2>
                    <div className="callout callout--warm">
                        <p className="callout-title">Cycle de vie ≠ configuration</p>
                        <p>
                            Les dépendances de <code>useEffect</code> décrivent quand le cycle de
                            vie redémarre. Mettre <code>preset</code> ou <code>wind</code> dans les
                            dépendances recrée renderer, palette et population à chaque réglage.
                            Lis-les dans la boucle via <code>useEffectEvent</code>, et garde le
                            cycle de vie lié au canvas.
                        </p>
                    </div>
                    <ul>
                        <li>
                            En développement, <code>StrictMode</code> exécute chaque effet deux fois
                            au montage : le cleanup doit annuler la boucle, déconnecter
                            l'observateur et fermer les sprites.
                        </li>
                        <li>
                            <code>drawImage</code> prend toujours les quatre derniers arguments
                            (largeur et hauteur) pour éviter le décalage d'un sprite 64×64.
                        </li>
                        <li>
                            Remets <code>globalAlpha = 1</code> et{' '}
                            <code>globalCompositeOperation = &apos;source-over&apos;</code> après la
                            boucle de dessin.
                        </li>
                        <li>
                            Garde le renderer derrière <code>ParticleRenderer</code> : passer à
                            WebGL consistera à écrire un nouveau module et à brancher la même
                            façade.
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson07">
                                ← Leçon 07 : Extraire une façade React
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson06">
                                ← Leçon 06 : Cône d'émission, vent &amp; trois effets
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/emitters-and-presets">
                                Référence : cône polaire &amp; préréglages
                            </ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
