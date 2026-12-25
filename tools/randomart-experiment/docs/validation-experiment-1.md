# Expérience de validation RandomArt n°1 (Séparabilité + base MAP-Elites)

- **Ticket** : `#94` (spécification : `#88`, `#89`, `#90`, `#92`, `#93`)
- **Runner** : `pnpm --filter @repo/randomart-experiment run experiment`
- **Durée** : 73.7s
- **Structure fixe** : `minDepth=2`, `maxDepth=5`, `maxNodes=25`, `shareDepth=2`, `space=oklch`
- **Seeds globales** : init=`experiment-94-init-v1`, mutation=`experiment-94-map-elites-v1`, M=16

## Phase 1 — Test de séparabilité (100 grammaires aléatoires + 5 presets)

| Métrique                   |          Valeur | Seuil                | Statut |
| -------------------------- | --------------: | -------------------- | ------ |
| Moyenne Score top 10 %     |          0.3658 | —                    | —      |
| Médiane globale Score      |          0.2406 | —                    | —      |
| Top 10 % − Médiane         |          0.1251 | ≥ +0.15 (ou ≥ 2.0x)  | ÉCHEC  |
| Rapport Top 10 % / Médiane |           1.52x | ≥ 2.00x (ou ≥ +0.15) | ÉCHEC  |
| IQR (P75 − P25)            |          0.1102 | > 0.05               | RÉUSSI |
| Score min / max            | 0.0769 / 0.3944 | —                    | —      |

**Phase 1 global** : **ÉCHEC**

### Presets intégrés (M = 16)

| Preset     | Espace | Score(θ) |   Q(θ) | Non dégénérées | D_seed | S_color |  g_bar |
| ---------- | ------ | -------: | -----: | -------------: | -----: | ------: | -----: |
| default    | oklch  |   0.2510 | 0.2510 |          68.8% | 0.3740 |  0.4403 | 0.0085 |
| monochrome | srgb   |   0.0770 | 0.0770 |          31.3% | 0.3136 |  0.1451 | 0.0081 |
| prism      | oklch  |   0.4187 | 0.4187 |          87.5% | 0.4509 |  0.5670 | 0.0444 |
| warped     | hsl    |   0.2968 | 0.2968 |          93.8% | 0.4471 |  0.4526 | 0.0230 |
| graphic    | srgb   |   0.1848 | 0.1848 |          56.3% | 0.2840 |  0.2558 | 0.0086 |

## Phase 2 — Base non neuronale (MAP-Elites 5×5, 100 init + 300 mutations)

| Métrique                                                     |        Valeur | Seuil           | Statut |
| ------------------------------------------------------------ | ------------: | --------------- | ------ |
| Cellules couvertes                                           | 20 / 25 (80%) | ≥ 10 / 25 (40%) | RÉUSSI |
| Score du preset default                                      |        0.2510 | —               | —      |
| Meilleur score aléatoire initial                             |        0.3944 | —               | —      |
| Élites qualifiées battant les deux (ND ≥ 80%, D_seed ≥ 0.12) |             6 | ≥ 5             | RÉUSSI |

**Phase 2 global** : **RÉUSSI**

### Élites finales de l'archive MAP-Elites

