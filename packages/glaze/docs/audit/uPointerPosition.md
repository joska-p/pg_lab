## user

Enquête sur la façon dont notre lib calcule et transmet uPointerPosition aux shaders. Ne modifie aucun fichier, je veux seulement un topo.

Contexte : dans un shader qui découpe l'écran en colonnes, la colonne mise en surbrillance se décalait par rapport au curseur, d'autant plus qu'on s'éloignait du centre. La position x est entre -1 et 1, mais multipliée par le ratio largeur/hauteur. Diviser par ce ratio corrige le problème. Je veux savoir si c'est un choix voulu ou un défaut.

À couvrir :

1. Le trajet complet, de l'événement du pointeur jusqu'à l'uniform, avec fichiers et lignes.
2. Le repère exact : origine, sens des axes, plage en paysage et en portrait, taille de référence (canvas, fenêtre ou conteneur), effet du devicePixelRatio, du redimensionnement et du scroll, lissage éventuel.
3. La cohérence avec les autres uniforms et coordonnées fournis par la lib.
4. L'intention : documentation, commentaires, exemples, tests, historique git.
5. Les usages existants qui casseraient si on changeait ce comportement.

Termine par un avis (choix voulu, défaut, ou manque de documentation) et les options possibles avec leurs compromis. Distingue ce que tu as vérifié dans le code de ce que tu supposes.

## agent

Verdict court
C’est un choix voulu et cohérent, mais insuffisamment documenté. Le décalage initial venait d’une comparaison entre deux repères différents :

- gl_FragCoord / uResolution : UV indépendants par axe, plage [0, 1] ;
- uPointerPosition : coordonnées scène centrées, normalisées sur le plus petit côté.
  La division par le ratio corrige bien x en paysage. Elle est toutefois incorrecte en portrait, et le shader equalizer actuel applique déjà cette correction incomplète.

1. Trajet complet : événement → uniform shader
1. Activation du pointeur

- GlazeProvider crée un Pointer par défaut, sauf pointer={null} :
  packages/glaze/src/react/GlazeProvider.tsx:17-25.
- GlazeCanvas le transmet à l’Engine :
  packages/glaze/src/react/GlazeCanvas.tsx:37-45.

2. Réception DOM

- InputManager écoute pointerdown, pointermove, pointerup, pointercancel et pointerleave directement sur le canvas :
  packages/glaze/src/core/input/InputManager.ts:53-60.
- Il redistribue les événements sans les transformer :
  packages/glaze/src/core/input/InputManager.ts:30-46.

3. Conversion en coordonnées scène

- Engine.readPointerPosition() lit clientX/clientY et le DOMRect courant du canvas :
  packages/glaze/src/core/engine/Engine.ts:34-36.
- pointerdown bouton gauche appelle pointer.press(), chaque pointermove appelle pointer.move() :
  packages/glaze/src/core/engine/Engine.ts:294-315.
- Le trajet de conversion est :
- clientToScenePoint() : packages/glaze/src/core/view/coordinates.ts:32-45 ;
- clientToCanvasPoint() : coordinates.ts:20-30 ;
- screenToScene() : coordinates.ts:3-18.

4. Stockage et invalidation

- Pointer conserve la position courante et la précédente, explicitement « dans le repère scène » :
  packages/glaze/src/core/pointer/Pointer.ts:10-18.
- move() remplace simplement la position ; press() aligne aussi la précédente pour éviter un trait depuis une ancienne position :
  Pointer.ts:33-48.
- Chaque changement invalide le scheduler :
  Engine.ts:297-299.

5. Création des uniforms de frame

- Au rendu, l’état du contrôleur est copié dans le FrameContext :
  Engine.ts:319-356.
- createFrameEnvironment() transmet les valeurs sans autre conversion :
- uPointerPosition ;
- uPointerPreviousPosition ;
- uPointerPressed.
  Engine.ts:53-73.

6. Upload WebGL

