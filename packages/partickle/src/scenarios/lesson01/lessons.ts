import type { ColorNames } from '@repo/ui/tokens/tint.stylex';

export type LessonChapterId = 'noyau' | 'image' | 'architecture' | 'interaction';

export interface LessonChapter {
    readonly id: LessonChapterId;
    readonly label: string;
    readonly summary: string;
    readonly tint: ColorNames;
}

export interface LessonSource {
    readonly label: string;
    readonly href: string;
}

export interface LessonSummary {
    readonly id: string;
    readonly number: string;
    readonly title: string;
    readonly chapter: LessonChapterId;
    readonly summary: string;
    readonly points: readonly string[];
    readonly snippet: string;
    readonly source: LessonSource;
}

export const LESSON_CHAPTERS = [
    {
        id: 'noyau',
        label: 'Noyau',
        summary: 'La physique d’une particule et d’une population, sans DOM.',
        tint: 'amber',
    },
    {
        id: 'image',
        label: 'Image',
        summary: 'Couleur, sprites, émission polaire et effets reconnaissables.',
        tint: 'orange',
    },
    {
        id: 'architecture',
        label: 'Architecture',
        summary: 'Façade React, renderer WebGL2 et simulation GPU.',
        tint: 'aqua',
    },
    {
        id: 'interaction',
        label: 'Interaction',
        summary: 'Champs de forces, traînées persistantes et observabilité.',
        tint: 'purple',
    },
] as const satisfies readonly LessonChapter[];

