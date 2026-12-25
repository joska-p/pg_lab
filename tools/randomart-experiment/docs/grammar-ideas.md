# Randomart : apprendre à générer des grammaires

## En une phrase

Je voudrais entraîner un réseau de neurones à produire des grammaires qui ont une forte probabilité de générer des images intéressantes.

## Contexte

Mon application personnelle « randomart » construit un shader à partir d’une **seed** et d’une **grammaire**. La grammaire est un ensemble d’opérateurs mathématiques (add, mul, etc.), chacun muni d’un poids qui règle sa probabilité d’être tiré. L’expression est générée récursivement par tirages aléatoires pondérés, puis rendue comme image.

L’image dépend donc à la fois de la seed et de la grammaire.

## Idée

Certaines grammaires produisent plus souvent que d’autres des images « valides ». Au lieu de régler les poids à la main, je voudrais apprendre à générer ces grammaires.

- **Sortie du modèle :** une grammaire (au départ, les poids d’un ensemble fixe d’opérateurs).
- **Objectif :** maximiser la proportion d’images valides sur de nombreuses seeds.
- **Contrainte :** conserver de la diversité, entre les grammaires comme entre les images d’une même grammaire.

« Valide » peut vouloir dire intéressante, esthétique ou dotée d’une propriété choisie. Cette définition reste à préciser.

## Piste de départ (à discuter)

1. Générer automatiquement des images pour des grammaires tirées au hasard.
2. Définir un score : filtres simples, puis classifieur entraîné sur des images étiquetées à la main.
3. Vérifier que le score varie nettement d’une grammaire à l’autre.
4. Optimiser les poids sans réseau (méthode d’entropie croisée) comme référence.
5. Entraîner un réseau seulement s’il apporte mieux que cette référence.

## Questions ouvertes

- Comment définir et mesurer une image « valide » ?
- Combien d’images faut-il étiqueter ?
- Des poids globaux suffisent-ils, ou doivent-ils dépendre de la profondeur et de l’opérateur parent ?
- Quelle architecture et quelle méthode d’entraînement choisir ?
- Comment éviter que le modèle produise toujours le même type d’image ?

## Ce que j’attends de la discussion

Des critiques de la formulation, des travaux proches à connaître et une première expérience simple pour tester l’idée.
