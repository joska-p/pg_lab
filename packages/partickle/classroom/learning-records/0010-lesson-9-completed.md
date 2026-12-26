# Leçon 09 terminée : simulation GPU et réorganisation en `engine/`

L'utilisateur a terminé l'exercice 09 : le moteur GPU WebGL2 simule la population par transform
feedback (ping-pong de deux tampons d'état) et rend depuis le même tampon d'état, derrière le
contrat `ParticleEngine`. Il a profité de l'exercice pour réorganiser la bibliothèque :
les moteurs vivent dans `src/engine/` (`particleEngine.ts`, `cpuParticleEngine.ts`,
`gpuParticleEngine.ts` + shaders), le moteur possède son preset et expose
`advance(dt, viewport, overrides)` ; les réglages continus passent par `ParticleOverrides` et
`resolveParticleFields` au lieu de recréer un preset, ce qui évite les resets involontaires.
Chaque exercice possède sa copie locale `lib/` (les exercices n'importent plus `src/` partagé) et
`exercise09/lib/` est synchronisé avec `src/`. Preuve : commit `544d1ac8` (« Give each exercise a
local library copy »), `src/engine/*`, `src/scenarios/exercise09/lib/*`, `exercise09/Scene.tsx`.

Observations (à connaître pour la suite) :

- `useParticleCanvas` lit `overrides` via `useEffectEvent`, donc bouger le vent ne relance pas
  l'effet et ne réinitialise pas la simulation ; le canvas est remonté par `key={engine}`.
- Le contrat `ParticleEngine` (`resize`, `setPreset`, `advance`, `draw`, `dispose`) est le bon
  point d'extension pour les prochaines capacités (forces additionnelles, données d'entrée,
  buffers de post-traitement) sans toucher le hook ni les scènes.
- Les uniformes de mise à jour GPU sont scopés au preset (`gravity`, `drag`, `wind`, cône,
  durée de vie, `originSpreadX`) ; la capacité du pool est dérivée de
  `emitRate × lifetime.max × 1.15`.

Implication : la boucle émission → intégration → rendu est entièrement sur GPU et la scène ne
distingue plus CPU et GPU. La prochaine étape peut quitter l'infrastructure et porter sur le
rendu ou les forces (champs de vecteurs interactifs, rendu hors écran/traînées/bloom, textures)
sans refondre le contrat des moteurs.
