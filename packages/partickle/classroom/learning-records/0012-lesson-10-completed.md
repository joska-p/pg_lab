# Leçon 10 terminée : champ de forces interactif et parité CPU/GPU

L'utilisateur a terminé l'exercice 10 : `core/forceField.ts` (tourbillon, flux sans divergence,
aimant radial), intégration via `FieldStep` dans le noyau et le runtime CPU, réplique GLSL dans
`gpuUpdate.vert.glsl` avec les uniformes de temps/pointeur/champ, suivi du pointeur dans
`useParticleCanvas`, et les trois curseurs branchés dans `exercise10/Scene.tsx`. Les changements
sont promus de `exercise10/lib/` vers la bibliothèque partagée `src/`.

Preuve : commits `678e0150` (« finish exercice 10 ») et `86c26830` (« use consistant naming »),
`vp check --fix` vert.

Réorganisation personnelle de l'utilisateur : extraction de `exercise10/presets.ts`
(`DEFAULT_PRESET`, `PresetId`, `getPreset`, `presetOptions`) et renommage cohérent du store en
`usePresetId` / `setPresetId`. À conserver comme convention pour les prochaines scènes.

Implication : la couche simulation et interaction est complète pour les besoins actuels. Le
prochain pas choisi par l'utilisateur quitte les forces et l'infrastructure pour un axe
visuel/rendu (« faire autre chose avec les particules ») : effet appliqué au rendu une fois les
particules simulées.
