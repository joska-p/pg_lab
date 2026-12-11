# Audit Glaze : entrées de scène et coordonnées (traduction FR + guide d'architecture)

Dec 11, 2026 · @muratha

## Comment lire ce document

Ce document contient la traduction française complète de l'audit, suivie de conseils d'architecture pour apprendre de chaque défaut relevé. Le texte de l'audit est traduit fidèlement ; mes ajouts sont toujours dans des blocs introduits par **Leçon d'architecture** ou dans l'annexe finale, pour que tu puisses distinguer ce que dit l'audit de ce que j'ajoute.

L'audit distingue deux niveaux de certitude, à garder en tête en lisant :

- **Vérifié dans le code** : l'affirmation est directement établie par le code, un test ou un site d'appel cité.
- **Interprétation** : conséquence déduite, impact, intention de conception ou jugement de gravité. Ce n'est pas une affirmation sur ce que l'auteur voulait faire.

La gravité (Moyenne / Faible) est une proposition sur l'impact pour les utilisateurs de la lib, pas un verdict. Un point important pour ton apprentissage : l'audit est statique. Rien n'a été exécuté (ni build, ni tests, ni navigateur, ni GPU), donc chaque défaut est une hypothèse solide à confirmer par un test avant de la corriger.

> **Leçon d'architecture : lire un audit.** Pour chaque défaut, suis ce cycle : (1) écris un test qui échoue et prouve le problème, (2) corrige, (3) vérifie que le test passe. Un défaut que tu ne sais pas reproduire par un test est un défaut que tu ne sais pas encore avoir corrigé.

### Périmètre et preuves

Ce rapport couvre :

- `packages/glaze/src/core/input/**` ;
- `packages/glaze/src/core/pointer/**` ;
- `packages/glaze/src/core/view/**` ;
- les parties routage des entrées et `bindViewControls` de `packages/glaze/src/core/engine/Engine.ts` ;
- `packages/glaze/src/react/CameraControls.tsx` comme point d'intégration.

L'ordonnancement des frames, les composants internes du pipeline, le cycle de vie React et le temps ne sont lus que lorsque c'est nécessaire pour compléter le chemin pointeur → uniform. Ils sont audités séparément.

Il s'agit d'un **audit documentaire statique** : le code source, les tests et les sites d'appel ont été lus, mais aucune commande de build, de test, de navigateur, de GPU ou de couverture n'a été exécutée. Les numéros de ligne se réfèrent à l'arbre de travail courant.

Terminologie utilisée ci-dessous :

- **DOM** : l'arbre de document du navigateur. Un événement DOM comme `pointerdown` transporte une entrée du navigateur vers un élément.
- **Pixel CSS** : pixel de mise en page obtenu via `getBoundingClientRect()`. Ce n'est pas un pixel physique de l'écran.
- **Device pixel ratio (DPR)** : valeur du navigateur qui relie la taille CSS à la taille physique.
- **Pixel du drawing buffer** : pixel physique du canvas dans `canvas.width`/`canvas.height`.
- **Coordonnées de scène** : coordonnées de Glaze, centrées, y vers le haut, normalisées par la moitié du plus petit côté CSS.
- **Coordonnées UV** : coordonnées de texture/canvas de `0` à `1`.
- **Uniform** : valeur de shader transmise par JavaScript, propre à chaque appel de dessin.
- **Frame** : une sortie rendue et présentée.

## 1. À quoi ça sert, en langage simple

**Vérifié dans le code.** Ce domaine transforme les entrées brutes du canvas en valeurs stables, prêtes pour le rendu :

1. `InputManager` attache un seul jeu d'écouteurs DOM à un canvas et distribue les événements de molette et de pointeur à des abonnés nommés (`packages/glaze/src/core/input/InputManager.ts:1-61`).
2. L'Engine convertit les positions du pointeur et de la molette des coordonnées client du navigateur vers les coordonnées de scène de Glaze, puis déplace un contrôleur `Pointer`/`View` partagé (`packages/glaze/src/core/engine/Engine.ts:34-36`, `packages/glaze/src/core/view/coordinates.ts:8-45`).
3. `Pointer` stocke la position courante, la position de la frame rendue précédente et l'état du bouton gauche (`packages/glaze/src/core/pointer/Pointer.ts:10-18`).
4. `View` stocke l'état d'une caméra 2D : centre et zoom (`packages/glaze/src/core/view/View.ts:6-30`).
5. À chaque frame rendue, ces contrôleurs sont copiés dans des uniforms standard : `uPointerPosition`, `uPointerPreviousPosition`, `uPointerPressed`, `uViewCenter` et `uViewZoom` (`packages/glaze/src/core/engine/Engine.ts:335-357`, `packages/glaze/src/core/engine/Engine.ts:53-76`).

**Interprétation.** La conception sépare « ce que l'utilisateur a fait » (`InputManager`), « l'état logique courant de la caméra et du pointeur » (`View`/`Pointer`) et « ce que voit un shader pour cette frame » (les uniforms de l'Engine). Cela rend les entrées inspectables et réutilisables en dehors de WebGL, mais oblige aussi les shaders à faire eux-mêmes la conversion scène → UV ou scène → monde.

> **Leçon d'architecture : trois couches, trois responsabilités.** Ce que fait ta lib ici est un bon réflexe : une couche d'événements bruts, une couche d'état logique, une couche de projection vers le consommateur final (le shader). Chaque couche se teste seule, sans navigateur pour la deuxième et sans GPU pour les deux premières. C'est le principe de séparation des responsabilités. Le prix à payer est visible dans l'audit : plus il y a de couches, plus il faut décider _qui_ est responsable des cas limites (annulation d'un geste, redimensionnement, nettoyage). La plupart des défauts de la section 5 sont des responsabilités qu'aucune couche ne prend en charge.

## 2. API publique et usages réels dans le dépôt

### 2.1 Surface du package

**Vérifié dans le code.** Le package expose les modules concernés par des sous-chemins génériques : `./core/input/*`, `./core/pointer/*` et `./core/view/*` (`packages/glaze/package.json:10-15`). Le test de fumée des exports publics résout `InputManager`, `Pointer`, `View`, `screenToScene`, `clientToCanvasPoint`, `clientToScenePoint`, `clientDeltaToSceneDelta` et `CameraControls` via les chemins du package (`packages/glaze/src/tests/publicExports.test.ts:3-17`, `packages/glaze/src/tests/publicExports.test.ts:33-51`).

| Objet public                                                                            | Contrat                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `InputManager`                                                                          | Attache les écouteurs DOM dans son constructeur, distribue les événements aux abonnés et retire tout lors de `dispose()` (`InputManager.ts:48-61`, `InputManager.ts:108-115`).                                                     |
| `WheelHandler`, `PointerHandler`                                                        | Types de callbacks pour les événements de molette et de pointeur (`InputManager.ts:13-14`).                                                                                                                                        |
| `subscribeWheel`, `subscribePointerDown`, `subscribePointerMove`, `subscribePointerUp`  | Ajoutent un handler à un `Set` et renvoient une fonction de désabonnement ; l'abonnement « up » reçoit `pointerup`, `pointercancel` et `pointerleave` (`InputManager.ts:73-106`, `InputManager.ts:53-60`).                         |
| `Pointer`                                                                               | Stocke la position courante, la position de la frame rendue précédente et l'état « bouton gauche appuyé » ; `move`, `press`, `release`, `endFrame` et `subscribe` forment l'API de mutation et d'observation (`Pointer.ts:15-78`). |
| `PointerChangeListener`                                                                 | Callback de changement sans argument (`pointer/types.ts:1`).                                                                                                                                                                       |
| `View`                                                                                  | Stocke centre, zoom et `maxZoom` optionnel ; offre `setCenter`, `panBy`, `zoomAt`, `reset` et `subscribe` (`View.ts:18-88`).                                                                                                       |
| `Point2D`, `ViewportSize`, `ViewOptions`, `ViewChangeListener`                          | Types partagés d'entrée/sortie de la vue (`view/types.ts:1-17`).                                                                                                                                                                   |
| `screenToScene`, `clientToCanvasPoint`, `clientToScenePoint`, `clientDeltaToSceneDelta` | Conversions de coordonnées pures (`coordinates.ts:8-65`).                                                                                                                                                                          |
| `Engine.bindViewControls(view, options?)`                                               | Installe le zoom à la molette et/ou le déplacement au glisser sur l'`InputManager` de l'Engine et renvoie une fonction de détachement (`Engine.ts:180-266`).                                                                       |
| `ViewControlsOptions`                                                                   | Options facultatives : `enablePan`, `enableZoom`, `panButton`, `zoomFactor` (`Engine.ts:17-22`).                                                                                                                                   |
| `CameraControls`                                                                        | Composant React qui appelle `engine.bindViewControls` quand un Engine et une vue non nulle sont disponibles (`react/CameraControls.tsx:42-56`).                                                                                    |

(Les chemins de la colonne de droite sont abrégés : `InputManager.ts` désigne `packages/glaze/src/core/input/InputManager.ts`, `Pointer.ts` désigne `.../core/pointer/Pointer.ts`, `View.ts` et `coordinates.ts` désignent `.../core/view/`, `Engine.ts` désigne `.../core/engine/Engine.ts`.)

### 2.2 Sites d'appel réels

