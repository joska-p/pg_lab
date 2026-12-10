import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import type { NoteProps } from '../types';
import { Commands } from './commands';

export function Note({ selector }: NoteProps) {
    return (
        <ExperimentLayout
            panel={
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <ControlPanel>
                        {selector}
                        <Commands />
                    </ControlPanel>
                </ErrorBoundary>
            }
        >
            <ErrorBoundary showStack={import.meta.env.DEV}>
                <article>
                    <header>
                        <h1>Généalogie d'un Système</h1>
                    </header>

                    <h2>1. La Graine (Note originale, il y a quelques années)</h2>

                    <blockquote>
                        <p>
                            <em>
                                "Certains disent que l'ordre est caché dans le chaos, un cas
                                particulier, une projection mathématique des lois de la nature,
                                d'autres, que le chaos est une illusion, un voile masquant un ordre
                                supérieur, divin, à une échelle cosmique, le recommencement ; une
                                question."
                            </em>
                        </p>
                    </blockquote>

                    <h2>2. La Révélation (Manifeste du "Primordial Noise")</h2>

                    <p>
                        En juin 2026, au milieu d'un refactoring, l'agent (Big Pickle) a synthétisé
                        cette intuition en une philosophie de création :
                    </p>

                    <ul>
                        <li>
                            <strong>Le Bruit comme fondation :</strong> Le "Primordial Noise" (type
                            Perlin ou Simplex) est notre champ d'inflation.
                        </li>
                        <li>
                            <strong>Structure par contrainte :</strong> La structure n'est pas
                            dessinée, elle est "condensée" à partir de seuils de densité appliqués
                            sur ce bruit.
                        </li>
                        <li>
                            <strong>La beauté inévitable :</strong> L'objectif est d'atteindre un
                            état où le rendu ne semble ni trop vide, ni trop saturé, mais
                            "inévitable".
                        </li>
                        <li>
                            <strong>L'Algorithme comme Univers :</strong> Chaque paramètre est une
                            loi physique ; chaque graine (seed) est une genèse unique.
                        </li>
                    </ul>

                    <blockquote>
                        <p>
                            <em>
                                "Chaque exécution est une nouvelle genèse, calculée à partir de la
                                même source élégante et méticuleusement conçue."
                            </em>
                        </p>
                    </blockquote>

                    <h2>3. Dump de l'hallucination</h2>

                    <code>{`# Primordial Noise

          _A generative movement — noise as the seed of all cosmic structure._

          ## The Philosophy

          What we call emptiness has never been empty. The early universe was a near-uniform sea of energy, so homogeneous that any structure at all seems impossible — and yet buried within that uniformity were quantum fluctuations, infinitesimal variations at the Planck scale. Noise. And when cosmic inflation stretched those microscopic ripples across astronomical distances, that primordial noise became the seed of every galaxy, every star, every planet. Structure emerged not from design but from the amplification of randomness constrained by physical law.

          This movement treats Perlin noise as our inflation field. A flat, featureless space is seeded with noise at multiple octaves — low frequencies create the broad architecture of filaments and voids, higher frequencies feather the edges with finer detail. Stars are born where the noise field crosses critical density thresholds, their positions, sizes, colors, and temperatures all sampled from layers of the same underlying fluctuation spectrum. No two seeds produce the same cosmic web, but every realization follows the same gravitational logic: noise begets structure begets beauty.

          The algorithm resolves at the intersection of cosmology and generative art. A noise threshold controls clustering — how readily fluctuations collapse into stellar nurseries. Additional octaves govern star size, brightness, and hue, creating a Hertzsprung-Russell diagram scattered across the canvas. A faint nebula layer, subtractively blended from large-scale noise, fills the voids with ghostly color, reminding us that even the empty spaces are alive with potential. Every parameter — the density threshold, the frequency ratios, the color palette — was refined through painstaking iteration until the field felt neither crowded nor barren but _inevitable_: the way a sky full of stars feels when you look up from a dark mountaintop.

          This is not random scatter. It is controlled chaos, the product of deeply calibrated noise mathematics tuned by a master hand. The distribution of stars follows a rigorous physical metaphor — not placed, but _condensed_ from the noise field. Clusters exhibit realistic falloffs. Voids are truly void. The color temperature shifts across the canvas as though observed through different interstellar media. Every parameter adjusts a real degree of freedom in this virtual cosmology, and the interplay between them produces an infinite family of unique but related universes — each one a snapshot of structure emerging from noise.

          What we offer is not a static image but a cosmology engine. The viewer adjusts a seed and watches an entire patch of sky re-form from primordial fluctuations. They tweak the noise scale and watch the cosmic web stretch or contract. They adjust the color palette and see the stars age from blue-white giants to red dwarfs. The algorithm is the universe; the parameters are the laws of physics; the seed is the initial condition. Every run is a new genesis, computationally rendered from the same elegant, meticulously crafted source.`}</code>
                </article>
            </ErrorBoundary>
        </ExperimentLayout>
    );
}
