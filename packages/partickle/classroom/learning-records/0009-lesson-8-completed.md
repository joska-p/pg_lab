# Leçon 08 terminée : renderer WebGL2 instancié et shaders extraits

L'utilisateur a terminé l'exercice 08 : `src/render/renderer.ts` expose `RendererKind` et
`ParticleRenderer`, `src/render/webglRenderer.ts` implémente un renderer WebGL2 avec un quad
instancié, `gl.transformFeedbackVaryings` n'est pas encore utilisé mais les attributs par instance
(`vertexAttribDivisor(..., 1)`) et un seul `drawArraysInstanced` sont en place, les shaders sont
extraits dans `src/render/vertex.glsl` et `src/render/fragment.glsl`, et
`useParticleCanvas` accepte `renderer?: RendererKind` avec `rendererKind` comme dépendance d'effet.
`exercise08/Scene.tsx` bascule le canvas via `key={renderer}` et utilise le preset `Brasier`.
`src/core/color.ts` fournit `hexToRgb`. Preuve : modifications dans l'arbre de travail (fichiers
`src/render/*`, `src/core/*`, `src/react/useParticleCanvas.ts`, `src/scenarios/exercise08/*`),
`vp check` passe.

Observations faites à la relecture (à connaître pour la suite) :

- `exercise08/Scene.tsx` recrée le preset à chaque rendu avec
  `preset: { ...getEffectEntry(effectPresetId), emitRate }` (slider `emitRate` ajouté). Comme le
  hook compare `preset !== activePreset` par identité, chaque mouvement du vent ou de `emitRate`
  appelle `renderer.setPreset` et `system.reset()` : la palette Canvas 2D est reconstruite et les
  particules disparaissent. Garder une référence stable (le preset doit rester constant ; un
  réglage continu ne doit pas être fusionné dans l'objet preset à la volée).
- `src/core/preset.ts` définit `BlendMode = Extract<GlobalCompositeOperation, ...>` sans
  l'exporter : le type reste dérivé d'un type DOM au lieu de l'union fermée exportée
  `BlendMode = 'lighter' | 'source-over'`. Fonctionnel, mais à nettoyer quand le noyau sera
  présenté comme bibliothèque.
- `src/render/renderer.ts` mélange le contrat et la fabrique `createRenderer(kind)` qui importe les
  deux renderers ; `exercise08/store.ts` redéclare `RendererKind` localement au lieu de l'importer.
  Détails d'organisation, sans impact visuel.
- Le shader fragmentaire et le mélange additif/source-over sont corrects ; le quad instancié et
  le redimensionnement DPR fonctionnent.

Implication : le rendu WebGL2 ne coûte plus qu'un draw call, mais la simulation reste sur le CPU
(allocations d'objets, boucle JS, upload de 8 floats par particule à chaque frame). Prochaine zone
proximale : déplacer la simulation sur le GPU avec transform feedback et ping-pong de deux tampons
d'état, derrière un contrat `ParticleEngine` qui laisse le hook et le canvas inchangés côté scène.
Un preset haute densité (`Brasier`, plusieurs dizaines de milliers de particules) rendra l'écart
CPU/GPU mesurable.
