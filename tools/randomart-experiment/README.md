# Génération de presets RandomArt

Le but de ce projet est d'**apprendre à générer des presets RandomArt** : des grammaires dont les
poids d'opérateurs font produire au générateur des images **non dégénérées** et **intéressantes**
sur beaucoup de seeds, tout en préservant la **diversité de seeds intra-grammaire** et la
**diversité inter-grammaires**. Le problème de départ est décrit dans la
[note initiale](./docs/grammar-ideas.md).

L'idée à long terme est un générateur qui propose automatiquement des presets. Le projet en est
encore à sa première étape de validation : avant d'optimiser ou d'entraîner quoi que ce soit, le
score automatique doit prouver qu'il sait distinguer les bonnes grammaires des mauvaises, et une base
non neuronale doit montrer ce que l'optimisation directe permet d'obtenir. **Il n'existe pas encore
d'outil utilisateur pour générer des presets** ; la seule pièce exécutable est l'expérience de
validation headless, et les presets intégrés sont toujours écrits à la main dans
`GRAMMAR_PRESETS`.

## État actuel (après #94)

L'expérience de validation n°1 est implémentée et a tourné de façon déterministe
([rapport](./docs/validation-experiment-1.md), [protocole](./docs/validation-experiment-1-spec.md)) :

| Étape                                                                  | Résultat   | Signification                                                                                                                                                                   |
| ---------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1 — test de séparabilité (100 grammaires aléatoires + 5 presets) | **ÉCHEC**  | Moyenne du top 10 % `0.3658` contre médiane `0.2406` (+0.1251 / 1.52x ; seuil requis ≥ +0.15 ou ≥ 2.0x). L'IQR `0.1102` est bon (> 0.05).                                       |
| Phase 2 — base MAP-Elites 5×5 sur les poids globaux                    | **RÉUSSI** | 20/25 cellules couvertes ; 6 élites qualifiées battent à la fois `default` et la meilleure grammaire aléatoire initiale (ND ≥ 80 %, D_seed ≥ 0.12). Meilleure élite : `0.4867`. |
| Décision réseau de neurones (critères #92)                             | **No-Go**  | Le prérequis de signal (séparabilité du score) n'est pas rempli ; la prochaine étape est de recalibrer le score automatique, pas d'entraîner un modèle.                         |

En bref : la machinerie MAP-Elites trouve déjà des vecteurs de poids variés et bien notés, mais le
proxy automatique d'**intérêt** ne sépare pas encore assez fortement les grammaires pour qu'on lui
fasse confiance comme objectif d'optimisation. Le rapport recommande de recalibrer les paramètres du
score #90 (notamment la courbe en cloche du gradient : les valeurs `g_bar` observées sont bien en
dessous de son centre à `0.10`).

## Comment les pièces s'assemblent

- `packages/randomart-core` — modèle de grammaire, tirage des expressions, évaluation CPU, émission
  GLSL, et `GRAMMAR_PRESETS` (les 5 presets écrits à la main servant de références).
- `packages/randomart-ui` — terrain de jeu interactif qui consomme le core ; appliquer un preset
  règle à la fois sa grammaire et son espace colorimétrique suggéré.
- `tools/randomart-experiment` (`@repo/randomart-experiment`) — l'expérience de validation headless :
  scoring, rendu CPU sur un pool de workers, MAP-Elites 5×5, planches contact PNG, rapport
  JSON/Markdown.
- `tools/randomart-experiment/` — la documentation de ce projet (carte ci-dessous).

### Vocabulaire

Les termes de référence sont dans [`docs/GLOSSARY.md`](./docs/GLOSSARY.md) : **Grammar**,
**Grammar weights**, **Grammar preset**, **Non-degenerate**, **Interesting**, **Intra-grammar seed
diversity** et **Inter-grammar diversity**. En particulier, une image n'est non dégénérée que si
elle passe le filtre technique dur ; « intéressante » désigne le score proxy automatique appliqué
uniquement aux images non dégénérées.

### Contraintes qui structurent le travail

D'après la recherche sur le code ([research-randomart-core.md](./docs/research-randomart-core.md)) :