| Cellule (couleur, grad) | Score(θ) |   Q(θ) | Non dégénérées | D_seed | S_color |  g_bar |
| ----------------------- | -------: | -----: | -------------: | -----: | ------: | -----: |
| (2, 2)                  |   0.4867 | 0.4867 |          93.8% | 0.5025 |  0.4289 | 0.0167 |
| (3, 3)                  |   0.4708 | 0.4708 |          87.5% | 0.4900 |  0.4382 | 0.0212 |
| (3, 4)                  |   0.4271 | 0.4271 |          81.3% | 0.4625 |  0.4313 | 0.0262 |
| (4, 3)                  |   0.4259 | 0.4259 |          75.0% | 0.4860 |  0.5111 | 0.0237 |
| (4, 2)                  |   0.4185 | 0.4185 |          81.3% | 0.4342 |  0.5090 | 0.0148 |
| (3, 2)                  |   0.4108 | 0.4108 |          87.5% | 0.4763 |  0.4392 | 0.0175 |
| (2, 1)                  |   0.4105 | 0.4105 |          81.3% | 0.4757 |  0.3798 | 0.0114 |
| (2, 3)                  |   0.3842 | 0.3842 |          81.3% | 0.4607 |  0.4298 | 0.0187 |
| (3, 1)                  |   0.3687 | 0.3687 |          87.5% | 0.3155 |  0.4388 | 0.0109 |
| (1, 1)                  |   0.3159 | 0.3159 |          75.0% | 0.4980 |  0.3455 | 0.0112 |
| (1, 3)                  |   0.2930 | 0.2930 |          68.8% | 0.4811 |  0.3542 | 0.0203 |
| (1, 2)                  |   0.2836 | 0.2836 |          68.8% | 0.5120 |  0.3674 | 0.0123 |
| (2, 4)                  |   0.2672 | 0.2672 |          56.3% | 0.4709 |  0.3972 | 0.0246 |
| (0, 1)                  |   0.2340 | 0.2340 |          56.3% | 0.4318 |  0.3096 | 0.0070 |
| (4, 4)                  |   0.2195 | 0.2195 |          37.5% | 0.5254 |  0.5143 | 0.0273 |
| (4, 1)                  |   0.2141 | 0.2141 |          62.5% | 0.3865 |  0.5135 | 0.0112 |
| (0, 0)                  |   0.1395 | 0.1395 |          37.5% | 0.2643 |  0.3040 | 0.0057 |
| (1, 0)                  |   0.1314 | 0.1314 |          37.5% | 0.2731 |  0.3427 | 0.0059 |
| (2, 0)                  |   0.1228 | 0.1228 |          31.3% | 0.2479 |  0.3783 | 0.0054 |
| (0, 2)                  |   0.0943 | 0.0943 |          25.0% | 0.5374 |  0.2862 | 0.0145 |

### Poids finaux de l'archive MAP-Elites

