# Leçon 02 terminée : scénarios et noyau validés

L'utilisateur a terminé la leçon 02 : la population de particules, l'accumulateur d'émission et
le retrait des mortes sont en place dans `src/scenarios/exercise02/Scene.tsx` et
`src/core/particle.ts`. Il a réorganisé l'expérience en scénarios sélectionnables
(`src/scenarios/exerciseNN/`, registre `registry.ts`) et en noyau partagé (`src/core/`), et a
indiqué que ce setup lui convient pour apprendre et développer la future bibliothèque.

Preuve : commit « mise en place des lessons comme des scenarios de partickle », dossiers
`src/scenarios/exercise02`, `src/core/particle.ts` et `registry.ts` présents.

Observation : `stepParticles` teste `isDead(particle)` au lieu de `isDead(next)` — une particule
vit un pas de trop. Corrigé dans la consigne de la leçon 03.

Implication : le setup est documenté dans `packages/partickle/AGENTS.md` pour les prochains
agents (une leçon = un scénario d'exercice archivé, noyau pur partagé, pratique laissée à
l'utilisateur). Les leçons vivent désormais dans le scénario `classroom` avec des instantanés
figés du modèle. Prochaine zone proximale : forces explicites et traînée (leçon 03 livrée).
