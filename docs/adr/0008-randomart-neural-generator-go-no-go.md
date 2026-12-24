# La génération neuronale de grammaires RandomArt attend la séparabilité et un déclencheur d'utilité

La cible initiale est un vecteur de 20 poids d'opérateurs entiers globaux dans `[0, 16]`, avec des
paramètres structurels fixes. L'optimisation directe (CEM, CMA-ES) et la qualité-diversité
(MAP-Elites, CMA-ME) peuvent explorer cet espace de faible dimension, et un échantillonneur neuronal
inconditionnel sur les poids globaux n'apporte pas d'avantage clair. Un modèle neuronal pourra
toutefois être utile plus tard — pour interpoler ou conditionner entre des styles, ou pour générer
des grammaires structurées/dépendantes de la profondeur si les poids globaux plafonnent — mais
l'entraîner avant que le score automatique sépare les bonnes grammaires des mauvaises ne ferait que
piéger un proxy faible (reward hacking). Les critères go/no-go ci-dessous ont été actés dans
[#92](https://github.com/joska-p/pg_lab/issues/92).

## Décision

La voie par défaut est **l'optimisation directe / qualité-diversité non neuronale** sur les poids
globaux. Un petit portefeuille ou une archive QD suffit si l'usage créatif n'a pas besoin
d'interpolation latente continue ni de conditionnement.

Un réseau de neurones n'est justifié que dans deux rôles :

1. **Rôle principal — générateur conditionné / multimodal (`z ↦ θ`)** : un modèle conditionné par un
   latent ou des attributs, capable d'échantillonner ou d'interpoler à la demande entre différents
   modes esthétiques (par exemple pour amortir une archive QD ou permettre un contrôle continu du
   style).
2. **Rôle de repli — générateur de grammaires structuré / contextuel** : prédire des poids dépendants
   de la profondeur ou du parent, ou générer des AST de façon autorégressive, si les poids globaux
   plafonnent.

Passer à l'entraînement d'un réseau de neurones exige **les deux** :

1. **Prérequis de signal** : le pipeline de scoring automatique doit d'abord démontrer une
   séparabilité claire entre les grammaires intéressantes et les bases uniformes/aléatoires.
2. **Au moins un déclencheur d'utilité observé** :
    - **Plateau des poids globaux** : l'optimisation directe ne peut pas atteindre conjointement une
      non-dégénérescence élevée, un `S_int` élevé et une diversité de seeds intra-grammaire élevée
      avec les poids globaux, ce qui motive des poids contextuels/dépendants de la profondeur ou une
      génération d'AST.
    - **Effondrement inter-grammaires / besoin de conditionnement** : l'optimisation directe
      s'effondre vers un style visuel répétitif et un générateur continu/conditionné (`z ↦ θ`) est
      souhaité plutôt qu'une archive QD discrète.

## Options considérées

- **Un échantillonneur neuronal inconditionnel sur les poids globaux comme prochaine étape** :
  rejeté — aucun avantage clair par rapport à l'optimisation directe ou à une archive QD sur
  20 poids entiers.
- **Entraîner un générateur neuronal avant de prouver la séparabilité du score** : rejeté — il
  optimiserait un proxy dont on n'a pas montré qu'il distingue les grammaires intéressantes.
- **Interpréter un résultat faible de l'optimiseur comme la preuve qu'il faut un réseau de
  neurones** : rejeté — un échec de Phase 2 sans déclencheur d'utilité invite à régler la base non
  neuronale, pas à entraîner un modèle.

## Conséquences

- La note de décision produite par l'expérience de validation n°1 applique ces critères. Dans ce
  run, le prérequis de signal n'était pas rempli (séparabilité Phase 1 en ÉCHEC) : la recommandation
  est **No-Go** pour l'entraînement d'un réseau de neurones, et la prochaine étape est de recaler le
  score.
- L'architecture du réseau, l'objectif d'entraînement et les mécanismes de préservation de la
  diversité restent non spécifiés tant qu'un déclencheur d'utilité n'est pas réellement observé ; ce
  sont des questions ouvertes de la carte du projet (#88).
- La première base (MAP-Elites 5×5 sur les poids globaux) a réussi la Phase 2 de l'expérience n°1,
  ce qui montre que la QD non neuronale produit déjà des grammaires candidates utiles.