**Vérifié dans le code.** En dehors de `packages/glaze`, les seuls consommateurs directs de ce domaine via un import du cœur sont les deux expériences Fracture, qui construisent `View` via `@repo/glaze/core/view/View` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:1`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:2`). Aucun package externe n'importe directement `InputManager`, `Pointer` ou `coordinates` : ils y accèdent via `GlazeProvider`, les hooks et `CameraControls` (`packages/glaze/src/react/GlazeProvider.tsx:17-27`, `packages/glaze/src/react/hooks.ts:40-47`, `packages/glaze/src/react/CameraControls.tsx:42-56`).

Usage représentatif de Fracture :

```tsx
const [view] = useState(() => new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 }));

<GlazeProvider view={view} pointer={null} clock={null}>
    {/* ... */}
    <CameraControls enablePan={true} enableZoom={true} />
</GlazeProvider>;
```

Source : `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:13-27`.

Usage représentatif de lecture du pointeur :

```tsx
const pointer = usePointer();
const pointerPosition = useSyncExternalStore(pointer.subscribe, () => pointer.position);
```

Source : `packages/art-canvas/src/experiments/equalizer/Controls.tsx:19-20`.

L'Engine lui-même est le consommateur de production de `InputManager` et des helpers de coordonnées :

```ts
this.inputManager = new InputManager(canvas);
```

Source : `packages/glaze/src/core/engine/Engine.ts:107-111`.

```ts
return clientToScenePoint(event.clientX, event.clientY, canvas.getBoundingClientRect());
```

Source : `packages/glaze/src/core/engine/Engine.ts:34-36`.

> **Leçon d'architecture : une API publique est une promesse.** Tu exposes `./core/input/*`, `./core/pointer/*`, `./core/view/*` en sous-chemins génériques : tout fichier ajouté dans ces dossiers devient automatiquement public. Pour une lib personnelle, c'est confortable, mais chaque nom public est un engagement envers toi-même dans le futur. Une bonne habitude : n'exporter que ce dont un consommateur a réellement besoin, et garder le reste interne. Observe aussi que seuls `View` et `CameraControls` sont utilisés à l'extérieur : `InputManager`, `Pointer` et les helpers de coordonnées sont de fait des détails d'implémentation. Les rendre privés te donnerait la liberté de les refondre (voir S1, S2) sans casser personne.

## 3. Fonctionnement interne et flux de données complet

### 3.1 Attachement et détachement des écouteurs

**Vérifié dans le code.** `new InputManager(canvas)` appelle immédiatement `attach()`, qui ajoute six écouteurs sur le canvas : `wheel` avec `{ passive: false }`, `pointerdown`, `pointermove`, `pointerup`, `pointercancel` et `pointerleave` (`packages/glaze/src/core/input/InputManager.ts:48-61`). Le même jeu de handlers est retiré par `detach()` ; `dispose()` détache puis vide les quatre ensembles d'abonnés (`InputManager.ts:63-71`, `InputManager.ts:108-115`).

**Vérifié dans le code.** L'Engine construit l'`InputManager` avant `PipelineRuntime` et `FrameScheduler` (`packages/glaze/src/core/engine/Engine.ts:107-126`). Si la construction du runtime ou du scheduler lève une exception, l'Engine libère le runtime partiellement construit et l'input manager avant de relancer l'exception (`Engine.ts:127-131`). Un `Engine.dispose()` normal désabonne les écouteurs des contrôleurs liés dans le constructeur, vide les écouteurs de frame, libère l'input, arrête le scheduler et libère les ressources du pipeline (`Engine.ts:268-283`).

**Vérifié dans le code.** Il n'y a aucun écouteur `lostpointercapture`, `pointerout`, `pointerover` ou de geste dans la liste d'attachement, et aucun comportement pinch/multi-touch n'est implémenté (`InputManager.ts:53-60`). Le commentaire de la classe décrit le multi-touch comme une préparation future, pas comme un comportement actuel (`InputManager.ts:4-11`).

### 3.2 Routage des événements pointeur et contrôles de vue

**Vérifié dans le code.** L'Engine installe deux groupes de consommateurs indépendants sur le même `InputManager` :

1. La liaison du contrôleur dans le constructeur, quand `pointer` n'est pas nul :
    - `pointerdown` avec `event.button === 0` appelle `pointer.press(readPointerPosition(...))` (`Engine.ts:294-305`) ;
    - chaque `pointermove` appelle `pointer.move(readPointerPosition(...))`, quel que soit le bouton ou l'identifiant du pointeur (`Engine.ts:306-308`) ;
    - l'abonnement fusionné up/cancel/leave appelle `pointer.release()` uniquement quand `event.button === 0` (`Engine.ts:309-314`).
2. `bindViewControls`, quand le déplacement et/ou le zoom sont activés (`Engine.ts:180-259`).

**Vérifié dans le code.** Pour le zoom, chaque événement de molette avec un `deltaY` non nul est intercepté (`preventDefault`) et converti en un pas multiplicatif, déterminé uniquement par le signe (`Engine.ts:198-214`). Pour le déplacement, un appui sur le bon bouton enregistre le `pointerId` et la dernière position client, appelle `preventDefault()` et active la capture du pointeur (`Engine.ts:217-232`). Un mouvement avec l'identifiant actif convertit le delta client, met à jour la dernière position stockée même si la conversion renvoie `null`, puis déplace la vue (`Engine.ts:233-248`). Un événement fusionné up/cancel/leave avec l'identifiant actif efface cet identifiant et relâche la capture si elle existe (`Engine.ts:249-257`).

**Vérifié dans le code.** Valeurs par défaut : déplacement activé, zoom activé, bouton de déplacement `1` (milieu), facteur de zoom `1.1` (`Engine.ts:14-15`, `Engine.ts:185-194`). Si les deux contrôles sont désactivés, `bindViewControls` n'installe aucun abonnement et renvoie une fonction de nettoyage vide (`Engine.ts:192-194`).

**Vérifié dans le code.** La fonction de détachement renvoyée ne retire que les abonnements créés par cet appel (`Engine.ts:196-265`). Elle ne relâche pas explicitement une capture de déplacement en cours. De même, `InputManager.dispose()` retire les écouteurs DOM et vide les handlers, mais n'a aucune opération propre à la capture (`InputManager.ts:108-115`).

**Interprétation.** Il n'y a volontairement aucun arbitrage entre deux abonnés à la même entrée physique : le commentaire de la classe indique que l'évitement des conflits est la responsabilité du consommateur (`InputManager.ts:9-11`). Par conséquent, un pointeur avec le bouton gauche peut à la fois dessiner et déplacer la vue si le déplacement est configuré sur le bouton `0`.

> **Leçon d'architecture : qui possède quoi ?** Ici, deux consommateurs (dessin et déplacement) écoutent le même flux sans coordination. C'est le modèle « publier/s'abonner » : simple et découplé, mais il déplace le problème des conflits vers l'appelant. Pose-toi pour chaque ressource partagée (un bouton, une capture de pointeur, un état `pressed`) la question : _qui en est propriétaire, qui la libère, et que se passe-t-il si le propriétaire disparaît en cours de route ?_ Tu retrouveras cette question dans S1, S2 et S7.

### 3.3 Conversion de coordonnées

**Vérifié dans le code.** Pour un rectangle de canvas de largeur CSS `W` et de hauteur `H`, `clientToCanvasPoint` soustrait `rect.left`/`rect.top`, et `screenToScene` normalise par la moitié du plus petit côté (`packages/glaze/src/core/view/coordinates.ts:20-30`, `coordinates.ts:8-18`). Pour `W`, `H` positifs et `m = min(W, H)` :

```text
localX    = clientX - rect.left
localY    = clientY - rect.top
halfScale = m / 2
sceneX    = (localX - W / 2) / halfScale
sceneY    = (H / 2 - localY) / halfScale
```

Source : `coordinates.ts:8-18`, `coordinates.ts:36-45`.

**Vérifié dans le code.** Si le plus petit côté est nul ou négatif, `screenToScene` renvoie `{ x: 0, y: 0 }` (`coordinates.ts:9-12`). `clientDeltaToSceneDelta` renvoie `null` dans la même condition (`coordinates.ts:51-65`). Une conversion de delta client s'écrit :

```text
sceneDeltaX =  deltaX / halfScale
sceneDeltaY = -deltaY / halfScale
```

Source : `coordinates.ts:51-65`.

**Vérifié dans le code.** Chaque conversion de pointeur ou de molette relit `canvas.getBoundingClientRect()` au moment de l'événement (`Engine.ts:34-36`, `Engine.ts:206-210`, `Engine.ts:237-241`). Ce chemin ne met pas le rectangle en cache.

### 3.4 Déplacement, zoom et mutation de la vue

**Vérifié dans le code.** `View.panBy(deltaX, deltaY)` déplace le centre de `delta / zoom` et ne fait rien pour un delta exactement égal à `(0, 0)` (`packages/glaze/src/core/view/View.ts:45-55`). En combinant le delta de scène inversé de l'Engine avec `panBy` :

```text
view.center.x -= sceneDeltaX / view.zoom
view.center.y -= sceneDeltaY / view.zoom
```

Source : `Engine.ts:237-248`, `View.ts:45-55`.

**Vérifié dans le code.** `View.zoomAt(factor, cursorScenePoint)` rejette les facteurs négatifs ou nuls, non finis, ou exactement égaux à `1` ; plafonne `nextZoom` à `maxZoom` ; et garde fixe le point du monde situé sous le curseur (`View.ts:57-75`). Avec un facteur positif fini et un résultat positif fini :

```text
factor      = deltaY < 0 ? zoomFactor : 1 / zoomFactor
nextZoom    = min(currentZoom * factor, maxZoom)
scaleOffset = 1 / currentZoom - 1 / nextZoom
centerNext  = center + cursorScenePoint * scaleOffset
```