- L’environnement est donné à PipelineRuntime.render() : Engine.ts:319-328.
- Les uniforms actifs sont uploadés à chaque draw :
  packages/glaze/src/core/pipeline/PipelineRuntime.ts:517-545.
- Un vec2 non entier aboutit à gl.uniform2f() :
  PipelineRuntime.ts:437-460.
  Il n’y a donc aucune multiplication d’aspect ajoutée plus tard dans le pipeline. Le ratio apparaît uniquement dans screenToScene(), par la normalisation sur le plus petit côté.

2. Repère exact
   Pour un rectangle CSS du canvas de dimensions W × H, avec :
   localX = clientX - rect.left
   localY = clientY - rect.top
   m = min(W, H)
   le calcul vérifié est :
   x = (localX - W / 2) / (m / 2)
   y = (H / 2 - localY) / (m / 2)
   Source : packages/glaze/src/core/view/coordinates.ts:8-17,21-44.
   Convention

- Origine : centre du rectangle CSS du canvas.
- X : vers la droite.
- Y : vers le haut, donc inversion du clientY descendant.
- Référence : canvas.getBoundingClientRect(), pas la fenêtre ni directement le conteneur.
- Le canvas remplit par défaut son conteneur avec width/height: 100% :
  packages/glaze/src/react/GlazeCanvas.tsx:72-77.
- Pas de clamp : les plages ci-dessous valent pour un point situé dans le canvas ; une position injectée manuellement dans Pointer.move() peut les dépasser.
  Plages dans le canvas
  Orientation X Y
  Carré [-1, 1] [-1, 1]
  Paysage W ≥ H [-W/H, W/H] [-1, 1]
  Portrait H ≥ W [-1, 1] [-H/W, H/W]
  Exemple explicitement verrouillé par test : sur 400 × 200, le coin haut-gauche vaut (-2, 1) :
  packages/glaze/src/core/view/coordinates.test.ts:11-17.
  L’Engine.test vérifie également que (150,25) sur un canvas 200 × 100 produit [1,0.5] dans l’uniform :
  packages/glaze/src/core/engine/Engine.test.ts:157-195.
  Conversion correcte vers UV
  Pour comparer le pointeur à :
  vec2 uv = gl_FragCoord.xy / uResolution;
  la conversion générale est :
  vec2 pointerUv =
  0.5
    - 0.5 * uPointerPosition
        - min(uResolution.x, uResolution.y) / uResolution;
          En paysage, cela donne bien pour x :
          pointerUv.x = 0.5 + 0.5 * uPointerPosition.x / aspect;
          En portrait, il ne faut pas diviser x par aspect.
          DevicePixelRatio
          Le pointeur est calculé en pixels CSS, sans DPR. Le drawing buffer utilise :
          round(rect.width × DPR)
          round(rect.height × DPR)
          avec DPR par défaut 1 :
          packages/glaze/src/core/engine/Engine.ts:38-50.
          uResolution reçoit ces dimensions physiques :
          Engine.ts:53-59,335-339.
          Le test 200 × 100 CSS avec DPR 2 attend donc uResolution = [400,200] :
          Engine.test.ts:94-150.
          Conséquence : le DPR ne change pas la valeur du pointeur. Pointer CSS et gl_FragCoord physique restent compatibles après normalisation, à de très petites différences d’arrondi près. Il n’y a pas d’écouteur DPR dédié : la valeur est relue lors de la construction et de resize().
          Redimensionnement et scroll
- Un ResizeObserver appelle engine.resize() :
  packages/glaze/src/react/GlazeCanvas.tsx:58-62.
- Le prochain événement utilise le nouveau DOMRect.
- La position stockée n’est pas recalculée lors du resize : resize() ne synchronise que le buffer :
  packages/glaze/src/core/engine/Engine.ts:143-149.
- Après un scroll, clientX/Y - rect.left/top reste correct au prochain événement, puisque le rectangle est relu à chaque fois.
- Il n’y a pas d’écouteur de scroll : si le canvas se déplace sous un curseur immobile, la valeur stockée reste celle de l’ancien événement.
  Lissage et historique
