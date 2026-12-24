# Le scoring des grammaires RandomArt sépare non-dégénérescence, intérêt et diversité de seeds

Avant d'entraîner un générateur, le projet a besoin d'un moyen automatique de dire si une grammaire
produit de bonnes images sur beaucoup de seeds. L'esthétique est mal définie, donc la première
expérience utilise un proxy automatique borné plutôt qu'un classifieur étiqueté à la main. Deux
modes d'échec doivent être évités : optimiser une métrique visuelle non bornée (loi de Goodhart,
qui produit du bruit blanc ou des damiers) et récompenser des grammaires qui ignorent la seed
(effondrement de la diversité intra-grammaire). Les définitions de non-dégénérescence, d'intérêt et
de diversité ci-dessous ont été actées dans
[#90](https://github.com/joska-p/pg_lab/issues/90) et inscrites dans
[`docs/GLOSSARY.md`](../GLOSSARY.md#randomart).

## Décision

On note des images **64×64 sRGB** produites via `toSrgb()`.

### Filtre dur « non dégénéré »

Une image est **non dégénérée** si et seulement si elle passe les trois vérifications ; échouer à
l'une d'elles attribue un score de `0` à l'image :

1. **Pixels finis** : 100 % des valeurs de canaux sont finies (`Number.isFinite`, pas de `NaN`/`Inf`).
2. **Contraste minimal** : écart-type de la luminance `σ_L ≥ 0.05` et étendue inter-quantiles de la
   luminance `P95 − P5 ≥ 0.20`.
3. **Écrêtage borné** : moins de 85 % des pixels ont leurs trois canaux bloqués aux bornes
   (`≤ 0.01` ou `≥ 0.99`).

### Score automatique d'intérêt (`S_int ∈ [0, 1]`)

Calculé uniquement sur les images non dégénérées comme la moyenne géométrique de trois sous-scores
bornés :

```
S_int = (S_comp · S_color · S_grad)^(1/3)
```

1. **Complexité compressible (`S_comp`)** : taux de compression deflate
   `r = deflateBytes / (64 × 64 × 3)` sur le tampon RGB `uint8`, passé dans une courbe en cloche
   `exp(-(r − 0.35)^2 / (2 · 0.18^2))`.
2. **Richesse colorimétrique (`S_color`)** : entropie de Shannon normalisée d'un histogramme RGB
   quantifié en 4×4×4 (64 bacs), `H / log2(64) ∈ [0, 1]`.
3. **Équilibre du gradient spatial (`S_grad`)** : magnitude moyenne des différences finies de
   luminance locale `g_bar` (horizontale + verticale), passée dans une courbe en cloche
   `exp(-(g_bar − 0.10)^2 / (2 · 0.08^2))`.

### Agrégation par grammaire et diversité de seeds

Pour une grammaire `θ` évaluée sur `M` seeds :

- `Q(θ) = (1 / M) Σ S_int`, où les images dégénérées contribuent `0`.
- **Diversité de seeds intra-grammaire** `D_seed` : sous-échantillonner chaque image non dégénérée en
  une vignette **8×8 RGB** (192 valeurs dans `[0, 1]`) ; `D_seed` est la distance RMS moyenne par
  paires sur toutes les paires non dégénérées, et `0` quand moins de deux images sont non
  dégénérées.
- **Score final de la grammaire** :

```
Score(θ) = Q(θ) · min(1, D_seed(θ) / 0.15)
```

Implémentation : `tools/randomart-experiment/src/scoring.ts`.

## Options considérées

- **Objectif non borné de complexité/entropie/gradient sans courbes en cloche** : rejeté — une
  cible non bornée invite au reward hacking vers le bruit, les damiers ou un contraste extrême, et
  l'optimisation d'un proxy unique imprime un biais stylistique étroit (#91).
- **Moyenne d'intérêt sans le multiplicateur `D_seed`** : rejeté — une grammaire insensible à la
  seed pourrait être bien notée tout en produisant presque la même image pour chaque seed.
- **Classifieur étiqueté à la main avant le scoring automatique** : reporté — le plan de la carte
  est d'abord de prouver que la métrique automatique sépare les grammaires, puis seulement
  d'envisager des étiquettes humaines (#88).

## Conséquences

- `Score(θ)` est borné dans `[0, 1]` et vaut `0` pour les grammaires dégénérées ou insensibles à la
  seed ; la moyenne géométrique pénalise autant les images plates que le bruit blanc.
- Les constantes (centres/largeurs des courbes en cloche, cible `D_seed` `0.15`, seuils du filtre
  dur) sont des paramètres de calibration liés au montage 64×64 sRGB, pas des constantes
  universelles.
- Dans l'expérience de validation n°1, la Phase 1 de séparabilité a échoué à son seuil : recalibrer
  ces paramètres est donc la prochaine étape active avant d'utiliser le score comme objectif
  d'optimisation.
