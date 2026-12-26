import { ClassroomLink, ExerciseLink } from '../components/ClassroomLink';
import { FacadeDemo } from '../components/FacadeDemo';
import { Quiz } from '../components/Quiz';

export function Lesson07() {
    return (
        <>
            <header>
                <p className="eyebrow">Leçon 07 · packages/partickle</p>
                <h1>Extraire une façade React</h1>
                <p className="lede">
                    Chaque <code>Scene.tsx</code> recopie la même coquille : dimensionnement du
                    canvas, <code>ResizeObserver</code>, boucle <code>requestAnimationFrame</code>,
                    palette de sprites et nettoyage. On rassemble ce comportement dans trois modules
                    et un hook, pour que la scène se réduise à une ref de canvas.
                </p>
                <ul className="meta">
                    <li>Lecture ≈ 6 min</li>
                    <li>Pratique ≈ 20 min</li>
                    <li>Architecture React</li>
                </ul>
            </header>
            <main>
                <div className="callout">
                    <p className="callout-title">Objectif de la leçon</p>
                    <p>
                        À la fin, <code>src/core/preset.ts</code>,{' '}
                        <code>src/runtime/particleSystem.ts</code>,{' '}
                        <code>src/render/canvas2DRenderer.ts</code> et{' '}
                        <code>src/react/useParticleCanvas.ts</code> existent, et{' '}
                        <code>exercise07/Scene.tsx</code> tient en une quinzaine de lignes. Changer
                        le vent ne redémarre plus la boucle ni la palette ; seul un changement de
                        préréglage remplace les ressources.
                    </p>
                </div>

                <section aria-labelledby="rappel">
                    <h2 id="rappel">Avant de commencer : un rappel</h2>
                    <p>Un point clé de la leçon 06, tiré de mémoire avant de continuer.</p>
                    <Quiz
                        answer="a"
                        question={
                            <>
                                1. Pourquoi <code>spawnFromEmitter</code> reçoit-il{' '}
                                <code>rand</code> en paramètre ?
                            </>
                        }
                        options={[
                            { id: 'a', label: <>Pour rendre le noyau pur et testable</> },
                            { id: 'b', label: <>Pour accélérer chaque tirage dans la boucle</> },
                            { id: 'c', label: <>Pour éviter les radians dans les calculs</> },
                        ]}
                        explanation={
                            <>
                                Le noyau ne doit jamais dépendre du hasard global : la coquille
                                injecte <code>Math.random</code>, tandis qu'un test ou une démo
                                passe un PRNG à graine pour rejouer exactement la même scène.
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="duplication">
                    <h2 id="duplication">La duplication n'est pas dans le noyau</h2>
                    <p>
                        Depuis l'exercice 02, chaque <code>Scene.tsx</code> recopie la même
                        orchestration autour du noyau :
                    </p>
                    <ul>
                        <li>
                            taille du canvas, <code>devicePixelRatio</code> et{' '}
                            <code>ResizeObserver</code> ;
                        </li>
                        <li>
                            boucle <code>requestAnimationFrame</code>, <code>dt</code> borné et
                            première frame à zéro ;
                        </li>
                        <li>
                            accumulateur d'émission, apparition des particules et{' '}
                            <code>stepParticles</code> ;
                        </li>
                        <li>
                            palette <code>ImageBitmap</code>, création, <code>close()</code> et
                            boucle de dessin ;
                        </li>
                        <li>
                            nettoyage : <code>cancelAnimationFrame</code>,{' '}
                            <code>observer.disconnect()</code>, libération des sprites.
                        </li>
                    </ul>
                    <p>
                        Pendant ce temps, <code>src/core/</code> est déjà petit et stable. La
                        duplication est dans la <strong>coquille</strong> — et l'exercice 07
                        t'invite à l'extraire au lieu de laisser chaque leçon la réécrire. Les
                        exercices 03 à 06 restent archivés tels quels : c'est ta référence
                        avant/après.
                    </p>
                </section>

                <section aria-labelledby="couches">
                    <h2 id="couches">Trois couches, un seul sens de dépendance</h2>
                    <figure className="code-figure">
                        <figcaption>Découpage cible de packages/partickle</figcaption>
                        <pre aria-label="Découpage des couches">
                            <code>{`src/core/
  preset.ts            contrat déclaratif EffectPreset (types purs)
  particle.ts, emitter.ts, color.ts
src/runtime/
  particleSystem.ts    état de simulation : particles, emitAccumulator
src/render/
  canvas2DRenderer.ts  contexte 2D, DPr, palette ImageBitmap, dessin
src/react/
  useParticleCanvas.ts montage canvas, ResizeObserver, rAF, cleanup`}</code>
                        </pre>
                    </figure>
                    <p>
                        Trois notions que les scènes recopiaient à la main deviennent des contrats
                        explicites. D'abord <code>EffectPreset</code>, extrait dans{' '}
                        <code>core/preset.ts</code> : il ajoute <code>originY</code> (fraction de la
                        hauteur du canvas) pour que le runtime n'ait plus besoin de connaître les
                        identifiants d'effets. Ensuite <code>Viewport</code> pour passer les
                        dimensions à <code>advance</code>, et enfin <code>ParticleRenderer</code> —
                        un petit contrat derrière lequel un renderer WebGL pourra se glisser sans
                        changer le hook.
                    </p>
                    <figure className="code-figure">
                        <figcaption>
                            Déclarer l'origine dans le preset, plus de cas spécial
                        </figcaption>
                        <pre aria-label="originY dans EffectPreset">
                            <code>{`// Avant, dans Scene.tsx :
const originY = height * (effect.id === 'sparks' ? 0.8 : 0.86);

// Après, dans le preset :
export interface EffectPreset {
    // ...
    readonly originY: number; // fraction of viewport height
}

// fire: 0.86, smoke: 0.86, sparks: 0.8`}</code>
                        </pre>
                    </figure>
                    <p>
                        Le runtime et le renderer ne s'importent pas entre eux : tous deux lisent{' '}
                        <code>core/preset.ts</code> et les fonctions pures de <code>core/</code>. Le
                        hook React est le seul endroit qui les assemble et qui touche au DOM, à{' '}
                        <code>requestAnimationFrame</code> et à <code>Math.random</code> — la règle
                        « noyau fonctionnel / coquille impérative » du dépôt.
                    </p>
                </section>

                <section aria-labelledby="hook">
                    <h2 id="hook">Le hook : cycle de vie d'un côté, configuration de l'autre</h2>
                    <p>
                        Tu as déjà une façade « clé en main » pour <code>glaze</code>. Ici on teste
                        la forme <strong>hook</strong> : la lib expose{' '}
                        <code>useParticleCanvas</code>, le scénario reste propriétaire de son{' '}
                        <code>&lt;canvas&gt;</code> et de sa mise en page.
                    </p>
                    <figure className="code-figure">
                        <figcaption>La scène cible, une fois la façade en place</figcaption>
                        <pre aria-label="Scene cible">
                            <code>{`export function Scene() {
    const effectId = useEmitterEffect();
    const wind = useWind();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectId),
        wind,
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
                    <p>
                        Le point délicat est de ne pas confondre <strong>cycle de vie</strong> et{' '}
                        <strong>configuration</strong>. Mettre <code>preset</code> ou{' '}
                        <code>wind</code> dans les dépendances du <code>useEffect</code> recrée le
                        renderer, la palette et toute la population dès qu'on bouge un curseur. À la
                        place, le cycle de vie reste lié au montage du canvas, et la boucle lit les
                        options fraîches via <code>useEffectEvent</code> :
                    </p>
                    <figure className="code-figure">
                        <figcaption>Le cœur du hook</figcaption>
                        <pre aria-label="useEffectEvent pour lire les options à chaque frame">
                            <code>{`export function useParticleCanvas(options: ParticleCanvasOptions) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readOptions = useEffectEvent(() => options);

    useEffect(() => {
        // renderer, système, ResizeObserver, rAF : créés une fois pour ce canvas
        const tick = (now: number) => {
            const { preset, wind } = readOptions();
            if (preset !== activePreset) {
                activePreset = preset;
                renderer.setPreset(preset); // ferme l'ancienne palette, crée la nouvelle
                system.reset();
            }
            // ... dt, system.advance(...), renderer.draw(...)
        };
        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            renderer.dispose(); // ferme la palette courante
        };
    }, []);

    return canvasRef;
}`}</code>
                        </pre>
                    </figure>
                    <p>
                        React documente ce mécanisme dans{' '}
                        <a
                            href="https://react.dev/learn/separating-events-from-effects"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Separating Events from Effects</cite>
                        </a>{' '}
                        et sa référence{' '}
                        <a
                            href="https://react.dev/reference/react/useEffectEvent"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <code>useEffectEvent</code>
                        </a>
                        . En développement,{' '}
                        <a
                            href="https://react.dev/reference/react/StrictMode"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>StrictMode</cite>
                        </a>{' '}
                        rejoue chaque effet deux fois au montage : ton cleanup doit donc être
                        complet dès le premier passage.
                    </p>
                </section>

                <section aria-labelledby="evenements">
                    <h2 id="evenements">Qui réagit à quoi dans la façade</h2>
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
                                        <code>system.reset()</code>
                                    </td>
                                </tr>
                                <tr>
                                    <td>Redimensionnement</td>
                                    <td>inchangée</td>
                                    <td>inchangée</td>
                                    <td>conservée</td>
                                </tr>
                                <tr>
                                    <td>Démontage</td>
                                    <td>annulée</td>
                                    <td>
                                        <code>dispose()</code> ferme les sprites
                                    </td>
                                    <td>libérée</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <section aria-labelledby="demo">
                    <h2 id="demo">Tester la différence en direct</h2>
                    <p>
                        Bascule entre le mode <strong>naïf</strong> (les réglages sont des
                        dépendances de l'effet) et le mode <strong>façade</strong> (boucle unique,
                        configuration lue à chaque frame), puis bouge le <strong>vent</strong> et
                        change d'<strong>effet</strong>. Regarde les compteurs : boucles créées,
                        palettes créées, sprites libérés.
                    </p>
                    <FacadeDemo />
                </section>

                <section aria-labelledby="verification">
                    <h2 id="verification">Vérifier ta compréhension</h2>
                    <Quiz
                        answer="b"
                        question={<>2. Que doit provoquer un changement de vent dans la façade ?</>}
                        options={[
                            { id: 'a', label: <>Un redémarrage complet de la boucle</> },
                            { id: 'b', label: <>Aucun redémarrage : lecture dans la boucle</> },
                            { id: 'c', label: <>Une reconstruction complète de la palette</> },
                        ]}
                        explanation={
                            <>
                                Le vent est une configuration lue à chaque frame via{' '}
                                <code>useEffectEvent</code> ; seuls le montage du canvas et un
                                changement de préréglage touchent les ressources (palette,
                                population).
                            </>
                        }
                    />
                </section>

                <section aria-labelledby="pratique">
                    <h2 id="pratique">À toi de jouer</h2>
                    <p>
                        Ouvre <ExerciseLink exerciseId="exercise07">Exercice 07</ExerciseLink> dans
                        le sélecteur de scénario. Le point de départ est le scénario fonctionnel{' '}
                        <code>src/scenarios/exercise07/</code> : même comportement que l'exercice
                        06, coquille encore recopiée dans <code>Scene.tsx</code>.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Extraire le contrat</strong>
                            <span>
                                Crée <code>src/core/preset.ts</code> avec <code>BlendMode</code> et{' '}
                                <code>EffectPreset</code> (ajoute <code>originY</code>). Dans{' '}
                                <code>exercise07/effects.ts</code>, importe ce type, ajoute{' '}
                                <code>originY: 0.86</code> à <code>fire</code> et <code>smoke</code>
                                , <code>0.8</code> à <code>sparks</code>, et supprime les types
                                locaux devenus inutiles.
                            </span>
                        </li>
                        <li>
                            <strong>Créer le runtime</strong>
                            <span>
                                Crée <code>src/runtime/particleSystem.ts</code> :{' '}
                                <code>createParticleSystem(rand)</code> possède la population et{' '}
                                <code>emitAccumulator</code>, expose{' '}
                                <code>advance(dt, preset, viewport, wind?)</code> et{' '}
                                <code>reset()</code>. Aucun accès DOM, aucun import React.
                            </span>
                        </li>
                        <li>
                            <strong>Créer le renderer Canvas 2D</strong>
                            <span>
                                Déplace <code>sprite.ts</code> et la logique de dessin dans{' '}
                                <code>src/render/canvas2DRenderer.ts</code>, derrière{' '}
                                <code>ParticleRenderer</code> (<code>resize</code>,{' '}
                                <code>setPreset</code>, <code>draw</code>, <code>dispose</code>). La
                                palette appartient au renderer, qui la ferme dans{' '}
                                <code>dispose()</code> et avant chaque changement de preset.
                            </span>
                        </li>
                        <li>
                            <strong>Écrire le hook</strong>
                            <span>
                                Crée <code>src/react/useParticleCanvas.ts</code> : il retourne la
                                ref du canvas, lit <code>{`{ preset, wind }`}</code> via{' '}
                                <code>useEffectEvent</code>, garde un seul <code>useEffect</code>,
                                et remplace la palette / réinitialise le système quand{' '}
                                <code>preset</code> change.
                            </span>
                        </li>
                        <li>
                            <strong>Réduire la scène et vérifier</strong>
                            <span>
                                Réécris <code>exercise07/Scene.tsx</code> avec{' '}
                                <code>useParticleCanvas</code>, supprime le{' '}
                                <code>exercise07/sprite.ts</code> local, puis vérifie dans le
                                navigateur : vent fluide, bascule feu/fumée/étincelles,
                                redimensionnement, aucune erreur console. Profites-en pour lancer{' '}
                                <code>vp -C packages/partickle build</code>.
                            </span>
                        </li>
                    </ol>
                    <div className="solution-wrap">
                        <details className="solution">
                            <summary>Voir la solution cible</summary>
                            <figure className="code-figure">
                                <figcaption>src/core/preset.ts</figcaption>
                                <pre aria-label="Solution src/core/preset.ts">
                                    <code>{`import type { Rgb } from './color';
import type { EmitterConfig } from './emitter';
import type { ParticleForces } from './particle';

export type BlendMode = 'lighter' | 'source-over';

export interface EffectPreset {
    readonly id: string;
    readonly label: string;
    readonly emitRate: number;
    readonly forces: Required<ParticleForces>;
    readonly emitter: EmitterConfig;
    readonly originY: number;
    readonly stops: readonly Rgb[];
    readonly startRadius: number;
    readonly endRadius: number;
    readonly peakAlpha: number;
    readonly blendMode: BlendMode;
    readonly background: string;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/runtime/particleSystem.ts</figcaption>
                                <pre aria-label="Solution src/runtime/particleSystem.ts">
                                    <code>{`import { spawnFromEmitter } from '../core/emitter';
import type { Particle } from '../core/particle';
import { stepParticles } from '../core/particle';
import type { EffectPreset } from '../core/preset';

export interface Viewport {
    readonly width: number;
    readonly height: number;
}

export interface ParticleSystem {
    readonly particles: readonly Particle[];
    advance(dt: number, preset: EffectPreset, viewport: Viewport, wind?: number): void;
    reset(): void;
}

function spawnPresetParticle(
    preset: EffectPreset,
    viewport: Viewport,
    rand: () => number,
): Particle {
    const originX = viewport.width * 0.5;
    const originY = viewport.height * preset.originY;

    return spawnFromEmitter(originX, originY, preset.emitter, rand);
}

export function createParticleSystem(rand: () => number): ParticleSystem {
    let particles: Particle[] = [];
    let emitAccumulator = 0;

    return {
        get particles() {
            return particles;
        },
        advance(dt, preset, viewport, wind) {
            emitAccumulator += preset.emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawnPresetParticle(preset, viewport, rand));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt, {
                ...preset.forces,
                wind: wind ?? preset.forces.wind,
            });
        },
        reset() {
            particles = [];
            emitAccumulator = 0;
        },
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/render/canvas2DRenderer.ts</figcaption>
                                <pre aria-label="Solution src/render/canvas2DRenderer.ts">
                                    <code>{`import type { Rgb } from '../core/color';
import { lerp, paletteIndex, rgbToCss, sampleGradient } from '../core/color';
import type { Particle } from '../core/particle';
import { lifeFraction } from '../core/particle';
import type { EffectPreset } from '../core/preset';

const SPRITE_SIZE = 64;
const SPRITE_STEPS = 16;

export interface ParticleRenderer {
    resize(width: number, height: number, dpr: number): void;
    setPreset(preset: EffectPreset): void;
    draw(particles: readonly Particle[]): void;
    dispose(): void;
}

function createRadialSprite(color: Rgb, size = SPRITE_SIZE): ImageBitmap {
    const offscreen = new OffscreenCanvas(size, size);
    const ctx = offscreen.getContext('2d');

    if (ctx === null) {
        throw new Error("Can't load offscreen 2d context");
    }

    const half = size * 0.5;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

    gradient.addColorStop(0, rgbToCss(color, 1));
    gradient.addColorStop(0.35, rgbToCss(color, 0.55));
    gradient.addColorStop(0.75, rgbToCss(color, 0.12));
    gradient.addColorStop(1, rgbToCss(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    return offscreen.transferToImageBitmap();
}

function createSpritePalette(stops: readonly Rgb[], steps = SPRITE_STEPS): ImageBitmap[] {
    return Array.from({ length: steps }, (_, i) => {
        const t = steps <= 1 ? 0 : i / (steps - 1);

        return createRadialSprite(sampleGradient(stops, t));
    });
}

export function createCanvas2DRenderer(canvas: HTMLCanvasElement): ParticleRenderer {
    const context = canvas.getContext('2d');

    if (context === null) {
        throw new Error("Can't load 2d canvas context");
    }

    let width = 0;
    let height = 0;
    let palette: ImageBitmap[] = [];
    let preset: EffectPreset | null = null;

    const clearPalette = () => {
        for (const sprite of palette) {
            sprite.close();
        }

        palette = [];
    };

    return {
        resize(cssWidth, cssHeight, dpr) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
        },
        setPreset(nextPreset) {
            clearPalette();
            preset = nextPreset;
            palette = createSpritePalette(nextPreset.stops);
        },
        draw(particles) {
            if (preset === null) {
                return;
            }

            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = preset.background;
            context.fillRect(0, 0, width, height);
            context.globalCompositeOperation = preset.blendMode;

            for (const particle of particles) {
                const t = lifeFraction(particle);
                const alpha = Math.sin(t * Math.PI) * preset.peakAlpha;
                const radius = lerp(preset.startRadius, preset.endRadius, t);
                const sprite = palette[paletteIndex(t, palette.length)];

                if (sprite === undefined) {
                    continue;
                }

                context.globalAlpha = alpha;
                context.drawImage(
                    sprite,
                    particle.x - radius,
                    particle.y - radius,
                    radius * 2,
                    radius * 2,
                );
            }

            context.globalAlpha = 1;
            context.globalCompositeOperation = 'source-over';
        },
        dispose() {
            clearPalette();
            preset = null;
        },
    };
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/react/useParticleCanvas.ts</figcaption>
                                <pre aria-label="Solution src/react/useParticleCanvas.ts">
                                    <code>{`import { useEffect, useEffectEvent, useRef } from 'react';
import type { RefObject } from 'react';

import type { EffectPreset } from '../core/preset';
import { createCanvas2DRenderer } from '../render/canvas2DRenderer';
import { createParticleSystem } from '../runtime/particleSystem';

const MAX_DT = 1 / 30;

export interface ParticleCanvasOptions {
    readonly preset: EffectPreset;
    readonly wind?: number;
}

export function useParticleCanvas(
    options: ParticleCanvasOptions,
): RefObject<HTMLCanvasElement | null> {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const readOptions = useEffectEvent(() => options);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const renderer = createCanvas2DRenderer(canvas);
        const system = createParticleSystem(Math.random);

        let width = 0;
        let height = 0;
        let frameId = 0;
        let lastTime = 0;
        let activePreset: EffectPreset | null = null;

        const resize = () => {
            const rect = canvas.getBoundingClientRect();

            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const dpr = Math.min(window.devicePixelRatio, 2);

            width = rect.width;
            height = rect.height;
            renderer.resize(width, height, dpr);
        };

        const tick = (now: number) => {
            if (width === 0 || height === 0) {
                resize();
                lastTime = now;
                frameId = requestAnimationFrame(tick);

                return;
            }

            const { preset, wind } = readOptions();

            if (preset !== activePreset) {
                activePreset = preset;
                renderer.setPreset(preset);
                system.reset();
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            system.advance(dt, preset, { width, height }, wind);
            renderer.draw(system.particles);
            frameId = requestAnimationFrame(tick);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();
        frameId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            renderer.dispose();
        };
    }, []);

    return canvasRef;
}`}</code>
                                </pre>
                            </figure>
                            <figure className="code-figure">
                                <figcaption>src/scenarios/exercise07/Scene.tsx</figcaption>
                                <pre aria-label="Solution src/scenarios/exercise07/Scene.tsx">
                                    <code>{`import { useParticleCanvas } from '../../react/useParticleCanvas';
import { getEffectEntry } from './effects';
import { useEmitterEffect, useWind } from './store';

export function Scene() {
    const effectId = useEmitterEffect();
    const wind = useWind();
    const canvasRef = useParticleCanvas({
        preset: getEffectEntry(effectId),
        wind,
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
                            <p>
                                Dans <code>exercise07/effects.ts</code>, remplace{' '}
                                <code>EffectEntryDefinition</code> par{' '}
                                <code>satisfies EffectPreset</code>, typage{' '}
                                <code>EFFECT_ENTRIES</code> en <code>readonly EffectPreset[]</code>,
                                ajoute <code>originY</code> aux trois entrées et fais retourner{' '}
                                <code>EffectPreset</code> à <code>getEffectEntry</code>. Le{' '}
                                <code>exercise07/sprite.ts</code> local n'est plus utilisé.
                            </p>
                        </details>
                    </div>
                </section>

                <section aria-labelledby="source-principale">
                    <h2 id="source-principale">Source principale à lire</h2>
                    <p>
                        Lis{' '}
                        <a
                            href="https://react.dev/learn/separating-events-from-effects"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Separating Events from Effects</cite>
                        </a>{' '}
                        dans la documentation officielle React : c'est la règle qui permet à ce hook
                        de ne pas redémarrer sa boucle à chaque réglage. Complète avec{' '}
                        <a
                            href="https://react.dev/learn/synchronizing-with-effects"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <cite>Synchronizing with Effects</cite>
                        </a>{' '}
                        pour le cycle de vie et le nettoyage.
                    </p>
                    <p>
                        Garde aussi sous la main la fiche{' '}
                        <ClassroomLink to="reference/react-facade">
                            Façade React &amp; cycle de vie
                        </ClassroomLink>
                        .
                    </p>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une question sur <code>useEffectEvent</code>, le choix hook vs composant clé
                        en main, ou l'ordre des couches ? Demande-moi : je suis ton professeur.
                    </p>
                </div>
                <nav aria-label="Navigation de la leçon">
                    <ul>
                        <li>
                            <ExerciseLink exerciseId="exercise07">
                                Exercice 07 — à toi de jouer
                            </ExerciseLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson06">
                                ← Leçon 06 : Cône d'émission, vent &amp; trois effets
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/react-facade">
                                Référence : façade React &amp; cycle de vie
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
