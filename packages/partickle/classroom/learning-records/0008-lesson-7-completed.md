# Leçon 07 terminée : façade React extraite et anciens exercices figés sur leurs snapshots

L'utilisateur a terminé l'exercice 07 : `src/core/preset.ts` expose `EffectPresetDefinition<TId>`,
`src/runtime/particleSystem.ts` possède la population et `emitAccumulator`, `src/render/canvas2DRenderer.ts`
implémente `ParticleRenderer`, et `src/react/useParticleCanvas.ts` lie le cycle de vie au canvas
avec `useEffectEvent` pour `preset`/`wind`. Il a aussi redirigé les anciens scénarios
`exercise01` à `exercise06` vers les snapshots `lessonNN` au lieu de `src/core/`. Preuve : commit
`a3297484` (« finish exercice 7 and hook old exercices to their snapshot »), fichiers
`src/core/preset.ts`, `src/runtime/`, `src/render/`, `src/react/`, `src/scenarios/exercise07/`.

Écarts par rapport à la solution de la leçon, à connaître pour la suite :

- `core/preset.ts` type `blendMode` en `GlobalCompositeOperation`, un type DOM qui fuite dans le
  noyau ; la leçon 08 le referme sur `BlendMode = 'lighter' | 'source-over'` pour que le renderer
  WebGL2 puisse le traduire sans ambiguïté.
- Le type de preset est nommé `EffectPresetDefinition<TId>` (générique, motif `satisfies` proche de
  `registry.ts`) et le type local dérivé reste `EffectPreset` dans `effects.ts`. Bonne évolution à
  conserver dans les documents suivants.
- `exercise07/sprite.ts` est resté en place mais n'est plus importé par `Scene.tsx` ; nettoyage
  facultatif.
- Point de vigilance : `preset` est comparé par identité dans le hook, donc les presets doivent
  rester des constantes stables (pas d'objet recréé à chaque rendu).

Implication : la couture `ParticleRenderer` étant en place, la leçon 08 peut ajouter un renderer
WebGL2 derrière le même contrat, avec un sélecteur de renderer et un preset de charge `Brasier`.
