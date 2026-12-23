# Leçon 03 terminée : traînée exponentielle et braises

L'utilisateur a terminé l'exercice 03 : `ParticleForces` (`gravity`, `drag`), `DEFAULT_FORCES`,
l'amortissement exponentiel `Math.exp(-drag * dt)` et la correction `isDead(next)` sont en place
dans `src/core/particle.ts`. Le scénario `src/scenarios/exercise03/` pilote `emitRate`, `gravity`
et `drag` depuis le panneau de contrôle pour produire une gerbe de braises montantes.

Observation : dans `src/core/particle.ts`, `vx` n'est pas encore multiplié par `damping` (seule
`vy` est amortie). À signaler brièvement à l'utilisateur avant d'attaquer la suite.

Implication : le noyau simule désormais position, vitesse, durée de vie et champ de forces
paramétrable. Prochaine zone proximale : transformer ces particules monochromes en un effet
visuel reconnaissable grâce aux courbes de vie (`lerp`, gradient de couleur sur `lifeFraction`)
et au mélange additif (`globalCompositeOperation = 'lighter'`).