- Aucun lissage, interpolation ou filtrage.
- Plusieurs événements avant une frame peuvent être coalescés par le scheduler ; seule la dernière position stockée est rendue :
  packages/glaze/src/core/time/FrameScheduler.ts:51-55,90-109.
- uPointerPreviousPosition est la position à la frame précédente, pas nécessairement à l’événement précédent. endFrame() est appelé après le rendu :
  Engine.ts:326-328 et Pointer.ts:58-64.

3. Cohérence avec les autres coordonnées
   Cohérent avec uResolution, gl_FragCoord et la view
   Les shaders Glaze qui veulent des coordonnées scène reproduisent exactement la même formule :
   float halfScale = 0.5 * min(uResolution.x, uResolution.y);
   vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
   Exemples :

- Conway display : packages/glaze/src/scenarios/conway/display.glsl:12-17 ;
- Conway grid : packages/glaze/src/scenarios/conway/grid.glsl:25-28 ;
- Fractal : packages/glaze/src/scenarios/fractal/Scene.tsx:15-18 ;
- SpeedLab : packages/glaze/src/scenarios/speedlab/Scene.tsx:46-48.
  gl_FragCoord a également son origine en bas, donc son y montant correspond à celui du pointeur.
  La convention monde commune est :
  world = uViewCenter + scene / uViewZoom
  Les contrôles utilisent le même repère :
- zoom au pointeur avec clientToScenePoint() :
  packages/glaze/src/core/engine/Engine.ts:198-213 ;
- pan avec clientDeltaToSceneDelta(), également normalisé sur le plus petit côté :
  Engine.ts:217-248 et coordinates.ts:47-65 ;
- conservation du point monde sous le curseur pendant le zoom :
  packages/glaze/src/core/view/View.ts:57-74.
  Le pointeur reste donc indépendant de la view ; le shader lui applique ensuite la même transformation que les fragments.
  Différent des UV et de Shadertoy
- gl_FragCoord / uResolution est une normalisation indépendante par axe : ce n’est pas le repère scène.
- L’adaptateur Shadertoy transmet fragCoord en pixels et iResolution en pixels physiques :
  packages/glaze/src/core/shadertoy/wrap.ts:24-27 et adapter.ts:105-115.
- iMouse n’est pas implémenté :
  packages/glaze/docs/notes/shadertoy-reference.md:53-58.
  Il n’existe donc actuellement aucune compatibilité iMouse à préserver.

4. Intention : documentation, exemples, tests, historique
   Vérifié

- Le JSDoc définit explicitement :
- origine au centre ;
- y vers le haut ;
- [-1,1] sur le plus petit côté.
  packages/glaze/src/core/view/coordinates.ts:3-7.
- Pointer documente également le stockage en coordonnées scène :
  packages/glaze/src/core/pointer/Pointer.ts:10-13.
- Les tests verrouillent volontairement le dépassement de [-1,1] sur le grand côté.
- Les exemples Conway, Automa, Fractal et SpeedLab réutilisent la même échelle.
- Le commentaire Automa est particulièrement explicite :
  « Espace scène normalisé [-1, 1] sur le petit côté » :
  packages/automa/src/shaders/display.glsl:13-17.
  Historique Git
- 314445b6 — 8 décembre 2026, gros refactor de tout : introduction de l’implémentation actuelle, avec la formule, les commentaires et Conway.
- 466154d6 — 10 décembre 2026, feat(glaze): add public API regression coverage : ajout des tests de coordonnées et de transmission à l’uniform.
- b5203e53 — 10 décembre 2026, fix Pointer subscribe method : introduit aussi dans l’equalizer la division actuelle par aspect, sans explication du repère dans le message de commit.
  Je n’ai trouvé ni ADR ni référence publique des uniforms expliquant ce contrat. Le README de Glaze ne documente pas le pointeur ; le glossaire racine dit seulement « scene coordinates », sans formule :
  docs/GLOSSARY.md:128-132.
  Interprétation, non directement documentée
  La motivation semble être de conserver des unités isotropes : une unité en x et une unité en y représentent le même nombre de pixels. C’est cohérent avec les cercles, distances, pinceaux, grilles carrées et le pan/zoom.
  Cette motivation est fortement suggérée par le code et les commentaires de grille, mais je n’ai pas trouvé de décision écrite qui l’énonce explicitement.

