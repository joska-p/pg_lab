# Leçon 01 terminée : pipeline d'une particule et intégration avec `dt`

L'utilisateur a terminé la leçon 01 : `src/core/particle.ts` implémente `stepParticle` (Euler
semi-implicite, `dt` en secondes, fonction pure) et `src/scenarios/exercise01/Scene.tsx` possède
le canvas, le DPR, `requestAnimationFrame`, le `dt` borné et le nettoyage. Preuve : il a indiqué
avoir terminé la leçon, avec le code de la leçon en place dans `packages/partickle/src`.
Implication : on peut passer à l'échelle de la population (émetteur, accumulateur d'émission,
`stepParticles`, retrait) sans ré-expliquer l'état d'une particule ni le découpage
noyau/coquille.