Source : `Engine.ts:211-213`, `View.ts:57-75`.

**Vérifié dans le code.** `View` notifie ses abonnés après `setCenter`, un `panBy` non nul, un `zoomAt` accepté et `reset` (`View.ts:40-81`). Elle ne notifie pas dans les cas de non-opération exacts listés ci-dessus (`packages/glaze/src/core/view/View.test.ts:44-57`).

**Vérifié dans le code.** L'abonnement du constructeur à une `View` non nulle invalide le scheduler à chaque notification (`Engine.ts:285-292`). Par conséquent, une interaction caméra via la vue du constructeur produit une frame à la demande, même avec une horloge nulle ou en pause. Une vue passée uniquement à `bindViewControls` ne reçoit pas cet abonnement, sauf s'il s'agit aussi de la vue du constructeur.

### 3.5 État du pointeur et cycle de vie de la position précédente

**Vérifié dans le code.** Un nouveau `Pointer` commence à la position courante `(0, 0)`, précédente `(0, 0)`, et non appuyé (`packages/glaze/src/core/pointer/Pointer.ts:4`, `Pointer.ts:15-19`).

- `move(position)` copie le point et ne notifie que si les coordonnées ont changé (`Pointer.ts:33-39`).
- `press(position)` fixe courante et précédente sur le point d'appui, met `pressed = true` et notifie toujours (`Pointer.ts:41-48`).
- `release()` met `pressed` à faux seulement s'il est actuellement vrai, puis notifie (`Pointer.ts:50-56`).
- `endFrame()` affecte `previousPosition = currentPosition` sans notifier (`Pointer.ts:58-64`).

Le comportement de `press` est explicitement documenté comme empêchant un trait de démarrer depuis un ancien point (`Pointer.ts:42-45`).

**Vérifié dans le code.** Pendant une frame rendue, l'Engine prend d'abord un instantané du contrôleur (`Engine.ts:335-357`), puis rend le pipeline (`Engine.ts:326`), et appelle `pointer.endFrame()` seulement après un rendu réussi (`Engine.ts:327-328`). Ainsi `uPointerPreviousPosition` est la position à la dernière frame **rendue avec succès**, pas nécessairement celle du dernier événement DOM. Un commentaire précise que la réinitialisation se fait après que la passe de rendu a lu le trait courant (`Engine.ts:327-328`).

**Vérifié dans le code.** Les notifications du pointeur invalident le scheduler via l'abonnement du constructeur (`Engine.ts:294-300`). Le scheduler ne garde qu'un seul handle d'animation-frame ; plusieurs mutations d'entrée avant la prochaine animation frame sont donc fusionnées en un seul rendu (`packages/glaze/src/core/time/FrameScheduler.ts:90-115`).

**Vérifié dans le code.** Il n'y a ni lissage, ni interpolation, ni historique d'événements entre les frames. Le trait de la frame précédente est représenté par exactement un segment de `previousPosition` à `position` (`Pointer.ts:58-64`, `packages/glaze/src/scenarios/conway/brush.glsl:35-40`).

### 3.6 Uniforms de frame

**Vérifié dans le code.** `buildFrameContext()` copie les dimensions du canvas et chaque valeur feuille de la vue et du pointeur courants dans un nouveau `FrameContext` (`Engine.ts:335-357`). `createFrameEnvironment()` crée ensuite :

```text
uResolution               = [canvas.width, canvas.height]
uTime                     = context.elapsedSeconds
uFrameDelta               = context.deltaSeconds
uFrame                    = context.frameIndex
uViewCenter               = [view.center.x, view.center.y]   // vue non nulle
uViewZoom                 = view.zoom                         // vue non nulle
uPointerPosition          = [pointer.position.x, pointer.position.y]
uPointerPreviousPosition  = [pointer.previousPosition.x, pointer.previousPosition.y]
uPointerPressed           = pointer.pressed ? 1 : 0
```

Source : `Engine.ts:53-76`, `Engine.ts:335-357`.