5. Usages qui casseraient si le comportement changeait
   Consommateurs directs de uPointerPosition
   Usage Dépendance au comportement actuel
   Conway packages/glaze/src/scenarios/conway/brush.glsl:29-40 Utilise directement uViewCenter + pointer / zoom, en miroir de display.glsl. Changer l’échelle déplacerait le trait sur canvas non carré.
   Automa packages/automa/src/shaders/brush.glsl:29-38 Même transformation, puis conversion en cellules avec min(uResolution.x,uResolution.y). Le trait et son historique seraient déplacés.
   Equalizer packages/art-canvas/src/experiments/equalizer/fragment.glsl:48-57,71-74 Dépend explicitement de la division par aspect pour x en paysage.
   Readout UI packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20,48-50 Les nombres affichés changeraient de signification.
   Tests qui échoueraient

- packages/glaze/src/core/view/coordinates.test.ts:11-17,26-37 ;
- packages/glaze/src/core/engine/Engine.test.ts:157-195 ;
- les tests de pan/zoom qui reposent sur la même échelle :
  Engine.test.ts:213-250.
  Si le helper scène global changeait
  Le périmètre serait plus large que le seul pointeur :
- zoom et pan de Engine ;
- View ;
- shaders Fractal, Conway, SpeedLab, Automa ;
- art-canvas/shader-drawing :
  packages/art-canvas/src/experiments/shader-drawing/fragment.glsl:27-32 ;
- les deux Mandelbrot de Fracture, par exemple :
  packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:10-13.
  Défaut séparé déjà présent dans l’equalizer
  La ligne actuelle :
  vec2 pointer = (uPointerPosition / aspect) * 0.5 + 0.5;
  n’est correcte que pour pointer.x en paysage :
- en paysage, pointer.y serait faux, mais il n’est pas utilisé ;
- en portrait, pointer.x est faux ;
- le clamp de la colonne masque une partie du problème, mais pas la position de la ligne verticale.
  C’est un défaut du consommateur, pas une preuve que l’uniform est mal conçu.
  Avis et options
  Mon avis
  Choix voulu + manque de documentation. Je ne changerais pas la signification de uPointerPosition.
  Le comportement est :
- explicitement décrit dans le helper ;
- couvert par des assertions non ambiguës ;
- cohérent avec la view et les shaders existants ;
- nécessaire aux distances isotropes des pinceaux.
  Le problème initial était une conversion scène → UV manquante. Il existe en revanche deux défauts adjacents : la conversion portrait de l’equalizer et la position non recalculée après resize/scroll sans nouvel événement.
  Options

1. Conserver l’uniform et documenter le contrat — recommandé

- Documenter formule, plages, DPR, y et conversion vers UV.
- Ajouter des tests portrait et éventuellement un exemple pointer→UV général.
- Avantage : aucun breaking change, convention cohérente.
- Compromis : chaque shader UV doit effectuer la conversion.

2. Conserver l’uniform et ajouter un helper ou un second uniform UV

- Par exemple uPointerUv, ou un helper GLSL commun.
- Avantage : supprime les conversions ad hoc sans casser les pinceaux.
- Compromis : API et sémantique supplémentaires à maintenir ; il faudra distinguer clairement scène, UV et pixels.

3. Redéfinir uPointerPosition en UV ou en [-1,1] par axe

- Possible avec migration de Conway, Automa, equalizer et tests.
- Avantage : conversion UV plus directe.
- Compromis majeurs : breaking change, distances anisotropes, désalignement avec uViewCenter/uViewZoom, migration plus large si le helper global change. Déconseillé.
  Enquête réalisée par lecture statique et historique Git, sans test visuel ni modification de fichier ; l’arbre Git est resté propre.
