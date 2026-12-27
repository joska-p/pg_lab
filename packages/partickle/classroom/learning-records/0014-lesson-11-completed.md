# Leçon 11 terminée : traînées lumineuses, ping-pong WebGL et HUD de debug

L'utilisateur a terminé l'exercice 11 :

- `core/preset.ts` : `trail` ajouté à `PresetDefinition`, `ParticleOverrides` et
  `ResolvedParticleFields`, résolu par `overrides.trail ?? preset.trail ?? 0`.
- `runtime/particleSystem.ts` : `advance` renvoie les `ResolvedParticleFields` pour transmettre
  `trail` et les champs résolus au moteur.
- `render/renderer.ts` : `ParticleRenderer.draw(particles, dt, trail)`.
- `render/trailTarget.ts` : `trailFade(dt, persistence)` et `createTrailTarget(gl)` (deux textures
  RGBA8 + deux FBO, quad plein écran `mix(fond, précédent, fade)`, `resize`/`begin`/`present`/
  `dispose`, `fade = 0` à la première frame et après resize, échange ping-pong dans `present`).
- `render/canvas2DRenderer.ts` : fond mélangé avec `rgba(fond, 1 - fade)` ; le bug `cssToRgb` sur
  un fond hex a été corrigé en `hexToRgb`.
- `render/webglRenderer.ts` et `engine/gpuParticleEngine.ts` : `begin` avant les particules,
  `present` après (même sans particule), plus de `clearColor`/`clear` de fond, `dispose` de la
  cible ; le moteur GPU mémorise `lastDt`/`lastTrail` et estime les particules vivantes via
  `emitRate × durée de vie moyenne`.
- `engine/particleEngine.ts` : `EngineStats` et `getStats()` ; le moteur CPU renvoie les
  particules vivantes exactes et `capacity: null`, le moteur GPU l'estimation et la capacité du
  pool.
- `react/useParticleCanvas.ts` : `ParticleStats` et `onStats`, émission à 4 Hz (fenêtre de
  250 ms) via `useEffectEvent`, sans re-render React par frame.
- `react/DebugOverlay.tsx` : panneau absolu monospace `pointer-events: none` (fps/frame, canvas
  en pixels réels + DPR, moteur/renderer, preset, traînée, particules/pool, curseur).
- `exercise11/Scene.tsx` : `useTrail`/`useEngine`/`useRenderer`, `trail` dans les overrides,
  `onStats`, `key` canvas par couple moteur/renderer, overlay au-dessus du canvas.
- `exercise11/presets.ts` : valeurs `trail` par défaut (Nébuleuse 0,42 s, Feu 0,28 s, Fumée
  0,45 s, Étincelles 0,55 s, Brasier 0,35 s).

Observation visuelle : les traînées de Nébuleuse sont beaucoup plus brillantes que la démo
`TrailDemo` (≈ 2 700 particules, sprites 10–22 px, fusion additive contre 260 particules et
sprites 3,5–8 px dans la démo) ; le fondu est bien identique et disparaît à `trail = 0`.

L'utilisateur avait réorganisé sa copie locale `exercise11/lib/render/` en sous-dossiers
`2d/` et `webgl/` avec shaders inline ; la promotion dans `src/` conserve le layout plat existant
et les fichiers `.glsl?raw` partagés, en adaptant seulement les imports. Le câblage HUD/scène a
été fait par l'assistant à la demande de l'utilisateur, puis validé visuellement par lui (CPU
Canvas 2D, CPU WebGL, GPU, changement de preset, redimensionnement, HUD). `vp check --fix` et
`vp -C packages/partickle build` passent.
