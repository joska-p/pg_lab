# Leçon 10 livrée : champs de forces interactifs (pratique à venir)

Après la leçon 09 terminée, l'utilisateur a choisi la direction « Champs de forces interactifs »
pour la prochaine étape. La leçon 10 est livrée ; l'exercice 10 sert de point de départ et n'est
pas encore résolu.

## Contenu livré

- `src/scenarios/classroom/lessons/Lesson10.tsx` : rappel sur l'état GPU en tampon, distinction
  force uniforme / champ de vecteurs, trois briques additives (tourbillon autour du centre, flux
  sinusoïdal sans divergence, aimant radial sous le pointeur), intégration semi-implicite avec
  `FieldStep`, parité CPU/GPU (uniformes `u_time`, `u_pointer`, `u_pointerActive`, `u_field*`),
  suivi du pointeur dans `useParticleCanvas` via `pointermove`/`pointerleave`, démo interactive,
  quiz et pratique guidée avec solution repliable.
- `src/scenarios/classroom/references/ForceFields.tsx` : fiche imprimable des formules, du
  vocabulaire et de la plomberie CPU/GLSL.
- `src/scenarios/classroom/snapshots/lesson10.ts` : miroir figé de `core/forceField.ts`,
  `FieldStep`, `stepParticle(..., fieldStep?)` et `resolveParticleFields` avec `field`/`pointer`.
- `src/scenarios/classroom/components/ForceFieldDemo.tsx` : grille de flèches échantillonnées
  avec particules qui suivent le même champ ; boutons tourbillon/flux/curseur et pause.
- Enregistrements : `documents.ts`, `types.ts`, `registry.ts` (scénario `exercise10`).

## Point de départ de l'exercice 10

- `src/scenarios/exercise10/` est un scénario compilable : preset `Nébuleuse`, vent branché via
  `overrides.forces`, et curseurs `Tourbillon` / `Flux` / `Curseur` présents dans `Controls.tsx`
  mais pas encore passés à `overrides.field`.
- `src/scenarios/exercise10/lib/` est une copie locale de la bibliothèque partagée à l'état
  courant (fin leçon 09) ; l'utilisateur y fait sa pratique sans modifier `src/core/`, `src/engine/`,
  `src/runtime/` ni `src/react/` partagés avant d'avoir terminé.
- La démo `ForceFieldDemo` et le snapshot `lesson10` n'importent jamais `src/core/`.

## Sources vérifiées

- The Nature of Code — Chapitre 5 « Autonomous Agents », section Flow Fields
  (https://natureofcode.com/autonomous-agents/#flow-fields), page accessible et pertinente pour
  l'échantillonnage d'un champ de vecteurs.
- Bridson, Hourihan & Nordenstam, « Curl-Noise for Procedural Fluid Flow » (SIGGRAPH 2007)
  (https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf), PDF accessible (200).

## Prochaine étape

L'utilisateur ouvre la leçon 10 puis `Exercice 10`, implémente le champ dans sa copie locale
`exercise10/lib/`, branche les trois curseurs, vérifie le rendu dans le navigateur, puis promeut
le résultat dans la bibliothèque partagée. La leçon 10 passera alors à « completed ».
