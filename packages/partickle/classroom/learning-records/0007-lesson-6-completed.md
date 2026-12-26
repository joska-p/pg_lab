# Leçon 06 terminée : émetteur polaire, vent rétrocompatible et préréglages

L'utilisateur a terminé l'exercice 06 : `src/core/emitter.ts` expose `Range`, `EmitterConfig`,
`randomInRange` et `spawnFromEmitter` avec `rand` injecté ; `ParticleForces` accepte
`wind?: number` sans casser les scénarios précédents ; trois préréglages déclaratifs (`fire`,
`smoke`, `sparks`) pilotent émission, forces, rayon unifié `lerp(startRadius, endRadius, t)` et
`blendMode` dans `src/scenarios/exercise06/`. Preuve : commit `920877bf` (« finish exercice 6 »),
fichiers `src/core/emitter.ts`, `src/core/particle.ts`, `src/scenarios/exercise06/`.

Observations faites à la relecture :

- `exercise06/store.ts` nomme encore son action `setWindt` (coquille) ; corrigé en `setWind` dans
  le squelette de l'exercice 07.
- Dans `exercise06`, le curseur de vent surcharge toujours `forces.wind` (y compris le vent 28 de
  `smoke`) et conserve la valeur précédente au changement d'effet ; l'exercice 07 réinitialise le
  vent sur la valeur du préréglage choisi.
- Changer d'effet relance toute la boucle et recrée la palette dans `exercise06/Scene.tsx` ; c'est
  précisément ce que l'extraction de la façade (leçon 07) va découpler.

L'utilisateur a aussi décidé de tester la forme **hook** (`useParticleCanvas`) pour la façade
partickle, par contraste avec la façade clé en main qu'il possède déjà pour `glaze` (WebGL2).
Implication : la leçon 07 extrait `core/preset`, `runtime/particleSystem`, `render/canvas2DRenderer`
et `react/useParticleCanvas` ; la suite pourra brancher un renderer WebGL derrière le même contrat
sans changer le hook.