| Cellule (couleur, grad) | Poids                                                                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (2, 2)                  | `{"abs":11,"add":1,"const":2,"cos":16,"div":3,"gt":7,"min":3,"mix":15,"mul":15,"select":3,"sin":9,"smax":16,"smin":10,"sqr":3,"sub":16,"warp":6,"x":11,"y":16}`                   |
| (3, 3)                  | `{"abs":7,"const":7,"cos":16,"div":1,"gt":7,"max":2,"min":4,"mix":14,"mul":16,"select":1,"sin":11,"smax":16,"smin":10,"sqr":3,"sub":13,"warp":2,"x":13,"y":16}`                   |
| (3, 4)                  | `{"abs":11,"add":1,"const":2,"cos":16,"div":1,"gt":7,"min":4,"mix":16,"mul":16,"select":1,"sin":9,"smax":16,"smin":10,"sqr":3,"sub":16,"warp":2,"x":11,"y":16}`                   |
| (4, 3)                  | `{"abs":7,"const":6,"cos":16,"div":3,"gt":7,"max":2,"min":4,"mix":15,"mul":16,"select":1,"sin":7,"smax":16,"smin":10,"sqr":3,"sub":13,"warp":2,"x":13,"y":16}`                    |
| (4, 2)                  | `{"abs":16,"add":10,"const":4,"cos":5,"div":2,"gt":1,"max":10,"min":4,"mix":2,"mul":9,"neg":12,"select":5,"sin":16,"smax":11,"smin":12,"sqr":2,"sub":12,"warp":1,"x":6,"y":5}`    |
| (3, 2)                  | `{"abs":7,"const":6,"cos":16,"div":3,"gt":7,"min":4,"mix":16,"mul":16,"select":1,"sin":11,"smax":16,"smin":10,"sqr":3,"sub":13,"warp":2,"x":13,"y":16}`                           |
| (2, 1)                  | `{"add":14,"const":15,"cos":11,"div":4,"gt":13,"max":11,"min":10,"mix":8,"mul":4,"neg":12,"select":2,"sin":9,"smax":15,"smin":4,"sqr":16,"sub":3,"warp":10,"x":16,"y":15}`        |
| (2, 3)                  | `{"abs":11,"add":1,"const":2,"cos":16,"div":3,"gt":7,"min":3,"mix":15,"mul":16,"select":1,"sin":7,"smax":16,"smin":10,"sqr":3,"sub":16,"warp":2,"x":11,"y":16}`                   |
| (3, 1)                  | `{"abs":7,"add":5,"cos":2,"div":13,"gt":12,"max":1,"min":11,"mix":6,"mul":7,"neg":1,"select":10,"sin":1,"smax":8,"smin":14,"sqr":10,"sub":4,"warp":16,"x":14,"y":7}`              |
| (1, 1)                  | `{"add":16,"const":4,"cos":16,"div":2,"gt":3,"max":14,"min":1,"mix":15,"mul":7,"neg":3,"select":2,"sin":6,"smax":1,"smin":9,"sqr":8,"sub":8,"warp":13,"x":2,"y":14}`              |
| (1, 3)                  | `{"abs":2,"add":12,"const":12,"cos":7,"div":9,"gt":14,"max":4,"min":3,"mix":14,"mul":13,"neg":1,"select":10,"sin":14,"smax":8,"smin":3,"sqr":12,"sub":1,"warp":4,"x":11,"y":9}`   |
| (1, 2)                  | `{"add":16,"const":4,"cos":16,"div":2,"gt":3,"max":14,"min":1,"mix":15,"mul":7,"neg":3,"select":2,"sin":6,"smax":1,"smin":9,"sqr":8,"sub":9,"warp":13,"x":2,"y":14}`              |
| (2, 4)                  | `{"abs":2,"add":12,"const":12,"cos":7,"div":9,"gt":14,"max":8,"min":3,"mix":14,"mul":13,"neg":1,"select":8,"sin":14,"smax":8,"sqr":12,"sub":1,"warp":2,"x":7,"y":9}`              |
| (0, 1)                  | `{"abs":6,"add":12,"const":16,"cos":1,"div":15,"gt":11,"max":9,"min":9,"mix":3,"mul":2,"neg":16,"select":1,"smax":4,"smin":14,"sqr":7,"sub":5,"warp":12,"x":7,"y":11}`            |
| (4, 4)                  | `{"abs":2,"add":12,"const":12,"cos":7,"div":9,"gt":14,"max":4,"min":3,"mix":14,"mul":13,"neg":1,"select":8,"sin":14,"smax":8,"smin":3,"sqr":12,"sub":1,"warp":4,"x":7,"y":9}`     |
| (4, 1)                  | `{"abs":16,"add":8,"const":1,"cos":3,"div":14,"gt":12,"max":13,"min":9,"mix":10,"mul":5,"neg":8,"select":3,"sin":8,"smax":6,"smin":6,"sqr":3,"sub":15,"warp":15,"x":3,"y":11}`    |
| (0, 0)                  | `{"abs":7,"add":11,"const":14,"div":15,"gt":12,"max":12,"min":15,"mix":3,"mul":14,"neg":11,"select":1,"sin":5,"smax":16,"smin":6,"sqr":7,"sub":11,"warp":16,"x":4,"y":14}`        |
| (1, 0)                  | `{"abs":7,"add":11,"const":14,"cos":1,"div":15,"gt":12,"max":12,"min":15,"mix":3,"mul":14,"neg":7,"select":1,"sin":8,"smax":16,"smin":5,"sqr":8,"sub":11,"warp":16,"x":4,"y":14}` |
| (2, 0)                  | `{"abs":7,"add":11,"const":14,"cos":1,"div":15,"gt":12,"max":12,"min":15,"mix":3,"mul":14,"neg":7,"select":1,"sin":5,"smax":16,"smin":6,"sqr":6,"sub":11,"warp":16,"x":4,"y":14}` |
| (0, 2)                  | `{"abs":11,"add":10,"const":8,"cos":3,"div":13,"gt":12,"min":2,"mix":5,"neg":5,"select":1,"sin":2,"smax":16,"smin":7,"sqr":1,"sub":1,"x":4,"y":3}`                                |

## Note de décision (critères Go / No-Go #92)

- **Prérequis de signal (séparabilité #90)** : NON REMPLI (moyenne top 10 % 0.3658 contre médiane 0.2406, IQR 0.1102).
- **Suffisance de la base QD non neuronale (#89 Phase 2)** : SUFFISANTE (20/25 cellules couvertes, 6 élites qualifiées battant à la fois `default` et la meilleure grammaire aléatoire initiale).
- **Déclencheurs d'utilité (#92)** : Non évalués — le prérequis de signal n'est pas rempli.
- **Recommandation** : No-Go pour l'entraînement d'un réseau de neurones : le prérequis de signal #92 n'est pas rempli — recaler les paramètres de scoring #90 avant d'optimiser ou d'entraîner un générateur neuronal.
