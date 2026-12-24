# RandomArt Experiment

Outil d'expérimentation et de recherche de grammaires pour `randomart-core`. Ce glossaire regroupe le vocabulaire propre à `tools/randomart-experiment` afin de ne pas mélanger ces concepts avec le glossaire général du monorepo.

## Language

**Run**:
Un instantané daté et immuable produit par une exécution de l'outil (contenant `index.html`, `report.json` et `report.md`), qui fige les résultats et réglages pour pouvoir comparer des essais entre eux.
_Avoid_: rapport (désigne plutôt les fichiers à l'intérieur d'un **Run**)

**Lignée**:
Une recherche MAP-Elites cumulative rattachée à des règles fixes (formule de note, contraintes structurelles, grille et jeu de seeds), qui traverse plusieurs sessions grâce à des **Sauvegardes**. Changer les règles passe par une duplication explicite (fork) vers une nouvelle **Lignée**.
_Avoid_: session, expérience

**Sauvegarde**:
L'état enregistré et reprenable d'une **Lignée** (avancement, candidats déjà explorés, mesures brutes par seed et archive active), permettant d'interrompre et de reprendre la recherche ou de re-noter sans recalculer les images.
_Avoid_: checkpoint technique, cache temporaire

**Étape**:
Une itération individuelle de mutation et d'évaluation dans une **Lignée**.
_Avoid_: génération
