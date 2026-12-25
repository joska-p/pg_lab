# Protocole de l'expérience de validation RandomArt n°1

Spécification actée dans [#89](https://github.com/joska-p/pg_lab/issues/89) sous la carte wayfinder
[#88](https://github.com/joska-p/pg_lab/issues/88), puis implémentée et lancée dans
[#94](https://github.com/joska-p/pg_lab/issues/94). Les résultats sont dans
[`validation-experiment-1.md`](./validation-experiment-1.md). Le modèle de scoring est défini dans
l'[ADR 0007](docs/adr/0007-randomart-scoring-and-seed-diversity.md).

## 1. Structure fixe et espace de recherche

- **Paramètres structurels** (identiques au preset `default`) : `minDepth: 2`, `maxDepth: 5`,
  `maxNodes: 25`, `shareDepth: 2`, `space: 'oklch'`.
- **Poids d'opérateurs** : les **20 opérateurs** activés, avec des poids globaux entiers dans
  `[0, 16]` (`MAX_WEIGHT = 16`), filtrés pour la faisabilité via `createGrammar` (il faut au moins
  un terminal, un non-terminal, et `minimumNodes <= maxNodes` pour éviter
  `InfeasibleGrammarError`).

## 2. Phase 1 — Test de séparabilité

- **Budget d'échantillons** : **100 grammaires faisables aléatoires** (poids tirés uniformément dans
  `[0, 16]`) plus les **5 presets intégrés** (`default`, `monochrome`, `prism`, `warped`, `graphic`),
  évalués sur **M = 16 seeds par grammaire** en **64×64 sRGB** (~1 680 images au total).
- **Seuils de réussite/échec** :
    - **Quantitatif** : la moyenne du top 10 % de `Score(θ)` dépasse la médiane globale d'au moins
      **+0.15** (ou un rapport **≥ 2.0×**), avec un écart interquartile **IQR > 0.05**.
    - **Vérification visuelle** : l'inspection humaine des planches contact 64×64 × 16 seeds pour les
      grammaires **top-5, médiane-5 et bas-5** confirme que les top-5 sont majoritairement visuellement
      intéressantes / non dégénérées et que les bas-5 sont majoritairement dégénérées ou visuellement
      pauvres. Sinon, recaler les paramètres des courbes en cloche #90 avant d'optimiser.

## 3. Phase 2 — Base non neuronale (MAP-Elites 5×5)

- **Algorithme** : archive **MAP-Elites 5×5** en 2D indexée par deux descripteurs de comportement du
  #90 : la richesse colorimétrique (`S_color`) × le gradient spatial moyen (`g_bar`).
- **Budget** : initialisée avec les 100 grammaires aléatoires initiales, puis **300 évaluations de
  mutations entières locales**, à **M = 16 seeds** chacune (~4 800 images).
- **Seuils de réussite/échec** :
    - L'archive finale couvre au moins **10 / 25 cellules (40 %)**.
    - Au moins **5 cellules d'élites distinctes** battent à la fois le preset `default` et la
      meilleure grammaire aléatoire initiale, tout en gardant un taux de non-dégénérés **≥ 80 %** et
      une diversité de seeds intra-grammaire **`D_seed` ≥ 0.12**.

## 4. Sorties attendues

Un runner headless reproductible (seed globale fixe) produisant :

1. **Rapport structuré** (JSON + résumé Markdown) : distribution de séparabilité, scores des 5
   presets, archive MAP-Elites finale (poids, scores, descripteurs), plus la note de décision
   go/no-go #92.
2. **Planches contact PNG** (grilles 64×64 × 16 seeds par grammaire) pour la Phase 1 (top-5 /
   médiane-5 / bas-5) et la Phase 2 (élites de l'archive MAP-Elites) pour l'inspection visuelle
   directe.

## Notes d'implémentation (#94)

- Runner : `tools/randomart-experiment` (`@repo/randomart-experiment`), lancé par
  `pnpm --filter @repo/randomart-experiment run experiment`.
- Seeds déterministes : init `experiment-94-init-v1`, mutation `experiment-94-map-elites-v1`, seeds
  d'évaluation `seed-00`…`seed-15`. Les images sont rendues en 64×64 sRGB par `evaluate()` CPU dans
  un pool `node:worker_threads`.
- Les bornes de l'archive ont été calibrées sur l'échantillon empirique 64×64 du #94 : `S_color`
  dans `[0.25, 0.55]` et `g_bar` dans `[0, 0.03]`.
- Mutation : 1 à 3 poids d'opérateurs choisis au hasard, modifiés d'un delta dans
  `{-4, -2, -1, 1, 2, 4}`, bornés à `[0, 16]`, avec jusqu'à 100 tentatives jusqu'à ce que
  `createGrammar` accepte la grammaire ; le parent est une élite aléatoire de l'archive (ou une
  nouvelle `drawGrammar` si l'archive est vide).
- Les sorties vont par défaut dans `.reports/randomart-experiment/` (ignoré par git) ; le rapport
  Markdown est commité dans [`validation-experiment-1.md`](./docs/validation-experiment-1.md).
