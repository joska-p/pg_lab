# Leçon 11 livrée : traînées lumineuses et HUD de debug (pratique à venir)

Après la leçon 10 terminée, l'utilisateur a choisi la direction visuelle « traînées lumineuses »
et demandé en plus un overlay de debug pour « voir plus de choses » sans savoir encore quoi y
mettre.

## Contenu livré

- `src/scenarios/classroom/lessons/Lesson11.tsx` : rappel sur le fondu exponentiel, formule
  `fade = exp(-dt / τ)` et équivalence Canvas 2D (`alpha = 1 - fade` en `source-over`), ping-pong
  de framebuffers WebGL2 (deux textures + deux FBO, `begin`/`present`, première frame à `fade =
  0`), extension du contrat `ParticleRenderer.draw(particles, dt, trail)`, `trail` résolu dans
  `core/preset.ts` et renvoyé par `ParticleSystem.advance`, puis HUD de debug : `onStats` émis à
  4 Hz via `useEffectEvent`, `ParticleStats` (fps/frame ms, canvas CSS × DPR, moteur/renderer,
  preset, trail, particules/pool, pointeur), `EngineStats` côté moteurs (vivantes exactes CPU,
  estimation + pool GPU). Quiz sur le fondu exponentiel et sur le throttling des stats.
- `src/scenarios/classroom/components/TrailDemo.tsx` : démo Canvas 2D interactive avec curseur de
  persistance 0–1,5 s, bouton Effacer, pause et HUD live (fade, fps, frame, canvas px, DPR).
- `src/scenarios/classroom/references/TrailsAndDebug.tsx` : fiche imprimable (formule de fondu,
  pipeline FBO ping-pong, contrat de rendu, tableau des métriques utiles et de leurs pièges).
- `src/scenarios/classroom/snapshots/lesson11.ts` : miroir figé de `trailFade`, `PresetDefinition`
  avec `trail`, `ParticleOverrides`/`ResolvedParticleFields` et `resolveParticleFields`.
- Enregistrements : `documents.ts`, `types.ts`, `registry.ts` (scénario `exercise11`).

## Point de départ de l'exercice 11

- `src/scenarios/exercise11/` est un scénario compilable repris d'`exercise10` : preset
  `Nébuleuse`, vent et champ de forces branchés sur le moteur GPU, mais contrôles `Traînée`,
  `Moteur` et `Rendu` présents dans `Controls.tsx` sans être câblés dans `Scene.tsx` ni dans
  `lib/`.
- `src/scenarios/exercise11/lib/` est une copie de la bibliothèque partagée à la fin de la
  leçon 10 ; l'utilisateur y pratique le fondu Canvas 2D, le `TrailTarget` WebGL, les stats
  moteurs et le hook.
- `src/` partagé reste intact jusqu'à la promotion après la pratique.

## Sources vérifiées

- WebGL Fundamentals — Render to a Texture
  (https://webglfundamentals.org/webgl/lessons/webgl-render-to-texture.html), accessible (200) ;
  texte confirmé sur les FBO, attachements et `gl.viewport`.
- WebGL Fundamentals — Tips (https://webglfundamentals.org/webgl/lessons/webgl-tips.html),
  accessible (200) ; `preserveDrawingBuffer` coûteux et conseil de rendre dans une texture.
- Chrome DevTools — Performance panel overview
  (https://developer.chrome.com/docs/devtools/performance/overview), accessible.

## Prochaine étape

L'utilisateur lit la leçon 11, implémente `trail` + le HUD dans `exercise11/lib/`, branche
`exercise11/Scene.tsx` et vérifie dans le navigateur (Canvas 2D, WebGL CPU, GPU), puis promeut
dans `src/` partagé. La leçon 11 passera alors à « completed ».