export const LESSON_SUMMARIES = [
    {
        id: 'lesson-01',
        number: '01',
        title: 'Une particule, trois équations',
        chapter: 'noyau',
        summary:
            'Un système de particules est une boucle en quatre temps : émettre, intégrer, rendre, retirer. On commence par une seule particule, avec un état explicite et un pas de temps en secondes.',
        points: [
            'Intégration semi-implicite : la vitesse reçoit l’accélération avant la position.',
            '`dt` est borné (1/30 s) pour rester stable ; `lifeFraction = age / lifetime` pilote les courbes.',
            'Le noyau est pur : `stepParticle(particle, dt, forces)` ne connaît ni le DOM ni l’horloge.',
        ],
        snippet: `const dt = Math.min((now - last) / 1000, 1 / 30);

v += a * dt;       // semi-implicit Euler
p += v * dt;
age += dt;
lifeFraction = age / lifetime;`,
        source: {
            label: 'The Nature of Code — A single particle',
            href: 'https://natureofcode.com/particles/#a-single-particle',
        },
    },
    {
        id: 'lesson-02',
        number: '02',
        title: 'Une particule devient une foule',
        chapter: 'noyau',
        summary:
            'Pour une fontaine ou une flamme, les particules naissent en continu et à des âges différents. Un émetteur à débit constant et un accumulateur d’émission rendent la population indépendante du framerate.',
        points: [
            'L’accumulateur garde la fraction de particule non émise entre deux frames.',
            '`stepParticles` avance toutes les particules et retire les mortes.',
            '`Math.random` reste dans la coquille : le noyau reçoit un `rand` injecté.',
        ],
        snippet: `emitAccumulator += emitRate * dt;

while (emitAccumulator >= 1) {
    particles.push(spawnFromEmitter(origin, emitter, rand));
    emitAccumulator -= 1;
}

particles = particles.filter((particle) => !isDead(particle));`,
        source: {
            label: 'The Nature of Code — A particle emitter',
            href: 'https://natureofcode.com/particles/#a-particle-emitter',
        },
    },
    {
        id: 'lesson-03',
        number: '03',
        title: 'La traînée freine la vitesse',
        chapter: 'noyau',
        summary:
            'Sans résistance, la gravité accélère indéfiniment. La traînée est une accélération opposée à la vitesse ; l’amortir avec l’exponentielle garde la simulation stable quel que soit `dt` et fait apparaître une vitesse limite.',
        points: [
            '`v *= exp(-drag * dt)` est la solution exacte de `dv/dt = -drag · v` sur un pas `dt`.',
            'La vitesse limite vaut `gravity / drag` quand la gravité compense la traînée.',
            'Les forces sont explicites (`gravity`, `drag`, puis `wind`) et partagées par défaut.',
        ],
        snippet: `const damping = Math.exp(-drag * dt);
const vx = particle.vx * damping + wind * dt;
const vy = particle.vy * damping + gravity * dt;

x += vx * dt;
y += vy * dt;`,
        source: {
            label: 'The Nature of Code — Forces',
            href: 'https://natureofcode.com/forces/',
        },
    },
    {
        id: 'lesson-04',
        number: '04',
        title: 'Couleur de vie & mélange additif',
        chapter: 'image',
        summary:
            'La fraction de vie devient un axe visuel : on échantillonne un dégradé de couleurs au fil de la vie de la particule, puis on additionne les lumières au lieu de les recouvrir.',
        points: [
            '`sampleGradient(stops, lifeFraction)` interpole linéairement entre des couleurs RVB.',
            'Le mode `lighter` additionne les canaux : les superpositions deviennent incandescentes.',
            'Fond sombre obligatoire, et retour à `source-over` à la fin du rendu.',
        ],
        snippet: `const color = sampleGradient(preset.stops, t);

ctx.globalCompositeOperation = 'source-over';
ctx.fillStyle = preset.background;
ctx.fillRect(0, 0, width, height);
ctx.globalCompositeOperation = 'lighter';
ctx.fillStyle = rgbToCss(color, alpha);`,
        source: {
            label: 'The Nature of Code — Additive blending',
            href: 'https://natureofcode.com/particles/#image-textures-and-additive-blending',
        },
    },
    {
        id: 'lesson-05',
        number: '05',
        title: 'Sprites doux & palette hors écran',
        chapter: 'image',
        summary:
            'Dessiner un disque dur avec `arc()` ou recréer un dégradé par particule coûte cher. On pré-rend une petite palette de sprites radiaux hors écran, puis on les copie avec `drawImage` et une enveloppe d’opacité douce.',
        points: [
            '16 `ImageBitmap` pré-calculés le long du dégradé, indexés par `paletteIndex(t, size)`.',
            '`OffscreenCanvas.transferToImageBitmap()` crée les sprites, `close()` libère la mémoire.',
            '`alpha = sin(t · π) × peakAlpha` fait naître et mourir chaque particule en douceur.',
        ],
        snippet: `const offscreen = new OffscreenCanvas(64, 64);
const ctx = offscreen.getContext('2d');
// ... radial gradient fill
const sprite = offscreen.transferToImageBitmap();

// à chaque frame
ctx.globalAlpha = Math.sin(t * Math.PI) * preset.peakAlpha;
ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);`,
        source: {
            label: 'MDN — Optimizing canvas',
            href: 'https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas#pre-render_similar_primitives_or_repeating_objects_on_an_offscreen_canvas',
        },
    },
    {
        id: 'lesson-06',
        number: '06',
        title: "Cône d'émission, vent & trois effets",
        chapter: 'image',
        summary:
            'Un jet se décrit naturellement en coordonnées polaires : une direction, une ouverture et une vitesse. En rendant l’émetteur, les forces et le rendu déclaratifs, un seul moteur produit feu, fumée et étincelles.',
        points: [
            '`angle`, `spread`, `speed`, `lifetime` : le cône polaire remplace la boîte cartésienne.',
            'Chaque preset décrit forces, stops, rayons, `blendMode` et `originY`.',
            'Le rayon suit `lerp(startRadius, endRadius, t)` : le feu rétrécit, la fumée gonfle.',
        ],
        snippet: `const angle = emitter.angle + (rand() - 0.5) * emitter.spread;
const speed = lerp(emitter.speed.min, emitter.speed.max, rand());
const vx = Math.cos(angle) * speed;
const vy = Math.sin(angle) * speed;

radius = lerp(preset.startRadius, preset.endRadius, t);`,
        source: {
            label: 'The Nature of Code — Oscillation',
            href: 'https://natureofcode.com/oscillation/',
        },
    },
    {
        id: 'lesson-07',
        number: '07',
        title: 'Extraire une façade React',
        chapter: 'architecture',
        summary:
            'La duplication vit dans la coquille : dimensionnement, boucle rAF, nettoyage. On la factorise derrière un runtime, un contrat de renderer et un hook `useParticleCanvas` qui sépare cycle de vie et configuration.',
        points: [
            'Sens unique des dépendances : `core` → `runtime` → `render` → `react`.',
            '`ParticleRenderer` expose `resize`, `setPreset`, `draw`, `dispose`.',
            '`useEffectEvent` lit les options fraîches sans relancer la boucle à chaque réglage.',
        ],
        snippet: `export function useParticleCanvas(options: ParticleCanvasOptions) {
    const readOptions = useEffectEvent(() => options);

    useEffect(() => {
        // possède le canvas, le ResizeObserver et la boucle rAF
        // relancé uniquement quand le moteur ou le renderer change
    }, [engineKind, rendererKind]);

    return canvasRef;
}`,
        source: {
            label: 'React — Separating Events from Effects',
            href: 'https://react.dev/learn/separating-events-from-effects',
        },
    },
    {
        id: 'lesson-08',
        number: '08',
        title: 'Un renderer WebGL derrière le même contrat',
        chapter: 'architecture',
        summary:
            'Le même `ParticleRenderer` peut être implémenté en WebGL2 : un quad unité instancié, huit floats par instance et un seul `drawArraysInstanced` dessinent toute la population dans un shader.',
        points: [
            '`vertexAttribDivisor(location, 1)` avance les attributs une fois par particule.',
            'Le fragment shader adoucit le bord avec `1 - smoothstep(0, 1, length(v_corner))`.',
            '`lighter` devient `blendFunc(SRC_ALPHA, ONE)` ; un canvas ne change pas de contexte, d’où la `key` React.',
        ],
        snippet: `gl.bindVertexArray(vao);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, preset.blendMode === 'lighter' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, particles.length);

// fragment
float falloff = 1.0 - smoothstep(0.0, 1.0, length(v_corner));
fragColor = vec4(v_color.rgb, v_color.a * falloff * falloff);`,
        source: {
            label: 'WebGL2 Fundamentals — Instanced Drawing',
            href: 'https://webgl2fundamentals.org/webgl/lessons/webgl-instanced-drawing.html',
        },
    },
    {
        id: 'lesson-09',
        number: '09',
        title: 'Le GPU simule : transform feedback et ping-pong',
        chapter: 'architecture',
        summary:
            'Avec Brasier, la simulation CPU devient le goulot. Le contrat `ParticleEngine` masque le choix CPU/GPU ; le moteur GPU déplace l’état dans deux buffers échangés à chaque frame par transform feedback.',
        points: [
            '8 floats par particule : `vec4` état `(x, y, vx, vy)` + `vec4` méta `(age, lifetime, seed, réserve)` ; un pool recyclé par cycle.',
            'Transform feedback écrit le résultat du vertex shader dans un second buffer, sans readback.',
            'Le rendu lit directement ce tampon d’état en instancié ; `capacity = ceil(emitRate × lifetime.max × 1.15)`.',
        ],
        snippet: `gl.bindBuffer(gl.ARRAY_BUFFER, null);
gl.bindVertexArray(readUpdateVao);
gl.enable(gl.RASTERIZER_DISCARD);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, writeBuffer);
gl.beginTransformFeedback(gl.POINTS);
gl.drawArrays(gl.POINTS, 0, capacity);
gl.endTransformFeedback();
// puis échanger read ↔ write`,
        source: {
            label: 'WebGL2 Fundamentals — GPGPU',
            href: 'https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html',
        },
    },
    {
        id: 'lesson-10',
        number: '10',
        title: 'Des champs de forces interactifs',
        chapter: 'interaction',
        summary:
            'Gravité et vent sont uniformes : chaque particule reçoit la même accélération. Un champ de forces évalue un vecteur à la position de chaque particule, avec le temps et le pointeur dans son contexte.',
        points: [
            'Trois briques additives : tourbillon autour du centre, flux sinusoïdal sans divergence, aimant sous le pointeur.',
            'Le même calcul traverse CPU (`stepParticle` + `FieldStep`) et GLSL (`u_time`, `u_pointer`, `u_forceSources`).',
            'Le pointeur est écouté par le hook et fusionné dans `overrides.field` sans relancer le moteur.',
        ],
        snippet: `// tourbillon : tangentiel, s’éteint avec la distance au centre
f = max(0, 1 - r / R)^2;
F += vortex * f * (-d.y, d.x) / max(r, 1);

// flux sans divergence
F += flow * (-sin(a) * sin(b), -cos(a) * cos(b));

// aimant : attire (positif) ou repousse (négatif)
F += pointer * f * d / max(r, 1);`,
        source: {
            label: 'The Nature of Code — Flow Fields',
            href: 'https://natureofcode.com/autonomous-agents/#flow-fields',
        },
    },
    {
        id: 'lesson-11',
        number: '11',
        title: 'Traînées lumineuses & HUD de debug',
        chapter: 'interaction',
        summary:
            'Effacer le canvas à chaque frame jette le passé. Pour des traînées, on fond l’image précédente vers le fond avec l’exponentielle `exp(-dt / τ)` ; en WebGL, on ping-pongue deux framebuffers. Un HUD émet à 4 Hz pour observer sans casser le framerate.',
        points: [
            'Canvas 2D : remplir le fond avec alpha `1 - fade` en `source-over` laisse persister l’image précédente.',
            'WebGL : `TrailTarget` alterne deux textures/FBO, `fade = 0` à la première frame et après resize.',
            'Stats émises toutes les 250 ms via `useEffectEvent` : fps, frame, canvas, moteur, preset, particules, pointeur.',
        ],
        snippet: `const fade = trail > 0 ? Math.exp(-dt / trail) : 0;

// Canvas 2D
fillStyle = rgbToCss(background, 1 - fade);
fillRect(0, 0, width, height);

// WebGL : lire la texture précédente et écrire dans l’autre
fragColor = vec4(mix(u_background, texture(u_texture, v_uv).rgb, fade), 1.0);`,
        source: {
            label: 'WebGL Fundamentals — Render to a Texture',
            href: 'https://webglfundamentals.org/webgl/lessons/webgl-render-to-texture.html',
        },
    },
] as const satisfies readonly LessonSummary[];

export function getLessonsForChapter(chapterId: LessonChapterId): readonly LessonSummary[] {
    return LESSON_SUMMARIES.filter((lesson) => lesson.chapter === chapterId);
}

export function getLessonAnchor(id: string): string {
    return `showcase-${id}`;
}
