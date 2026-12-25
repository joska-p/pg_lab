# Leçon 05 terminée : `OffscreenCanvas`, `ImageBitmap` et libération explicite

L'utilisateur a terminé l'exercice 05 en choisissant de sa propre initiative une variante moderne
et pertinente : `new OffscreenCanvas(size, size)` + `transferToImageBitmap()` (synchrone, sans
DOM) dans `src/scenarios/exercise05/sprite.ts`, et `sprite.close()` dans le cleanup du
`useEffect` de `src/scenarios/exercise05/Scene.tsx`. `paletteIndex(t, size)` est en place dans
`src/core/color.ts`.

Preuve : fichiers `src/core/color.ts`, `src/scenarios/exercise05/sprite.ts` et
`src/scenarios/exercise05/Scene.tsx`.

Observations signalées à l'utilisateur lors de la revue :

- `context.drawImage(sprite, particle.x - radius, particle.y - radius)` omet les arguments
  `width`/`height` (`radius * 2`), ce qui dessine chaque sprite en 64×64 natif et le décale par
  rapport à `(particle.x, particle.y)`.
- `spritePalette` est recréée (et fermée) à chaque changement de contrôle parce qu'elle vit dans
  le `useEffect` dépendant de `[emitRate, gravity, drag, backgroundColor]`.
- Le texte placeholder du squelette est encore présent au-dessus du `<canvas>` dans `Scene.tsx`.

Implication : l'utilisateur comprend déjà le cycle de vie explicite des ressources graphiques
(`close()`), ce qui est un excellent réflexe avant WebGL (textures, buffers, shaders).
