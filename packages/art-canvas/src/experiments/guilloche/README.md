# Projet Shader : Guillochage (Rose Engine)

Concept : Simuler de la gravure mécanique sur métal (type cadran de montre ou œuf de Fabergé) en utilisant des fonctions mathématiques procédurales et un éclairage réaliste.

Pistes mathématiques & géométriques

• Coordonnées polaires : Travailler avec l'angle (atan(y, x)) et le rayon (length(uv)) pour reproduire la rotation du tour.
• Ondes et cames : Moduler le rayon avec des fonctions trigonométriques (sin, cos) et des interférences d'ondes (effet moiré) pour créer des rosaces et des entrelacs.
• Motifs classiques à tester :
• Clous de Paris (grille de pyramides / fonctions fract et abs).
• Grain d'orge (ondes sinusoïdales déphasées).
• Soleil (rayons fins partant du centre avec légère torsion).

Rendu & Lumière (le plus important)

• Heightmap -> Normals : Utiliser la profondeur de la gravure pour calculer les normales de surface (via dFdx/dFdy ou dérivées analytiques).
• Éclairage anisotrope : Simuler les reflets métalliques directionnels qui accrochent la lumière différemment selon l'angle de la gravure.
• Option "Flinqué" : Ajouter une couche d'émail coloré semi-transparent par-dessus le métal gravé pour jouer avec la profondeur.

Mots-clés pour chercher des références plus tard

Rose engine lathe, Guilloché patterns, Anisotropic shading, Procedural normal map, Flinqué enamel.

## References

https://en.wikipedia.org/wiki/Guilloch%C3%A9
https://www.youtube.com/watch?v=XsmGHMic8vs