**Vérifié dans le code.** Le résultat du callback `frameUniforms`, s'il existe, est étalé par-dessus cet environnement standard (`Engine.ts:319-324`). Aucune multiplication d'aspect propre aux entrées n'intervient ensuite : les valeurs vectorielles de l'environnement sont envoyées directement avec `gl.uniform2f` quand le shader déclare un vecteur flottant (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:437-461`, `PipelineRuntime.ts:531-535`).

**Vérifié dans le code.** Les passes écran utilisent le viewport du drawing buffer, alors qu'une passe hors écran utilise les dimensions fixes de la ressource cible (`PipelineRuntime.ts:743-753`). `uResolution` provient toujours du canvas, jamais de la cible active (`Engine.ts:335-340`).

> **Leçon d'architecture : instantané immuable par frame.** Copier l'état dans un `FrameContext` neuf avant le rendu est une excellente pratique : le shader voit un état cohérent même si un événement arrive pendant le rendu. C'est le même principe que les « états immuables » de React ou Redux : on lit une photo, on ne lit pas l'objet qui bouge. Garde cette habitude dès que deux acteurs (ici : événements DOM et boucle de rendu) touchent aux mêmes données.

## 4. Conventions

### 4.1 Repères de coordonnées

**Vérifié dans le code.**

| Repère          | Origine                                 | Direction des axes                                        | Unité / référence                                              |
| --------------- | --------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------- |
| Client          | Viewport du navigateur                  | x vers la droite, y vers le bas                           | Pixels CSS (`coordinates.ts:20-30`)                            |
| Local au canvas | Coin haut-gauche du rectangle du canvas | x vers la droite, y vers le bas                           | Pixels CSS (`coordinates.ts:20-30`)                            |
| Scène           | Centre du rectangle CSS du canvas       | x vers la droite, y vers le haut                          | `[-1, 1]` sur le plus petit côté CSS (`coordinates.ts:3-18`)   |
| Drawing buffer  | Bas-gauche pour `gl_FragCoord`          | x vers la droite, y vers le haut                          | Pixels physiques (`Engine.ts:335-340`)                         |
| Monde           | Défini par l'expérience                 | Même orientation que la scène pour les shaders ci-dessous | Unités de l'expérience (`scenarios/conway/display.glsl:12-17`) |

**Interprétation.** Les coordonnées de scène sont volontairement isotropes : une unité de scène correspond au même nombre de pixels CSS en x et en y. C'est cohérent avec le code de grille carrée, de distance de pinceau, de déplacement et de zoom, mais le code prouve la convention, pas une décision de conception écrite.

### 4.2 Plages de la scène

**Vérifié dans le code.** Avec des dimensions CSS `W` et `H`, un point à l'intérieur du canvas respecte les plages ci-dessous. Elles découlent algébriquement de la formule de la section 3.3 et sont verrouillées par des tests pour le paysage (`packages/glaze/src/core/view/coordinates.test.ts:11-17`).

| Orientation         | Plage de x de la scène | Plage de y de la scène |
| ------------------- | ---------------------- | ---------------------- |
| Carré (`W === H`)   | `[-1, 1]`              | `[-1, 1]`              |
| Paysage (`W >= H`)  | `[-W/H, W/H]`          | `[-1, 1]`              |
| Portrait (`H >= W`) | `[-1, 1]`              | `[-H/W, H/W]`          |

**Vérifié dans le code.** L'exemple testé en paysage envoie le coin haut-gauche d'un canvas `400 × 200` vers `(-2, 1)` (`coordinates.test.ts:11-17`). Le test de l'Engine envoie le point client `(150, 25)` d'un canvas `200 × 100` vers l'uniform `[1, 0.5]` (`packages/glaze/src/core/engine/Engine.test.ts:157-195`).

**Vérifié dans le code.** `screenToScene` ne borne pas ses résultats. Elle envoie aussi un viewport de taille nulle vers l'origine au lieu de signaler une position invalide (`coordinates.ts:8-18`, `coordinates.test.ts:19-24`). Une valeur fournie directement à `Pointer.move()` peut dépasser la plage « dans le canvas » (`Pointer.ts:33-39`).

### 4.3 Conversion scène → UV

**Vérifié dans le code.** Les shaders de Glaze reconstruisent couramment les mêmes coordonnées de scène à partir de `gl_FragCoord` et de la résolution physique `uResolution` :

```glsl
float halfScale = 0.5 * min(uResolution.x, uResolution.y);
vec2 scene = (gl_FragCoord.xy - 0.5 * uResolution) / halfScale;
```

Sources : `scenarios/conway/display.glsl:12-17`, `packages/automa/src/shaders/display.glsl:13-17`, `packages/fracture/src/experiments/mandelbroot-naive/fragment.glsl:10-13`.

Pour une valeur UV avec origine en bas à gauche, comme `gl_FragCoord.xy / uResolution`, la conversion correspondante du pointeur est :

```glsl
float m = min(uResolution.x, uResolution.y);
vec2 pointerUvBottom = 0.5 + 0.5 * uPointerPosition * (m / uResolution);
```

**Vérifié dans le code.** Développée pour le paysage, où `aspect = uResolution.x / uResolution.y >= 1` :

```glsl
pointerUvBottom.x = 0.5 + 0.5 * uPointerPosition.x / aspect;
pointerUvBottom.y = 0.5 + 0.5 * uPointerPosition.y;
```

Pour le portrait :

```glsl
pointerUvBottom.x = 0.5 + 0.5 * uPointerPosition.x;
pointerUvBottom.y = 0.5 + 0.5 * uPointerPosition.y * aspect;
```

**Interprétation.** Un UV CSS avec origine en haut à gauche nécessite le signe opposé pour le terme en y. Comme `uResolution` est le buffer arrondi mis à l'échelle du DPR alors que le pointeur est calculé à partir de la taille CSS non arrondie, cette conversion peut différer d'un écart d'arrondi inférieur au pixel, pas d'une erreur d'aspect.

### 4.4 DPR, redimensionnement et défilement

**Vérifié dans le code.** La conversion du pointeur utilise des pixels CSS et ne contient aucun facteur DPR (`coordinates.ts:8-45`). Le drawing buffer utilise :

```text
dpr          = globalThis.devicePixelRatio || 1
bufferWidth  = max(1, round(cssWidth  * dpr))
bufferHeight = max(1, round(cssHeight * dpr))
```

Source : `Engine.ts:38-50`.

**Vérifié dans le code.** Le DPR est lu pendant la construction de l'Engine et dans `resize()`, sans abonnement indépendant (`Engine.ts:97-100`, `Engine.ts:143-150`). Le test de l'Engine vérifie qu'un rectangle CSS `200 × 100` avec DPR 2 produit `uResolution = [400, 200]` (`Engine.test.ts:94-150`).

**Vérifié dans le code.** `resize()` réécrit le buffer et n'invalide que si les dimensions physiques arrondies changent (`Engine.ts:143-150`). Le cœur de l'Engine n'installe aucun resize observer. En production React, `GlazeCanvas` possède un `ResizeObserver` et appelle `engine.resize()` (`packages/glaze/src/react/GlazeCanvas.tsx:58-62`).

**Vérifié dans le code.** Les coordonnées stockées du pointeur ne sont pas recalculées par `resize()`, et aucun écouteur de défilement n'existe dans la liste d'événements d'entrée (`Engine.ts:143-150`, `InputManager.ts:53-60`). Un événement de pointeur ultérieur relit le rectangle courant : défiler puis bouger calcule donc la bonne nouvelle position locale.

### 4.5 Scène → monde et plages de la vue

**Vérifié dans le code.** Les shaders du dépôt utilisent cette convention de caméra commune :

```glsl
world = uViewCenter + scene / uViewZoom;
```

Sources : `scenarios/conway/display.glsl:12-17`, `automa/src/shaders/display.glsl:14-17`, `fracture/.../mandelbroot-naive/fragment.glsl:10-13`, `art-canvas/src/experiments/shader-drawing/fragment.glsl:27-32`.

**Vérifié dans le code.** `View` a par défaut le centre `(0, 0)`, le zoom `1` et un `maxZoom` non borné (`View.ts:3-4`, `View.ts:18-30`). Le zoom initial doit être fini et strictement positif (`View.ts:21-23`). Il n'existe pas d'option de zoom minimum, ni de validation générale (fini / NaN) des valeurs de centre ultérieures ou de `maxZoom`.

**Vérifié dans le code.** `View.reset()` restaure des copies défensives du centre et du zoom initiaux (`View.ts:77-81`). Les consommateurs externes l'utilisent via `useView` ; par exemple, Fracture naïf réinitialise sa vue (`packages/fracture/src/experiments/mandelbroot-naive/Controls.tsx:7-13`).

### 4.6 Valeurs par défaut du pointeur et résumé du cycle de vie

**Vérifié dans le code.** Le cycle de vie pratique est :

```text
new Pointer()
    courante = (0, 0) ; précédente = (0, 0) ; pressed = false
    -> pointermove : courante = position du dernier événement
    -> pointerdown (bouton 0) : courante = précédente = position d'appui ; pressed = true
    -> frame rendue : les shaders voient courante/précédente ; puis précédente = courante
    -> pointerup/cancel/leave avec bouton 0 : pressed = false
```

Sources : `Pointer.ts:15-64`, `Engine.ts:294-315`, `Engine.ts:319-328`.

**Interprétation.** Il n'existe pas d'état « le pointeur est présent / survole ». Après que le curseur a quitté le canvas, la dernière position reste la valeur de l'uniform, et le `(0, 0)` initial est indiscernable d'un vrai survol au centre.

> **Leçon d'architecture : un état « absent » doit exister.** Utiliser `(0, 0)` comme valeur neutre est un piège classique : une donnée valide et une donnée absente se ressemblent. La pratique courante est de rendre l'absence explicite, par exemple avec un champ `present: boolean` (ou, en TypeScript, `position: Point2D | null`). Plus généralement : si une valeur peut légitimement valoir « rien », évite de la représenter par une valeur qui peut aussi être « quelque chose ». On appelle cela éviter les valeurs sentinelles ambiguës.

> **Leçon d'architecture : choisir une unité interne et s'y tenir.** Glaze garde les coordonnées de scène comme unique convention d'entrée (centrées, y vers le haut, isotropes) et laisse chaque shader convertir. C'est cohérent, mais la conversion scène → UV est recopiée à la main dans plusieurs shaders (voir S6 : une copie est fausse en portrait). Quand une formule est dupliquée, un bug se corrige à un seul endroit… sauf dans les copies. Un helper GLSL partagé (ou un uniform dérivé comme `uPointerUv`) supprime cette classe de bugs.

## 5. Pièges, limites et défauts

La gravité est une interprétation proposée de l'impact sur les consommateurs, pas une déclaration d'intention de l'auteur. Chaque défaut est suivi, dans ce document, d'une **piste de correction** et d'une **leçon d'architecture** qui ne font pas partie de l'audit original.

### S1 — Moyenne : les événements terminaux du pointeur utilisent un filtre sur le bouton gauche et aucune identité de pointeur

**Vérifié dans le code.** `pointercancel` et `pointerleave` sont routés vers le même ensemble de handlers que `pointerup` (`InputManager.ts:53-60`). Le handler de relâchement du pointeur rejette tout événement dont `button` n'est pas `0` et ne prend aucun identifiant de pointeur (`Engine.ts:309-314`). Le dessin n'a pas de capture du pointeur, contrairement au déplacement (`Engine.ts:217-232`, `Engine.ts:294-315`).

**Vérifié dans le code.** L'objet `Pointer` stocké est externe à l'Engine. La libération (`dispose`) détache les écouteurs mais ne réinitialise ni `pressed`, ni la position, ni la position précédente (`Engine.ts:268-283`, `Pointer.ts:15-18`).

**Interprétation — défaut certain de politique de relâchement.** Les événements du navigateur qui ne correspondent pas à un changement de bouton portent conventionnellement `button = -1`. Un glissement annulé ou terminé en quittant le canvas peut donc laisser `uPointerPressed = 1` et continuer à peindre sur un segment périmé. Même quand un relâchement survient, sortir du canvas sans capture peut faire manquer les mouvements ou le relâchement suivants. Un pointeur persistant passé à un Engine de remplacement peut donc démarrer déjà appuyé. C'est surtout gênant pour l'annulation tactile ou au stylet.

> **Leçon d'architecture : toute action qui commence doit avoir une fin garantie.** Un appui (`press`) ouvre un état ; il faut donc penser à _toutes_ les façons de le fermer : relâchement normal, annulation, sortie du canvas, perte de focus, destruction du composant. En pratique, ce sont les chemins « malheureux » qui causent les bugs d'état collés. Règle utile : pour chaque `start()` écris la liste des événements qui doivent appeler `stop()`, et teste chacun. Piste de correction : ne conditionne pas le relâchement à `button` pour `pointercancel`/`pointerleave` (ni pour `pointerup` si tu suis un `pointerId` actif), appelle `setPointerCapture` à l'appui comme pour le déplacement, et fais en sorte que `dispose()` remette `pressed` à faux.

### S2 — Moyenne : l'état partagé du pointeur n'est pas lié à un identifiant de pointeur ni au pointeur principal

**Vérifié dans le code.** Chaque `pointermove` met à jour la même position partagée, et chaque `pointerdown` avec le bouton `0` appelle `press`, sans vérification de `pointerId` ni de `isPrimary` (`Engine.ts:294-315`). Le déplacement suit un identifiant de pointeur, mais un autre appui sur le bon bouton le remplace et pose une nouvelle capture sans relâcher l'ancienne (`Engine.ts:217-232`). Aucun arbitrage n'existe entre un appui de dessin et un appui de déplacement sur le même bouton (`InputManager.ts:9-11`).

**Interprétation — défaut en usage multi-pointeur, limite si le mode souris seule est voulu.** Un second contact tactile ou un second périphérique peut déplacer un trait, relâcher l'appui d'un autre contact ou voler la capture du déplacement. Si le contrat actuel est « un seul pointeur / souris uniquement », il faudrait le documenter ; sinon il manque une politique de pointeur principal / identifiant actif.

> **Leçon d'architecture : rendre les hypothèses explicites.** Le code suppose en silence « il n'y a qu'un pointeur ». Une hypothèse silencieuse est une dette : elle casse le jour où elle devient fausse (un écran tactile, une tablette) et personne ne sait pourquoi. Deux bonnes réponses existent : soit tu la **documentes et la fais respecter** (ignorer tout événement où `isPrimary` est faux), soit tu la **supprimes** en suivant un `activePointerId`. Dans les deux cas, écris-la en commentaire d'en-tête de la classe.

### S3 — Moyenne : les coordonnées de scène stockées deviennent périmées après un changement de mise en page sans nouvel événement de pointeur

**Vérifié dans le code.** Les coordonnées de scène ne sont écrites que sur pointer down/move (`Engine.ts:294-315`). `resize()` ne modifie que le drawing buffer et ne recalcule pas les coordonnées stockées du pointeur (`Engine.ts:143-150`). Il n'y a aucun écouteur de défilement (`InputManager.ts:53-60`).

**Vérifié dans le code.** L'événement suivant utilise le rectangle à jour, donc un simple « défiler puis bouger » est correct (`Engine.ts:34-36`).

**Interprétation — défaut certain de synchronisation d'état pour un rendu piloté par le survol.** Après un redimensionnement ou un déplacement du canvas sous un curseur immobile, les frames suivantes peuvent combiner la nouvelle correspondance `uResolution`/monde avec une ancienne position de scène, jusqu'à l'arrivée d'un nouvel événement de pointeur. Ce n'est pas une erreur de conversion DPR : c'est l'absence d'invalidation ou de reprojection de l'état stocké du pointeur.

> **Leçon d'architecture : stocker la donnée source, dériver le reste.** Tu stockes une position _déjà convertie_ en coordonnées de scène. Dès que la conversion dépend d'autre chose (la taille du canvas), la valeur stockée peut devenir fausse sans que personne ne la modifie. Alternative : stocker la position brute (coordonnées client ou locales + le rectangle) et convertir au moment de la lecture, ou recalculer au `resize()`. Principe général : une donnée dérivée qui est mise en cache doit avoir une règle d'invalidation. Sinon, ne la mets pas en cache.

### S4 — Moyenne : les contrôles de vue peuvent modifier une vue différente de celle qui est rendue

**Vérifié dans le code.** L'Engine ne capture et n'écoute que la `view` de son constructeur (`Engine.ts:107-110`, `Engine.ts:285-292`, `Engine.ts:335-357`). `bindViewControls(view)` modifie la vue passée en argument (`Engine.ts:180-266`). `CameraControls` préfère une prop `view` explicite à la vue du provider (`packages/glaze/src/react/CameraControls.tsx:42-56`), et son test prouve que la vue du provider reste inchangée dans ce cas (`CameraControls.test.tsx:83-106`).

**Interprétation.** Avec une surcharge différente et aucun autre abonnement, l'interaction ne change ni `uViewCenter`/`uViewZoom`, ni la planification : le contrôle a l'air vivant alors que la scène rendue reste statique. Aucun site d'appel externe de production n'utilise la surcharge actuellement.

> **Leçon d'architecture : une source de vérité unique.** Deux chemins différents désignent « la vue » (celle du constructeur et celle passée à `bindViewControls`). Quand une même notion peut être fournie à deux endroits, des incohérences apparaissent. Deux solutions : (a) supprimer la possibilité de passer une autre vue à `bindViewControls` (il utilise celle de l'Engine), ou (b) faire en sorte que `bindViewControls` déclenche toujours l'invalidation du scheduler. Règle : si deux paramètres peuvent désigner la même chose, supprime-en un ou valide qu'ils sont égaux.

### S5 — Moyenne : `View` valide le zoom initial mais pas `maxZoom`

**Vérifié dans le code.** Le constructeur rejette un zoom initial nul, négatif ou non fini (`View.ts:21-23`). `maxZoom` est stocké tel quel et vaut par défaut l'infini positif, sans validation de finitude ni de positivité (`View.ts:29`). `zoomAt` calcule :

```text
nextZoom = min(currentZoom * factor, maxZoom)
```

et l'affecte dès qu'il diffère de `currentZoom` (`View.ts:57-75`).

**Interprétation — défaut certain d'invariant.** Un `maxZoom` de `0`, négatif ou `NaN` peut transformer une paire zoom/centre valide en valeurs nulles, négatives ou `NaN` au premier zoom. Cela viole la convention de caméra à zoom positif et peut propager des uniforms `uViewZoom`/`uViewCenter` invalides. Aucun test ne couvre un `maxZoom` invalide.

> **Leçon d'architecture : protéger les invariants à l'entrée de l'objet.** Un invariant est une règle qui doit toujours être vraie (« le zoom est fini et > 0 »). La méthode la plus robuste consiste à valider _à chaque point d'entrée_ de l'objet : constructeur, options, setters. Ici, la validation existe pour une option et manque pour l'autre. Piste de correction : une petite fonction privée `assertPositiveFinite(value, name)` utilisée pour `zoom` et `maxZoom` (et `maxZoom >= zoom`), qui lève une erreur claire dans le constructeur. Une erreur immédiate et lisible coûte moins cher qu'un `NaN` qui se propage jusqu'au shader.

### S6 — Moyenne : la conversion scène → UV de l'Equalizer ne vaut que pour le paysage

**Vérifié dans le code.** Le shader Equalizer calcule :

```glsl
float aspect = uResolution.x / uResolution.y;
vec2 pointer = (uPointerPosition / aspect) * 0.5 + 0.5;
```

et utilise `pointer.x` à la fois pour la colonne mise en évidence et pour la ligne verticale (`packages/art-canvas/src/experiments/equalizer/fragment.glsl:49-57`, `fragment.glsl:71-74`).

**Vérifié dans le code.** La conversion correcte à origine en bas ne divise que la coordonnée de scène de l'axe le plus grand : en paysage elle divise x par l'aspect ; en portrait, x ne doit pas être divisé (section 4.3).

**Interprétation — défaut certain du consommateur.** En paysage, `pointer.x` est correct mais `pointer.y` serait faux ; il n'est pas utilisé. En portrait, la colonne et la ligne affichées pour le pointeur sont fausses horizontalement. Le `clamp` sur la colonne masque certains cas hors plage mais ne corrige pas la ligne. C'est un défaut du consommateur Equalizer, pas la preuve d'une mauvaise convention du cœur pour `uPointerPosition`.

> **Leçon d'architecture : ne copie-colle pas une formule fragile.** Cette conversion apparaît à plusieurs endroits sous des formes légèrement différentes. Piste de correction concrète : un fichier GLSL partagé (par exemple `sceneToUv.glsl`) exposant `vec2 sceneToUv(vec2 scene, vec2 resolution)` qui utilise `min(resolution.x, resolution.y)`. Chaque shader l'inclut au lieu de réécrire la formule. Tu y gagnes aussi un point unique à tester. Autre option : fournir un uniform `uPointerUv` calculé côté JavaScript. Choisis selon qui doit porter la complexité : le shader (flexible, mais duplication) ou le cœur (centralisé, mais plus d'API publique).

### S7 — Faible : le détachement ou la libération ne relâche pas la capture de déplacement active

**Vérifié dans le code.** La capture du déplacement est posée à l'appui et relâchée seulement par un événement fusionné up/cancel/leave ultérieur avec l'identifiant de pointeur actif (`Engine.ts:217-257`). La fermeture de détachement et `InputManager.dispose()` retirent abonnements et écouteurs sans étape de relâchement de capture (`Engine.ts:261-265`, `InputManager.ts:108-115`).

**Vérifié dans le code.** Il n'y a pas non plus d'écouteur `lostpointercapture` (`InputManager.ts:53-60`).

**Interprétation.** Démonter les contrôles ou l'Engine pendant un déplacement actif peut laisser la capture du navigateur en place jusqu'à ce que la plateforme la libère, et une capture perdue peut laisser l'identifiant de pointeur interne « armé ». La fréquence est faible, mais c'est un manque de nettoyage du cycle de vie, pas un comportement voulu.

> **Leçon d'architecture : tout ce qui s'acquiert se libère.** Capture de pointeur, écouteur, timer, abonnement, ressource GPU : chaque acquisition doit avoir sa libération prévue dans `dispose()`/le cleanup. Un truc simple : dans la fonction qui acquiert, retourne tout de suite la fonction qui libère (c'est exactement le style `subscribe → unsubscribe` que tu utilises déjà), et fais en sorte que ce cleanup couvre aussi l'état « en cours » (relâcher la capture si `activePointerId !== null`).

### S8 — Faible : cas limites du facteur de zoom et de la granularité de la molette

**Vérifié dans le code.** `CameraControls` documente `zoomFactor > 1`, mais aucun code ne le valide (`CameraControls.tsx:29-32`, `Engine.ts:185-213`). `View.zoomAt` rejette en silence les facteurs `<= 0`, non finis ou exactement égaux à `1` (`View.ts:57-64`). Un facteur dans `(0, 1)` est accepté et inverse le sens de la molette.

**Vérifié dans le code.** Chaque événement de molette non nul contribue à un pas fondé sur le signe ; l'amplitude de `deltaY` et `deltaMode` sont ignorés (`Engine.ts:198-213`).

**Interprétation.** Une configuration invalide échoue en silence au lieu de bruyamment, et les périphériques de molette haute résolution ou bidimensionnels produisent un pas par événement quelle que soit la distance physique. C'est une limite de validation/configuration et de « sensation » d'entrée, pas un défaut de justesse des coordonnées.

> **Leçon d'architecture : échouer tôt et fort.** Une erreur silencieuse (« on ignore la valeur incorrecte ») est plus dure à déboguer qu'une exception claire. Valide les options à la frontière de l'API publique (ici dans `bindViewControls`) et lève une erreur qui nomme le paramètre fautif. Pour la molette, considère `Math.exp(-deltaY * k)` (zoom proportionnel à l'amplitude) en normalisant selon `deltaMode`, comme le font beaucoup de bibliothèques de cartes.

### S9 — Moyenne : les changements de DPR seuls n'ont pas de déclencheur dédié d'entrée ou de rendu

**Vérifié dans le code.** Le DPR n'est lu qu'à la construction et dans `resize()` ; le cœur n'installe aucun écouteur de DPR/media-query, et React observe la taille de l'élément (`Engine.ts:38-50`, `GlazeCanvas.tsx:58-62`).

**Interprétation — limite au niveau de l'Engine, pertinente ici.** Déplacer une fenêtre entre deux écrans peut laisser `uResolution` périmée si le navigateur ne déclenche aucun événement de l'observateur de taille. Un appel public à `resize()` la répare. Les coordonnées de scène du pointeur sont indépendantes du DPR : cela ne corrompt donc pas directement leur sens ; cela affecte l'échelle physique utilisée par les conversions scène/UV des shaders.

> **Leçon d'architecture : repérer les dépendances cachées.** `uResolution` dépend de deux choses (taille CSS _et_ DPR), mais un seul des deux est observé. Pour chaque valeur dérivée, liste ses sources et vérifie que chacune a un mécanisme de notification. Pour le DPR, une technique connue consiste à écouter ``matchMedia(`(resolution: ${dpr}dppx)`)`` et à se réabonner à chaque changement.

### S10 — Moyenne : la recréation du provider peut réinitialiser l'état par défaut du pointeur et de la caméra chez de vrais consommateurs

**Vérifié dans le code.** `GlazeProvider` crée tous les contrôleurs par défaut non spécifiés dans un seul `memo` dont les dépendances incluent chaque surcharge (`packages/glaze/src/react/GlazeProvider.tsx:17-27`). `GlazeCanvas` recrée l'Engine dès que l'identité d'un contrôleur change (`GlazeCanvas.tsx:65-70`).

**Vérifié dans le code.** Equalizer construit un nouvel objet `Uniforms` à chaque rendu de paramètre et laisse vue/pointeur par défaut (`packages/art-canvas/src/experiments/equalizer/Experiment.tsx:11-19`) ; Shader Drawing construit un nouvel objet `Uniforms` et laisse la vue par défaut (`packages/art-canvas/src/experiments/shader-drawing/Experiment.tsx:29-42`).

**Interprétation — défaut d'intégration relevant de la façade React.** Une mise à jour de curseur (slider) dans ces consommateurs peut créer un `Pointer`/`View` neuf par défaut, réinitialiser l'historique de position précédente et l'état de la caméra, puis recréer l'Engine. C'est une preuve inter-domaines, pas un défaut de `Pointer` ou de `View` eux-mêmes.

> **Leçon d'architecture : stabilité des identités en React.** Un objet recréé à chaque rendu a une nouvelle identité ; tout ce qui en dépend (memo, effet) se réinitialise. Conséquence typique : on met un objet dans le tableau de dépendances d'un `useMemo`/`useEffect` et tout est reconstruit. Deux remèdes : (a) créer l'objet une seule fois (`useState(() => new Uniforms())` ou `useRef`) et le _mettre à jour_ au lieu de le recréer, (b) séparer l'état de longue durée (caméra, pointeur) des paramètres qui changent souvent (valeurs de sliders), pour qu'ils ne partagent pas le même cycle de vie.

### Limites de conception et non-défauts

**Vérifié dans le code.** Les comportements suivants sont voulus ou actuellement documentés ; ils ne sont pas des défauts établis :

- `uPointerPosition` est en coordonnées de scène, pas en UV ni en pixels façon Shadertoy (`coordinates.ts:3-18`, `Engine.ts:66-73`).
- L'adaptateur Shadertoy n'implémente pas `iMouse` ; son enveloppe ne déclare que les uniforms de temps, de résolution et de frame, et sa note de périmètre dit que `iMouse` n'est pas implémenté (`packages/glaze/src/core/shadertoy/wrap.ts:10-28`, `packages/glaze/docs/notes/shadertoy-reference.md:53-58`).
- Plusieurs événements de pointeur avant une frame sont fusionnés ; les points intermédiaires du tracé ne sont pas conservés (`FrameScheduler.ts:90-115`, `Pointer.ts:58-64`).
- Un canvas de taille nulle envoie une position de pointeur vers l'origine de la scène au lieu de signaler une erreur (`coordinates.ts:8-18`).
- Le pointeur initial `(0,0)` est un centre neutre, pas un marqueur d'absence de pointeur (`Pointer.ts:4`, `Pointer.ts:15-19`).

**Interprétation.** L'enquête d'origine sur le décalage de colonne de `uPointerPosition` reflète une conversion scène → UV manquante dans un shader, pas une multiplication d'aspect cachée dans le chemin de l'uniform. Garder la convention de scène et corriger les conversions des shaders est cohérent avec le code et les tests actuels.

## 6. Usages exhaustifs dans les autres packages

### 6.1 Imports directs du cœur depuis l'extérieur

**Vérifié dans le code.** Une recherche d'imports sur tout le dépôt a trouvé exactement deux imports directs de ce domaine hors de `packages/glaze` :

1. Fracture naïf importe `View` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:1`) et le fournit au provider (`Experiment.tsx:13-27`).
2. Fracture avec perturbation importe `View` (`packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:2`), configure `maxZoom` pour la sécurité en float32 (`Experiment.tsx:18-30`), le réinitialise (`Experiment.tsx:33-36`) et s'y abonne pour réancrer l'orbite (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:60-114`).

Aucun import direct externe de `InputManager`, `Pointer` ou `coordinates` n'a été trouvé. `InputManager` et les helpers de coordonnées sont consommés par l'Engine en interne et par les tests/exports publics (`Engine.ts:1-12`, `publicExports.test.ts:3-17`).

### 6.2 Toutes les compositions de canvas externes

**Vérifié dans le code.** Une prop de contrôleur omise du provider produit un nouvel objet par défaut ; une instance explicite est partagée, et `null` désactive la vue/le pointeur (`GlazeProvider.tsx:17-27`). Les neuf compositions externes `GlazeProvider`/`GlazeCanvas` et leur dépendance à ce domaine :

| Package / expérience                    | Implication pointeur / vue                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Automa                                  | Vue et pointeur par défaut, plus `CameraControls` (`packages/automa/src/Experiment.tsx:68-75`). Le pinceau convertit pointeur et pointeur précédent en coordonnées monde/cellule (`packages/automa/src/shaders/brush.glsl:9-13`, `brush.glsl:29-38`). L'affichage et la grille reconstruisent scène/monde à partir de `uResolution`, `uViewCenter` et `uViewZoom` (`display.glsl:13-17`, `grid.glsl:27-32`). |
| Fracture — Mandelbrot naïf              | `View` personnalisée, pointeur et horloge désactivés, `CameraControls` (`Experiment.tsx:13-27`). Le shader transforme la scène en `c` de Mandelbrot avec `uViewCenter + scene / uViewZoom` (`fragment.glsl:10-13`).                                                                                                                                                                                          |
| Fracture — Mandelbrot avec perturbation | `View` personnalisée bornée, pointeur et horloge désactivés, `CameraControls` (`Experiment.tsx:22-50`). Le shader utilise la même correspondance scène/monde (`fragment.glsl:28-34`).                                                                                                                                                                                                                        |
| Art Canvas — Cobweb                     | Pointeur et vue explicitement désactivés (`cobweb/Experiment.tsx:16`) ; pas de CameraControls.                                                                                                                                                                                                                                                                                                               |
| Art Canvas — Guilloché                  | Pointeur et vue explicitement désactivés (`guilloche/Experiment.tsx:44`) ; pas de CameraControls.                                                                                                                                                                                                                                                                                                            |
| Art Canvas — Folded Space               | Pointeur et vue explicitement désactivés (`folded-space/Experiment.tsx:15`) ; pas de CameraControls.                                                                                                                                                                                                                                                                                                         |
| Art Canvas — Equalizer                  | Pointeur par défaut, horloge nulle, pas de vue explicite (`equalizer/Experiment.tsx:18`). Le shader est le seul consommateur externe direct de `uPointerPosition` (`equalizer/fragment.glsl:7`, `fragment.glsl:49-57`). L'interface s'abonne à `Pointer.position` (`equalizer/Controls.tsx:19-20`, `Controls.tsx:48-50`).                                                                                    |
| Art Canvas — Shader Drawing             | Vue par défaut, pointeur désactivé, `CameraControls` (`shader-drawing/Experiment.tsx:40-50`). Le shader transforme scène en monde (`shader-drawing/fragment.glsl:27-32`).                                                                                                                                                                                                                                    |
| Randomart UI                            | Vue et pointeur par défaut créés par le provider, mais aucun `CameraControls` installé, et l'adaptateur Shadertoy ne consomme que les valeurs de temps/résolution/frame (`packages/randomart-ui/src/Experiment.tsx:11-18`, `components/Scene.tsx:46-65`, `packages/glaze/src/core/shadertoy/adapter.ts:105-116`).                                                                                            |

(Chemins abrégés : ils partent de `packages/art-canvas/src/experiments/`, `packages/fracture/src/experiments/mandelbroot-*/` ou `packages/automa/src/` selon la ligne.)

### 6.3 Shaders dont le comportement dépend de ces sémantiques

**Vérifié dans le code.** Ces shaders reproduisent la convention de scène à partir de la résolution physique et dépendent donc de `uResolution`, `uViewCenter`, `uViewZoom` et/ou des uniforms du pointeur :

- Affichage Conway : `packages/glaze/src/scenarios/conway/display.glsl:12-17`.
- Grille Conway : `scenarios/conway/grid.glsl:25-28`.
- Pinceau Conway : le pointeur et le pointeur précédent sont transformés avec la vue courante (`scenarios/conway/brush.glsl:33-40`).
- Scénario Fractal : `scenarios/fractal/Scene.tsx:15-18`.
- Automa affichage/grille/pinceau : `packages/automa/src/shaders/display.glsl:13-17`, `grid.glsl:27-32`, `brush.glsl:29-38`.
- Fracture naïf et avec perturbation : `fragment.glsl:10-13`, `fragment.glsl:28-34`.
- Shader Drawing : `fragment.glsl:27-32`.
- SpeedLab reconstruit la scène mais désactive volontairement les contrôleurs de pointeur/vue (`scenarios/speedlab/Scene.tsx:46-48`, `scenarios/speedlab/Scenario.tsx:18-23`).

**Interprétation.** Changer la normalisation de la scène, la direction y du pointeur ou la correspondance de la vue demanderait des changements coordonnés dans tous ces shaders et leurs tests. L'Equalizer dépend en plus de sa propre conversion réservée au paysage.

> **Leçon d'architecture : mesurer le rayon d'impact avant de changer une convention.** Cette liste est précieuse : elle te dit exactement ce qui casse si tu modifies la convention de scène. Réflexe à garder : avant de toucher à une décision structurante (système de coordonnées, format d'un uniform, nom d'une API), cherche tous ses consommateurs. Plus la liste est courte, plus le changement est peu coûteux. Observe aussi que la même formule `uViewCenter + scene / uViewZoom` est répétée dans au moins sept shaders : c'est un signal fort qu'un include GLSL partagé vaut la peine.

## 7. Tests et couverture manquante

### 7.1 Couverture directe existante

**Vérifié dans le code.**

- `InputManager` distribue les six types d'événements DOM, cesse de distribuer après le désabonnement de la molette et se détache à `dispose` (`packages/glaze/src/core/input/InputManager.test.ts:13-58`).
- Les tests de `Pointer` couvrent l'état initial neutre, la copie défensive, la conservation de la position précédente via `endFrame`, l'alignement à l'appui, le relâchement idempotent, la déduplication de `move` et le désabonnement (`packages/glaze/src/core/pointer/Pointer.test.ts:6-62`).
- Les tests de coordonnées couvrent le centrage et la direction y en paysage, le viewport de taille nulle, les décalages de rectangle et la conversion de delta, y compris le cas `null` (`coordinates.test.ts:10-38`).
- Les tests de `View` couvrent la validation du zoom initial, l'échelle du déplacement, le zoom au point, le plafonnement par `maxZoom`, la copie au `reset`, la suppression des non-opérations et les abonnements (`View.test.ts:6-73`).
- Les tests de l'Engine couvrent les uniforms de l'instantané DPR, le routage et l'historique du pointeur, la molette et le déplacement par défaut, les contrôles désactivés, le redimensionnement, l'invalidation de la vue et les non-opérations après libération (`Engine.test.ts:94-155`, `157-211`, `213-283`, `285-321`, `323-391`, `393-410`).
- Les tests de `CameraControls` couvrent l'interaction avec la vue du provider, la priorité de la vue explicite et les deux contrôles désactivés (`CameraControls.test.tsx:38-147`).

### 7.2 Couverture manquante

Les chemins suivants ne sont pas directement vérifiés. Ce sont des observations de couverture, pas des affirmations que chaque chemin non testé est défectueux.

- **Événements terminaux du pointeur :** aucun test de l'Engine ne déclenche `pointercancel` ou `pointerleave`, n'utilise une valeur `button` non nulle pour ces événements, ne vérifie l'identité du pointeur, ni l'état après un appui actif suivi d'une libération.
- **Présence / identité du pointeur :** aucun test multi-pointeur, `isPrimary`, relâchement non gauche, appui d'un second contact, ni glissement à gauche hors du canvas sans capture.
- **Cas limites de coordonnées :** aucun test de plage en portrait ou carré, d'événement hors canvas, de cas où les deux dimensions sont nulles, ni d'équivalence pointeur → UV entre paysage et portrait.
- **État périmé :** aucun test montrant qu'un resize ou un scroll laisse une coordonnée de scène stockée inchangée, ni que l'événement suivant la répare.
- **DPR / mise en page :** aucun test de changement de DPR seul avec un rectangle CSS inchangé, ni de mise à jour d'un rectangle transformé/décalé entre deux événements.
- **Validation de `View` :** aucun test de `maxZoom` invalide, de `maxZoom` inférieur au zoom courant, de `setCenter` non fini, de curseur/delta non fini, ni de dépassement par le haut ou le bas.
- **Cycle de vie de la caméra :** aucun test de relâchement du déplacement sur cancel/leave, de relâchement de capture au détachement/libération en plein glissement, de `panButton` personnalisé, de configuration avec un seul contrôle, de `zoomFactor` invalide, de `deltaMode`/amplitude de la molette, ni d'invalidation quand la vue liée diffère de celle du constructeur.
- **Historique de frame :** aucun test avec plusieurs mouvements entre frames, sans mouvement entre frames, avec un rendu échoué avant `endFrame`, ni avec un `Pointer.move()` programmatique hors de `[-1, 1]` après normalisation manuelle.
- **Comportement réel de la plateforme :** la capture du pointeur, les valeurs `button` d'annulation du navigateur, les gestes tactiles et l'alignement visuel après resize/scroll nécessitent une validation en navigateur ; les suites actuelles utilisent jsdom et des mocks (`InputManager.test.ts:1`, `Engine.test.ts:30-52`).

> **Leçon d'architecture : tester les chemins malheureux, pas seulement le chemin heureux.** Regarde la liste ci-dessus : la quasi-totalité du « manquant » concerne l'annulation, les valeurs invalides, les cas limites et le nettoyage. Or ce sont précisément ces chemins qui portent les défauts S1 à S9. Une habitude utile : pour chaque fonction, écris trois tests : un cas normal, un cas limite (zéro, vide, très grand) et un cas d'échec (valeur invalide, événement inattendu).

> **Leçon d'architecture : choisir le bon niveau de test.** Les fonctions pures (`screenToScene`, `View.zoomAt`) se testent sans rien simuler : ce sont tes tests les plus rentables, ajoute-y portrait, carré, zéro et `NaN`. Pour ce que jsdom ne sait pas simuler (capture de pointeur, annulation tactile réelle), un petit test de bout en bout dans un vrai navigateur (Playwright, par exemple) est plus fiable que des mocks sophistiqués. Un mock qui reproduit ta compréhension du navigateur ne détecte pas une compréhension erronée.

## 8. Propositions pour le glossaire

Le glossaire racine définit déjà Pointer, Previous position, View et Frame environment (`docs/GLOSSARY.md:119-135`). Les ajouts ou précisions suivants lèveraient les ambiguïtés trouvées ici :

- **Coordonnées de scène** : coordonnées centrées, y vers le haut, normalisées pour que `[-1, 1]` couvre le plus petit côté CSS du canvas ; ni UV, ni pixels du drawing buffer.
- **Coordonnées locales au canvas** : position relative au coin haut-gauche du rectangle du canvas, en pixels CSS.
- **Coordonnées client** : coordonnées du viewport du navigateur portées par les événements DOM de pointeur/molette.
- **Résolution du drawing buffer** : `canvas.width`/`canvas.height` physiques après arrondi par le DPR ; le sens de `uResolution`.
- **Conversion scène → UV** : conversion côté shader des coordonnées de scène vers un UV à origine en bas, avec `min(uResolution.x, uResolution.y)`.
- **Coordonnées monde** : unités de l'expérience obtenues par `uViewCenter + scene / uViewZoom` ; non produites automatiquement par `View`.
- **Historique de frame du pointeur** : la paire d'un segment `(previousPosition, position)` remise à jour après chaque frame rendue avec succès.
- **Capture du pointeur** : liaison du navigateur qui garde les événements de déplacement dirigés vers le canvas ; actuellement utilisée pour le déplacement mais pas pour le dessin.
- **Caméra à rendu à la demande** : le contrat selon lequel une mutation de la vue du constructeur invalide le scheduler, alors qu'une vue liée uniquement aux contrôles peut ne pas le faire.

## 9. Questions réservées à l'auteur

Ces questions n'ont pas de réponse dans le code : c'est à toi de trancher. Y répondre, même par écrit dans un commentaire, est un bon exercice de conception.

1. Ce domaine est-il volontairement limité à la souris / à un seul pointeur ? Sinon, quelles politiques souhaites-tu pour le pointeur principal, l'identifiant de pointeur et le multi-touch ?
2. `pointercancel`/`pointerleave` devraient-ils relâcher le bouton gauche quel que soit `event.button`, et le dessin devrait-il utiliser la capture du pointeur comme le déplacement ?
3. Un resize ou un scroll devrait-il reprojeter la position stockée du pointeur, ou « dernier événement jusqu'au suivant » est-il le contrat de survol voulu ?
4. Faut-il un état « pointeur absent / en survol », ou le centre neutre `(0, 0)` est-il intentionnel avant et après la présence du pointeur ?
5. `View` devrait-elle valider `maxZoom` et les mutations numériques ultérieures aussi strictement que le zoom initial, et `zoomFactor` devrait-il être validé à la frontière de la liaison ?
6. Une surcharge de vue de `CameraControls` différente de la vue rendue par le provider est-elle une fonctionnalité supportée (état auxiliaire) ?
7. La molette devrait-elle tenir compte de l'amplitude et de `deltaMode`, ou un pas par événement non nul est-il l'interaction voulue ?
8. La conversion de l'Equalizer, réservée au paysage, est-elle prévue pour correction, et un helper GLSL partagé scène → UV ou un `uPointerUv` serait-il préférable ?
9. La libération de l'Engine devrait-elle relâcher l'état appuyé du pointeur et la capture active, ou les contrôleurs relèvent-ils entièrement du propriétaire externe ?

## 10. Vérifications inter-domaines

- **Réconciliation avec `uPointerPosition.md` :** son chemin complet DOM → scène → uniform, la convention de scène centrée à y vers le haut, les plages en paysage, l'indépendance vis-à-vis du DPR, l'absence de lissage et le principe de « frame rendue précédente » sont confirmés par les sources actuelles citées plus haut. Son affirmation qu'aucune multiplication d'aspect n'est ajoutée plus tard est confirmée par le chemin d'envoi direct via `uniform2f`. Son avertissement sur l'Equalizer en portrait est confirmé comme un vrai défaut du consommateur. Sa conclusion que l'uniform du cœur est une convention voulue et cohérente est appuyée par la JSDoc explicite et les tests ; que la motivation isotrope ait été une décision de conception explicite reste une interprétation que seul l'auteur peut confirmer.
- **Engine :** une exception pendant `frameUniforms`, le rendu du pipeline ou un écouteur de frame fait sauter `pointer.endFrame()` pour cette frame, car il n'est appelé qu'après un `runtime.render()` réussi (`Engine.ts:319-333`). Le défaut d'exception de frame relevé par l'audit de l'Engine affecte donc aussi l'historique du pointeur.
- **React :** le remplacement de l'identité des provider/contrôleurs peut recréer des objets View/Pointer par défaut, comme décrit en S10. Ce problème côté React doit être réconcilié avec l'audit de la façade React plutôt que corrigé comme un bug de `Pointer`/`View`.
- **Pipeline :** les dimensions d'une cible hors écran diffèrent de `uResolution` (`PipelineRuntime.ts:743-753`). Le pinceau d'Automa utilise volontairement l'échelle physique dérivée du canvas pour convertir les coordonnées monde du pointeur en cellules d'état (`automa/src/shaders/brush.glsl:29-34`) ; les shaders hors écran génériques ne doivent pas supposer que `uResolution` est la taille de la cible active.
- **Shadertoy :** il n'existe actuellement aucun chemin de compatibilité `iMouse` à préserver (`wrap.ts:10-28`, `docs/notes/shadertoy-reference.md:53-58`).
- **Temps :** les changements de pointeur invalident un scheduler endormi ; plusieurs changements avant une animation frame sont fusionnés, et une horloge active continue de rendre même sans entrée (`FrameScheduler.ts:90-115`).

## 11. Déclaration d'achèvement et défauts principaux vérifiés

Ce rapport est complet et autonome pour le domaine assigné. Tous les fichiers et plages de lignes cités ont été vérifiés par rapport à l'arbre de travail courant ; aucune commande de test, de build, de navigateur ou de GPU n'a été exécutée, et `uPointerPosition.md` n'a pas été modifié.

Les principaux constats vérifiés sont :

1. **Moyenne — S1 :** le relâchement sur cancel/leave dépend de `button === 0`, le dessin n'a pas de capture et la libération ne réinitialise pas l'état externe du pointeur.
2. **Moyenne — S2 :** l'état partagé du pointeur et du déplacement n'a pas de politique d'identifiant de pointeur ni de pointeur principal.
3. **Moyenne — S3 :** les coordonnées de scène stockées ne sont pas réparées après un resize ou un scroll sans nouvel événement de pointeur.
4. **Moyenne — S4 :** les contrôles de vue peuvent modifier une vue autre que celle rendue par l'Engine.
5. **Moyenne — S5 :** `View.maxZoom` n'est pas validé et peut corrompre l'état du zoom et du centre.
6. **Moyenne — S6 :** la conversion pointeur → UV de l'Equalizer est incorrecte en portrait.
7. **Faible — S7 :** le détachement ou la libération peut laisser une capture de déplacement active.
8. **Faible — S8 :** une configuration invalide du facteur de zoom est acceptée ou neutralisée en silence, et la molette n'a qu'une granularité de signe.
9. **Moyenne — S9/S10 :** les changements de DPR seuls et la recréation du provider React peuvent laisser une résolution ou un état de caméra/entrée périmé ; ce sont deux limites de cycle de vie inter-domaines.

## Annexe : principes d'architecture à retenir et parcours d'amélioration

Cette annexe est un ajout : elle ne fait pas partie de l'audit original.

### Ce que cet audit fait bien, et ses limites

Ton intuition est juste : c'est un bon audit, et il vaut la peine de le garder comme modèle. Quatre qualités à imiter pour tes propres documents :

- Il sépare strictement ce qui est vérifié de ce qui est interprété, ce qui évite de confondre un fait et une opinion.
- Chaque affirmation renvoie à un fichier et à des lignes précis, donc tu peux tout contrôler.
- Il distingue les défauts des limites de conception volontaires, ce qui t'évite de « corriger » un choix assumé.
- Il se termine par des questions qui n'ont de réponse que chez l'auteur, c'est-à-dire des décisions qui t'appartiennent.

Ses limites, pour garder le recul : il est statique (rien n'a été exécuté), la gravité est une estimation, et plusieurs « défauts certains » sont des interprétations, pas des bugs reproduits. Traite-le comme une carte à vérifier, pas comme un jugement.

### Dix principes tirés des défauts

| Principe                                     | Défaut illustré | Question à te poser                                                             |
| -------------------------------------------- | --------------- | ------------------------------------------------------------------------------- |
| Toute action qui commence a une fin garantie | S1, S7          | Quels événements ferment cet état, y compris les mauvais cas ?                  |
| Rends tes hypothèses explicites              | S2              | Qu'est-ce que je suppose sans l'avoir écrit (un seul pointeur, une seule vue) ? |
| Stocke la donnée source, dérive le reste     | S3              | Cette valeur en cache peut-elle devenir fausse sans que je la modifie ?         |
| Une seule source de vérité                   | S4              | Deux endroits peuvent-ils désigner la même chose ?                              |
| Protège les invariants à l'entrée            | S5              | Chaque porte d'entrée valide-t-elle les mêmes règles ?                          |
| N'écris pas une formule deux fois            | S6              | Cette logique est-elle copiée ailleurs ?                                        |
| Échoue tôt et fort                           | S8              | Une valeur invalide est-elle signalée ou avalée en silence ?                    |
| Repère les dépendances cachées               | S9              | Cette valeur dérivée observe-t-elle toutes ses sources ?                        |
| Stabilise les identités                      | S10             | Cet objet est-il recréé à chaque rendu sans raison ?                            |
| Distingue « absent » de « neutre »           | 4.6             | Cette valeur par défaut peut-elle être confondue avec une vraie donnée ?        |

### Ordre de correction conseillé

Tu n'as pas besoin de tout corriger, ni dans l'ordre de l'audit. Celui-ci est classé par rapport coût/apprentissage, du plus rentable au plus délicat. Pour chaque ligne, écris d'abord le test qui échoue.

| Ordre | Défaut                                               | Effort         | Ce que tu y apprends                                   |
| ----- | ---------------------------------------------------- | -------------- | ------------------------------------------------------ |
| 1     | S5 : valider `maxZoom`                               | Faible         | Invariants et validation à l'entrée                    |
| 2     | S8 : valider `zoomFactor`                            | Faible         | Échouer tôt, erreurs lisibles                          |
| 3     | S6 : corriger l'Equalizer et extraire un helper GLSL | Faible à moyen | Éliminer la duplication                                |
| 4     | S1 : relâchement du pointeur sur cancel/leave        | Moyen          | Cycle de vie d'un état, événements réels du navigateur |
| 5     | S7 : libérer la capture au détachement               | Faible à moyen | Symétrie acquisition/libération                        |
| 6     | S4 : une seule vue source de vérité                  | Moyen          | Réduire les chemins d'entrée d'une API                 |
| 7     | S10 : stabiliser les objets dans React               | Moyen          | Identités et dépendances d'effets                      |
| 8     | S2 : décider « souris seule » ou `pointerId`         | Moyen à élevé  | Décisions de conception explicites                     |
| 9     | S3 : reprojeter ou dériver la position               | Moyen          | Invalidation de données dérivées                       |
| 10    | S9 : réagir aux changements de DPR                   | Moyen          | Dépendances cachées, `matchMedia`                      |

### Parcours pratique en cinq étapes

1. **Écris les tests qui échouent** pour S5, S8 et S1 (`pointercancel` avec `button = -1`). Un test rouge qui devient vert est la meilleure preuve d'une correction.
2. **Tranche les questions de la section 9** par écrit, dans un fichier `docs/decisions.md` : une ligne par question, avec la date et la raison. C'est un journal de décisions d'architecture, très utile dans six mois.
3. **Réduis ta surface publique** : ne garde en export public que `View`, `CameraControls` et ce que tes expériences utilisent vraiment. Le reste devient interne et librement refondable.
4. **Extrais les doublons** : un `sceneToWorld` et un `sceneToUv` GLSL partagés, utilisés par tous les shaders listés en 6.3.
5. **Un test navigateur** : un seul scénario Playwright qui dessine, sort du canvas et relâche, pour vérifier ce que jsdom ne peut pas simuler.

### Ce qu'il vaut mieux ne pas faire

- Ne cherche pas à gérer le multi-touch complet si tu n'en as pas besoin : documente « souris et stylet, pointeur principal uniquement » et ignore le reste proprement (`isPrimary`). Une limite assumée est meilleure qu'un support à moitié fait.
- Ne refonds pas les trois couches (entrée / état / uniforms) : elles sont saines. Concentre-toi sur les frontières entre elles, où se cachent presque tous les défauts relevés.
- Ne corrige pas tout d'un coup : une correction par commit, chacune avec son test.
