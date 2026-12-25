# Leçon 04 terminée : courbes de couleur, mélange additif et correctifs de `particle.ts`

L'utilisateur a terminé l'exercice 04 : `src/core/color.ts` implémente `Rgb`, `clamp01`, `lerp`,
`lerpRgb`, `sampleGradient`, `rgbToCss` (ainsi que `cssToRgb`), et `src/scenarios/exercise04/Scene.tsx`
rend une flamme sur fond sombre (configurable via `ColorField`) avec
`globalCompositeOperation = 'lighter'` puis restauration de `'source-over'`. Les deux
observations précédentes dans `src/core/particle.ts` (`vx *= damping` et `isDead(next)`) sont
désormais corrigées.

Preuve : fichiers `src/core/color.ts`, `src/scenarios/exercise04/{Scene,Controls,store,Scenario}.tsx`
et `src/core/particle.ts` présents et propres.

Implication : le cœur simule maintenant cinématique, émission, forces/traînée et courbes de couleur
pures. Le défaut visuel et de performance restant vient des disques nets dessinés avec `arc()` +
`fill()` à chaque frame. Prochaine zone proximale : sprites radiaux pré-calculés hors écran
(palette teintée en cache + `drawImage`) et enveloppe d'opacité douce — à la fois un saut visuel
majeur vers un feu crédible et le pont direct vers les textures de sprites en WebGL.