- Les paramètres structurels restent fixes dans les premières expériences ; seuls les poids
  d'opérateurs **globaux** sont optimisés. Les poids sont des entiers stricts dans `[0, 16]`
  (`MAX_WEIGHT = 16`, le core n'arrondit ni ne borne jamais les valeurs).
- Une grammaire doit activer au moins un terminal et un non-terminal, et `minimumNodes(grammar)` ne
  doit pas dépasser `maxNodes`, sinon `createGrammar` lève `InfeasibleGrammarError`. Sans opérateur
  unaire, la taille minimale croît exponentiellement avec `minDepth` (par exemple `2^minDepth - 1`
  avec seulement des opérateurs binaires).
- L'évaluation CPU `evaluate()` est le goulot d'étranglement : environ 81 ms par image 64×64 pour
  une grammaire tirée aléatoirement sur un cœur, alors que `generate()` et `compile()` sont
  négligeables. `randomart-core` n'a pas de moteur WebGL headless ; l'expérience fait tourner
  l'évaluation CPU dans des threads workers.
- 4 espaces colorimétriques (`srgb`, `oklch`, `oklab`, `hsl`) et 20 opérateurs sont disponibles.

## Lancer l'expérience

```bash
pnpm --filter @repo/randomart-experiment run experiment
```

Le runner écrit `report.json`, `report.md` et les planches contact PNG (`phase1-top5.png`,
`phase1-median5.png`, `phase1-bottom5.png`, `phase2-elites.png`) dans
`.reports/randomart-experiment/` (ignoré par git). Les résultats de référence sont commités dans
[`validation-experiment-1.md`](./docs/validation-experiment-1.md). Le run est déterministe grâce à ses
seeds globaux fixes (`experiment-94-init-v1`, `experiment-94-map-elites-v1`, seeds d'évaluation
`seed-00`…`seed-15`).

## Décisions

- [ADR 0007 — Score RandomArt et diversité de seeds](docs/adr/0007-randomart-scoring-and-seed-diversity.md) :
  filtre non dégénéré, score **Interesting**, `Score(θ)` et multiplicateur de diversité de seeds.
- [ADR 0008 — La génération neuronale de grammaires attend la séparabilité et un déclencheur d'utilité](.docs/adr/0008-randomart-neural-generator-go-no-go.md) :
  l'optimisation directe / QD est la voie par défaut ; un réseau de neurones n'est justifié que
  comme générateur conditionné (`z ↦ θ`) ou contextuel/structurel, et seulement après que la
  séparabilité du score est acquise et qu'un déclencheur d'utilité est observé.

## Carte de la documentation

- [grammar-ideas.md](./docs/grammar-ideas.md) — note initiale du projet (historique).
- [validation-experiment-1-spec.md](./docs/validation-experiment-1-spec.md) — protocole acté, seuils et
  notes d'implémentation de l'expérience n°1 (#89 + #94).
- [validation-experiment-1.md](./docs/validation-experiment-1.md) — rapport de résultats généré pour
  l'expérience n°1 (#94).
- [research-prior-art.md](./docs/esearch-prior-art.md) — notes de littérature : optimisation de
  grammaires, CEM / CMA-ES, proxys esthétiques, Goodhart, MAP-Elites / CMA-ME (#91).
- [research-randomart-core.md](./docs/research-randomart-core.md) — mesures de débit, contraintes de
  poids, règles de faisabilité, espaces colorimétriques et opérateurs (#93).

### Historique des tickets

Le projet a été cadré par la carte wayfinder [#88](https://github.com/joska-p/pg_lab/issues/88) ;
tous ses tickets enfants sont fermés :

| Ticket                                             | Sujet                                                                                                                 |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [#88](https://github.com/joska-p/pg_lab/issues/88) | Carte : spécification de la première expérience de validation (destination, périmètre, décisions, questions ouvertes) |
| [#89](https://github.com/joska-p/pg_lab/issues/89) | Protocole de la base expérimentale et seuil de séparabilité                                                           |
| [#90](https://github.com/joska-p/pg_lab/issues/90) | Filtres non dégénérés, score automatique d'intérêt et diversité de seeds                                              |
| [#91](https://github.com/joska-p/pg_lab/issues/91) | Recherche : état de l'art sur l'optimisation de grammaires visuelles et la qualité-diversité                          |
| [#92](https://github.com/joska-p/pg_lab/issues/92) | Justification du réseau de neurones et critères go/no-go de la base                                                   |
| [#93](https://github.com/joska-p/pg_lab/issues/93) | Recherche : débit de rendu headless et contraintes de poids                                                           |
| [#94](https://github.com/joska-p/pg_lab/issues/94) | Implémentation et run déterministe de l'expérience de validation n°1                                                  |

## Questions ouvertes et prochaines étapes

Issues de la carte #88 et de la note de décision de l'expérience n°1 ; aucune n'est tranchée :

1. **Recaler le score automatique et relancer le test de séparabilité.** Le prérequis de signal #92
   n'est pas rempli car la Phase 1 a échoué à son seuil quantitatif. La note de décision nomme les
   paramètres de scoring du gradient comme prochaine cible de calibration ; il faut aussi consigner
   la vérification visuelle humaine prévue par le protocole sur les planches contact top-5 /
   médiane-5 / bas-5.
2. **Protocole d'annotation humaine, taille du jeu de données et éventuel outil UI dans le
   playground.** Reportés jusqu'à ce que les métriques automatiques prouvent la séparabilité des
   grammaires.
3. **Transformer l'archive QD en presets.** Aucun chemin d'export/intégration n'existe encore entre
   les vecteurs de poids de l'expérience et `GRAMMAR_PRESETS` ou une éventuelle UI de création de
   presets.
4. **Architecture et objectif d'entraînement du générateur neuronal.** Reportés ; à rouvrir seulement
   après le prérequis de signal et un déclencheur d'utilité #92 (plateau des poids globaux ou
   effondrement inter-grammaires / besoin de conditionnement).
5. **Poids dépendants de la profondeur et du parent.** Reportés ; à revoir si les poids globaux
   plafonnent.
6. **Mécanismes de diversité pour la génération neuronale** (anti-effondrement de modes,
   conditionnement latent) et question de savoir si une petite archive discrète suffit pour l'usage
   créatif visé.
7. **Les plages de descripteurs et la calibration du score sont liées à l'expérience 64×64 sRGB.**
   À revoir si la résolution, l'espace colorimétrique ou le score changent (bornes MAP-Elites
   actuelles : `S_color` 0.25–0.55, `g_bar` 0–0.03).
