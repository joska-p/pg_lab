# Audit du temps et de la planification des frames dans Glaze

> **Version française, enrichie pour l'apprentissage.**
> Le contenu de l'audit est traduit fidèlement. Les blocs marqués **📘 Note d'architecture** sont des ajouts pédagogiques : ils ne font pas partie de l'audit d'origine. Ils expliquent les principes de conception derrière chaque constat, avec des pistes concrètes. Les chemins de fichiers, noms d'API et identifiants de défauts (T1…T6) sont conservés tels quels.

## Portée et sources

Cet audit couvre tous les fichiers de `packages/glaze/src/core/time/**` :

- `Clock.ts` — la source de temps (`packages/glaze/src/core/time/Clock.ts:1-231`) ;
- `FrameScheduler.ts` — le coordinateur de frames d'animation (`packages/glaze/src/core/time/FrameScheduler.ts:1-150`) ;
- `types.ts` — `FrameInfo` et `FrameSchedulerOptions` (`packages/glaze/src/core/time/types.ts:1-17`) ;
- `Clock.test.ts` (`packages/glaze/src/core/time/Clock.test.ts:1-126`) et `FrameScheduler.test.ts` (`packages/glaze/src/core/time/FrameScheduler.test.ts:1-199`).

Le moteur (engine), React, les scénarios, le FPS et l'adaptateur Shadertoy ne sont couverts que dans la mesure où ils sont nécessaires pour établir le comportement observable de l'horloge et de la planification ; leurs audits complets sont dans [engine.md](./engine.md) et [react-facade.md](./react-facade.md). Il s'agit d'un **audit statique** : le code source et les tests ont été lus, mais aucun test, navigateur ou programme GPU n'a été exécuté. Les numéros de ligne renvoient à l'arbre de travail actuel.

- **Vérifié dans le code** signifie établi directement par le source, un test ou un site d'appel du dépôt.
- **Interprétation** signifie une conséquence, un risque ou un jugement de conception déduit ; ce n'est pas une affirmation sur l'intention de l'auteur.

Le jargon utilisé ci-dessous est expliqué à sa première apparition ; des définitions canoniques sont proposées en section 8.

> **📘 Note d'architecture — Lire un audit**
> Cette distinction « vérifié / interprétation » est une excellente habitude à copier. Dans tes propres revues de code, sépare toujours _ce que le code fait_ (un fait, vérifiable) de _ce que tu en conclus_ (un jugement, discutable). Cela évite les débats stériles : on se met d'accord sur les faits d'abord, on discute des opinions ensuite.

## 1. Objectif, en termes simples

Deux petites classes répondent à la question « quand le canvas dessine-t-il, et de combien la simulation a-t-elle avancé ? »

1. **`Clock`** transforme le temps réel en _temps simulé_ (secondes, multipliées par un facteur de vitesse, pausable) et en _ticks dus_ (pas de simulation discrets, un par intervalle de tick). Elle ne sait rien du rendu ni du GPU ; sa propre JSDoc le dit explicitement (`packages/glaze/src/core/time/Clock.ts:39-42`).
2. **`FrameScheduler`** décide quand une _frame_ (une sortie rendue) est produite. Il possède la boucle `requestAnimationFrame`, un drapeau _dirty_ pour le rendu à la demande, et une `Clock` publique (ou aucune). Sa JSDoc énonce la règle de conception clé : la cadence de présentation est indépendante du taux de ticks — une horloge qui tourne produit une frame à chaque frame d'animation, et les ticks décident seulement combien de fois les passes à cadence « tick » s'exécutent dans cette frame (`packages/glaze/src/core/time/FrameScheduler.ts:8-16`).

Le scheduler est le _seul_ appelant en production de `Clock.advance()` ; `Engine` construit le scheduler et ne transmet rien d'autre lié au temps (`packages/glaze/src/core/engine/Engine.ts:6-8,123-126`).

> **📘 Note d'architecture — Séparer « le modèle » de « la boucle »**
> C'est la meilleure décision de conception de ce module. `Clock` est un _modèle pur_ : on lui donne un instant, il calcule un résultat. Il n'a ni timer, ni `requestAnimationFrame`, ni DOM. `FrameScheduler` est la _coquille impérative_ qui branche ce modèle sur le monde réel (le navigateur). On appelle parfois ça « functional core, imperative shell ». Avantage direct : on peut tester toute la logique du temps avec des nombres, sans navigateur ni vraies attentes (c'est exactement ce que font les tests). Quand tu hésites sur où mettre du code, demande-toi : « est-ce de la _décision_ (calcul) ou de l'_effet_ (parler au monde extérieur) ? » et sépare les deux.

## 2. API publique et exemples réels du dépôt

### 2.1 Surface du package

La table d'exports du package expose tous les modules de temps via `./core/time/*` (`packages/glaze/package.json:14`), et le test de fumée des exports publics importe `Clock` et `FrameScheduler` via les chemins du package (`packages/glaze/src/tests/publicExports.test.ts:9-10,44-45`). `time/types.ts` exporte `FrameInfo` et `FrameSchedulerOptions` ; `Clock.ts` exporte `ClockOptions`, `ClockStep`, `ClockChangeListener` et `Clock` (`packages/glaze/src/core/time/Clock.ts:1-15`). Une ancienne ré-exportation de `ClockStep` depuis `time/types.ts` a été volontairement supprimée (historique git : commit `8d3e9b6`, « stop re-exporting ClockStep from time/types.ts »), donc les consommateurs doivent l'importer depuis `Clock.ts`.

### 2.2 `Clock`

| API                                                                                          | Comportement vérifié                                                                                                                                                                                                         | Exemple réel du dépôt                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new Clock(options?)`                                                                        | `tickIntervalSeconds` (positif, défaut `1/60`), `speed` (non négatif, défaut `1`), `paused` (défaut `false`) ; les valeurs invalides retombent sur une valeur de repli (`packages/glaze/src/core/time/Clock.ts:23-24,54-61`) | Conway et SpeedLab : `new Clock({ tickIntervalSeconds: 1/8 })` (`packages/glaze/src/scenarios/conway/Scenario.tsx:20`, `packages/glaze/src/scenarios/speedlab/Scenario.tsx:19`) ; randomart : `new Clock({ paused: true })` (`packages/randomart-ui/src/Experiment.tsx:11`) ; Automa : `new Clock({ tickIntervalSeconds: 1/8 })` (`packages/automa/src/Experiment.tsx:24`)                        |
| `isPaused`, `speed`, `tickIntervalSeconds`, `elapsedSeconds`, `tickCount`, `hasPendingSteps` | Accesseurs observables (`packages/glaze/src/core/time/Clock.ts:63-90`)                                                                                                                                                       | Les contrôles SpeedLab s'abonnent avec `useSyncExternalStore(clock.subscribe, () => clock.tickIntervalSeconds)` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:26-30`) ; l'export randomart lit `clock.elapsedSeconds` (`packages/randomart-ui/src/components/controls/ArtworkActions.tsx:33`)                                                                                              |
| `isRunning`                                                                                  | `!paused && speed > 0` (`packages/glaze/src/core/time/Clock.ts:71-74`)                                                                                                                                                       | Utilisé par les portes de polling et de rendu du scheduler (`packages/glaze/src/core/time/FrameScheduler.ts:84-88,105-106`)                                                                                                                                                                                                                                                                       |
| `subscribe(listener)`                                                                        | Propriété fléchée stable ; retourne une fonction de désabonnement ; les listeners sont notifiés à chaque changement d'état effectif (`packages/glaze/src/core/time/Clock.ts:92-97,226-230`)                                  | Câblage de réveil dans le constructeur du scheduler (`packages/glaze/src/core/time/FrameScheduler.ts:39-44`) ; neuf composants d'UI l'utilisent comme store `useSyncExternalStore` (section 7)                                                                                                                                                                                                    |
| `pause()` / `play()` / `togglePause()`                                                       | Pause/lecture idempotentes ; `togglePause` retourne le nouvel état ; entrer en pause efface le dernier timestamp pour que le prochain delta soit nul (`packages/glaze/src/core/time/Clock.ts:99-123`)                        | Toutes les UI de lecture : `packages/glaze/src/scenarios/shadertoy/Controls.tsx:15-17`, `packages/glaze/src/scenarios/post-process/Controls.tsx:13-15`, `packages/randomart-ui/src/components/controls/PlaybackControls.tsx:19` ; Conway et Automa se mettent en pause au montage (`packages/glaze/src/scenarios/conway/Controls.tsx:35-37`, `packages/automa/src/components/Controls.tsx:50-53`) |
| `setSpeed(speed)`                                                                            | Non négatif ; une valeur invalide conserve la valeur courante ; `0` efface le dernier timestamp (`packages/glaze/src/core/time/Clock.ts:125-135`)                                                                            | Curseur SpeedLab `0.1..4` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:12-13,41-43`)                                                                                                                                                                                                                                                                                                      |
| `setTickInterval(seconds)`                                                                   | Positif ; une valeur invalide conserve la valeur courante (`packages/glaze/src/core/time/Clock.ts:137-144`)                                                                                                                  | SpeedLab : `clock.setTickInterval(1 / rate)` avec rate `1..30` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:10-11,37-39`) ; Automa : `clock.setTickInterval(1 / value)` gardé par `value >= 1`, plage du curseur `1..64` (`packages/automa/src/components/Controls.tsx:25-29,60-61`)                                                                                                      |
| `step(count = 1)`                                                                            | Met en file `floor(count)` ticks manuels pour les frames futures ; les comptes invalides ou non positifs sont ignorés (`packages/glaze/src/core/time/Clock.ts:146-155`)                                                      | Boutons « pas » dans Conway, SpeedLab, post-process, Automa (`packages/glaze/src/scenarios/conway/Controls.tsx:44`, `packages/glaze/src/scenarios/speedlab/Controls.tsx:50`, `packages/glaze/src/scenarios/post-process/Controls.tsx:27`, `packages/automa/src/components/Controls.tsx:67`)                                                                                                       |
| `reset()`                                                                                    | Remet à zéro l'accumulateur, le temps écoulé, le compteur de ticks et la file manuelle ; efface le dernier timestamp ; notifie (`packages/glaze/src/core/time/Clock.ts:157-164`)                                             | Bouton « Reset » de randomart (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:24-30`) ; reset Shadertoy (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`)                                                                                                                                                                                                        |
| `advance(nowMilliseconds)`                                                                   | Consomme les ticks manuels et le temps accumulé, retourne un `ClockStep` (`packages/glaze/src/core/time/Clock.ts:166-182`)                                                                                                   | Seul le scheduler l'appelle, une fois par frame d'animation (`packages/glaze/src/core/time/FrameScheduler.ts:100`)                                                                                                                                                                                                                                                                                |

`ClockStep` vaut `{ ticksDue, elapsedSeconds, tickCount }` (`packages/glaze/src/core/time/Clock.ts:8-13`).

> **📘 Note d'architecture — Normaliser les entrées, mais avec discernement**
> `Clock` remplace silencieusement les valeurs invalides (`setSpeed(NaN)` ne fait rien). C'est un choix de conception : « robuste » (ne jamais planter) contre « strict » (lancer une erreur pour signaler le bug de l'appelant). Aucun des deux n'est universellement bon. Règle pratique : le repli silencieux est acceptable pour des valeurs venant d'une UI (un curseur), mais il masque les bugs quand l'appelant est du code. Une option intermédiaire : garder le repli en production, mais émettre un `console.warn` en développement. Quoi que tu choisisses, _documente-le_ dans la JSDoc : c'est une partie du contrat de l'API.

### 2.3 `FrameScheduler`

| API                           | Comportement vérifié                                                                                                                                                                                                                                                                                                                 | Exemple réel du dépôt                                                                                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new FrameScheduler(options)` | `clock` omis crée une `Clock` par défaut ; `clock: null` fige le temps ; `onFrame` est requis ; `requestFrame`/`cancelFrame` valent par défaut `globalThis.requestAnimationFrame`/`cancelAnimationFrame` et sont injectables (`packages/glaze/src/core/time/FrameScheduler.ts:30-45`, `packages/glaze/src/core/time/types.ts:11-17`) | La seule construction en production est dans `Engine` avec l'horloge fournie par le consommateur (`packages/glaze/src/core/engine/Engine.ts:123-126`) ; les tests injectent une file de frames manuelle (`packages/glaze/src/core/time/FrameScheduler.test.ts:7-34`) |
| `clock`                       | Référence publique `readonly` vers l'horloge possédée ou fournie, `null` si désactivée (`packages/glaze/src/core/time/FrameScheduler.ts:18`)                                                                                                                                                                                         | Non utilisée hors du module dans le dépôt (Engine garde le scheduler privé)                                                                                                                                                                                          |
| `invalidate()`                | Positionne `dirty` et demande une frame si en cours d'exécution (`packages/glaze/src/core/time/FrameScheduler.ts:51-55`)                                                                                                                                                                                                             | Engine y transmet les invalidations de contrôleurs/uniforms/reset/redimensionnement (`packages/glaze/src/core/engine/Engine.ts:119,143-157`)                                                                                                                         |
| `start()`                     | Idempotent ; refusé après `dispose()` ; marque dirty et planifie (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`)                                                                                                                                                                                                            | `Engine.start()` (`packages/glaze/src/core/engine/Engine.ts:136-141`), appelé par React après publication (`packages/glaze/src/react/GlazeCanvas.tsx:56-63`)                                                                                                         |
| `stop()`                      | Annule la frame en attente ; non exposé via Engine (`packages/glaze/src/core/time/FrameScheduler.ts:66-72`)                                                                                                                                                                                                                          | Aucun appelant dans le dépôt hors `dispose()` ; voir engine.md F11                                                                                                                                                                                                   |
| `dispose()`                   | Idempotent ; arrête et se désabonne de l'horloge (`packages/glaze/src/core/time/FrameScheduler.ts:74-82`)                                                                                                                                                                                                                            | `Engine.dispose()` (`packages/glaze/src/core/engine/Engine.ts:281`)                                                                                                                                                                                                  |
| `isRunning`                   | Indique si `start()` est en vigueur (`packages/glaze/src/core/time/FrameScheduler.ts:47-49`)                                                                                                                                                                                                                                         | Vérifié dans les tests de cycle de vie (`packages/glaze/src/core/time/FrameScheduler.test.ts:181-197`)                                                                                                                                                               |

> **📘 Note d'architecture — L'injection de dépendances, sans framework**
> `requestFrame` et `cancelFrame` sont des _options_ du constructeur, avec une valeur par défaut. C'est de l'injection de dépendances dans sa forme la plus simple : pas de conteneur, pas de décorateur, juste un paramètre. C'est ce qui rend les tests possibles sans navigateur (on passe une fausse file de frames). Retiens le réflexe : chaque fois que ton code dépend d'une chose « du monde » (horloge système, réseau, `Math.random`, `requestAnimationFrame`), fais-en un paramètre avec une valeur par défaut raisonnable. Ton code reste simple à utiliser, et devient testable.

### 2.4 `FrameInfo`

L'enregistrement par frame passé à `onFrame` (`packages/glaze/src/core/time/types.ts:3-9`) :

| Champ                   | Signification                                                                   |
| ----------------------- | ------------------------------------------------------------------------------- |
| `timestampMilliseconds` | Le timestamp de la frame d'animation, en millisecondes                          |
| `deltaSeconds`          | Secondes réelles entre les frames _rendues_ ; la première frame rendue vaut `0` |
| `elapsedSeconds`        | Secondes d'horloge simulées pour cette frame ; figé à `0` avec `clock: null`    |
| `ticksDue`              | Nombre d'exécutions de passes à cadence « tick » pour cette frame               |
| `frameIndex`            | Nombre de frames _rendues_, en base zéro                                        |

## 3. Fonctionnement interne et flux complet de contrôle/données

### 3.1 Propriété et câblage

`FrameScheduler` possède la boucle ; `Clock` possède les calculs ; aucun ne possède le rendu (`packages/glaze/src/core/time/FrameScheduler.ts:8-16`, `packages/glaze/src/core/time/Clock.ts:39-42`). Le constructeur câble un seul chemin de réveil : un abonnement à l'horloge qui replanifie dès qu'un changement d'horloge laisse du travail à faire (`packages/glaze/src/core/time/FrameScheduler.ts:39-44`) :

```text
onClockChange: if (dirty || clock.isRunning || clock.hasPendingSteps) then scheduleNextFrame()
```

### 3.2 `Clock.advance()` — tout le calcul du temps

`advance(nowMilliseconds)` s'exécute en quatre étapes (`packages/glaze/src/core/time/Clock.ts:166-182`) :

1. **File manuelle** (`packages/glaze/src/core/time/Clock.ts:195-199`) :

```text
manualTicks = min(pendingStepTicks, 8)
pendingStepTicks -= manualTicks
```

2. **Court-circuit gelé** (`packages/glaze/src/core/time/Clock.ts:170-172`) : si en pause ou `speed === 0`, le temps réel n'est pas consommé du tout et l'étape est validée avec les seuls ticks manuels.

3. **Delta réel** (`packages/glaze/src/core/time/Clock.ts:184-193`) :

```text
deltaMilliseconds = max(0, nowMilliseconds - lastTimestampMilliseconds)
lastTimestampMilliseconds = nowMilliseconds
deltaSeconds = deltaMilliseconds / 1000
```

Le premier appel après la construction, `reset()`, l'entrée en pause, ou la mise à `0` de la vitesse a `lastTimestampMilliseconds === null` : il enregistre le timestamp et retourne un delta nul (`packages/glaze/src/core/time/Clock.ts:104,119,132,157-164,185-188`).

4. **Temps mis à l'échelle, ticks, validation** (`packages/glaze/src/core/time/Clock.ts:176-181,201-215,217-224`) :

```text
scaledDeltaSeconds = deltaSeconds * speed
elapsedSeconds     += scaledDeltaSeconds
accumulatorSeconds += scaledDeltaSeconds

rawTicks = floor(accumulatorSeconds / tickIntervalSeconds)
if rawTicks <= 0:
    scheduledTicks = 0
else if rawTicks > 8:
    scheduledTicks = 8
    accumulatorSeconds = 0            // retard jeté, non reporté
else:
    scheduledTicks = rawTicks
    accumulatorSeconds -= rawTicks * tickIntervalSeconds   // reste fractionnaire conservé

ticksDue  = min(scheduledTicks + manualTicks, 8)
tickCount += ticksDue
```

`8` est `MAX_TICKS_PER_FRAME` (`packages/glaze/src/core/time/Clock.ts:17-21`), documenté en français comme la protection contre la « spirale de la mort » après un ralentissement ou un retour d'onglet. Le commentaire de `packages/glaze/src/core/time/Clock.ts:207` énonce explicitement la politique de retard : le surplus est jeté pour qu'aucun retard ne soit maintenu.

**Exemples travaillés, tous verrouillés par des tests.**

- _Les ticks fractionnaires s'accumulent_ : intervalle `0.1 s` ; `advance(0)` → `0` tick ; `advance(150)` → `0.15 s` mises à l'échelle, `floor(0.15/0.1) = 1` tick, reste de `0.05 s` reporté ; `advance(250)` → `+0.10 s`, 1 tick (`packages/glaze/src/core/time/Clock.test.ts:17-31`).
- _Le plafond jette le retard_ : intervalle `0.01 s`, vitesse `2` ; après une frame de `100 ms`, le delta mis à l'échelle vaut `0.2 s` → `rawTicks = 20 > 8` → `ticksDue = 8`, accumulateur remis à zéro, `elapsedSeconds = 0.2` ; l'`advance` suivant au même timestamp donne `0` tick ; `+5 ms` récupère 1 tick (`packages/glaze/src/core/time/Clock.test.ts:33-51`).
- _Timestamps rétrogrades_ : après `advance(1000)`, `advance(500)` donne un delta nul (borné) et `advance(1100)` donne `0.6 s` de temps écoulé — le delta est mesuré depuis le timestamp antérieur, rétrograde (`packages/glaze/src/core/time/Clock.ts:190-192`, test `packages/glaze/src/core/time/Clock.test.ts:53-59`).
- _Les pas manuels se vident en pause_ : horloge en pause, `step(20)` → trois `advance` livrent `8 + 8 + 4` ticks avec `elapsedSeconds` restant à `0` (`packages/glaze/src/core/time/Clock.test.ts:61-72`).
- _Pause/reprise_ : la pause efface le timestamp, donc l'intervalle en pause ne contribue aucun temps ; la première frame après `play()` démarre un delta neuf (`packages/glaze/src/core/time/Clock.ts:99-106`, test `packages/glaze/src/core/time/Clock.test.ts:74-86`).
- _Vitesse zéro_ : `isRunning` est faux, les ticks automatiques et le temps écoulé s'arrêtent, les pas manuels fonctionnent toujours (`packages/glaze/src/core/time/Clock.ts:71-74,170-172`, test `packages/glaze/src/core/time/Clock.test.ts:88-98`).
- _Discipline de notification_ : les transitions sans effet (double `pause()`, `setSpeed(NaN)`, `setTickInterval(-1)`) ne notifient pas ; `reset()` notifie ; après désabonnement, les notifications cessent (`packages/glaze/src/core/time/Clock.test.ts:100-125`).

> **📘 Note d'architecture — Le motif « accumulateur à pas fixe »**
> Ce que fait `Clock` est un classique du jeu vidéo, popularisé par l'article « Fix Your Timestep » (Glenn Fiedler). Idée : le rendu tourne à une cadence variable (selon l'écran), mais la simulation avance par pas _fixes_ (ici `tickIntervalSeconds`). On accumule le temps réel, et à chaque frame on exécute autant de pas fixes que le temps accumulé le permet. Le reste fractionnaire est conservé pour la frame suivante. Pourquoi ? Une simulation à pas variable donne des résultats différents selon la machine (non déterministe) ; à pas fixe, elle est reproductible.
>
> Le plafond de 8 ticks est la protection contre la « spirale de la mort » : si une frame est lente, il faut plus de ticks ; plus de ticks la rendent encore plus lente ; et ainsi de suite. Le plafond casse la boucle, au prix d'une simulation qui prend du retard sur le temps réel (voir 4.3). **Retiens la leçon de design : tout mécanisme de rattrapage a besoin d'une limite.** Un « on rattrape tout » sans borne est un bug différé.

### 3.3 `FrameScheduler` — un callback de frame d'animation

`handleAnimationFrame` (`packages/glaze/src/core/time/FrameScheduler.ts:97-115`) :

1. efface le handle stocké, pour qu'une nouvelle frame puisse être demandée de façon réentrante pendant ce callback ;
2. avance l'horloge avec le timestamp RAF — ou utilise l'étape gelée partagée `{ ticksDue: 0, elapsedSeconds: 0, tickCount: 0 }` quand l'horloge est `null` (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,100`) ;
3. applique la porte de rendu :

```text
shouldRender = dirty || clockStep.ticksDue > 0 || clock.isRunning
```

(`packages/glaze/src/core/time/FrameScheduler.ts:105-106`) ; 4. en cas de rendu, calcule le delta de présentation, efface `dirty` **avant** d'appeler `onFrame` — un commentaire explique que cela préserve une invalidation demandée pendant le rendu — puis appelle `onFrame` et n'incrémente `frameIndex` qu'après son retour (`packages/glaze/src/core/time/FrameScheduler.ts:117-136`) ; 5. replanifie s'il reste du travail :

```text
shouldKeepPolling = dirty || clock.isRunning || clock.hasPendingSteps
```

(`packages/glaze/src/core/time/FrameScheduler.ts:84-88,112-114`).

Le delta de présentation est mesuré entre les frames **rendues** uniquement (`packages/glaze/src/core/time/FrameScheduler.ts:138-149`) :

```text
frameDeltaSeconds = max(0, timestampMilliseconds - lastRenderTimestampMilliseconds) / 1000
```

`lastRenderTimestampMilliseconds` n'est mis à jour que dans `renderFrame`, donc les frames d'animation sautées ne consomment pas de delta ; la première frame rendue rapporte `0`.

> **📘 Note d'architecture — L'ordre des opérations est une décision de conception**
> Remarque le détail : `dirty` est effacé _avant_ `onFrame`. Si on l'effaçait _après_, une invalidation demandée pendant le rendu serait perdue. C'est une instance du problème général « lire puis effacer un drapeau » : l'ordre détermine si un événement concurrent est conservé ou écrasé. Quand tu écris un drapeau d'état, pose-toi toujours : « que se passe-t-il si quelqu'un le modifie _pendant_ que je traite ? » Et note que la réentrance (un callback qui rappelle l'objet qui l'appelle) est la source de bugs la plus sournoise des systèmes à événements ; ce code la gère bien, et un test le verrouille.

### 3.4 Table de décision : réveil et rendu à la demande

| État de l'horloge                            | Qui planifie les frames                                                         | Ce qui est rendu                                                | Preuves                                                                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| En marche (`!paused && speed > 0`)           | En continu : chaque callback replanifie car `isRunning`                         | Chaque frame d'animation, même avec zéro tick dû                | `packages/glaze/src/core/time/FrameScheduler.ts:84-88,105-106` ; test `packages/glaze/src/core/time/FrameScheduler.test.ts:75-117`        |
| En pause ou vitesse `0`, sans pas en attente | Seulement `invalidate()` (dirty)                                                | Seulement les frames dirty                                      | `packages/glaze/src/core/time/FrameScheduler.ts:51-55,105-106`                                                                            |
| En pause, pas manuels en attente             | L'abonnement à l'horloge réveille sur `step()` ; poll jusqu'à vidage de la file | Chaque frame de vidage (`ticksDue > 0`)                         | `packages/glaze/src/core/time/FrameScheduler.ts:39-44,86` ; test `packages/glaze/src/core/time/FrameScheduler.test.ts:119-143`            |
| `clock: null`                                | Seulement `invalidate()`                                                        | Seulement les frames dirty ; temps écoulé figé à `0`, zéro tick | `packages/glaze/src/core/time/FrameScheduler.ts:5-6,31-32,100,105-106` ; test `packages/glaze/src/core/time/FrameScheduler.test.ts:37-73` |
| Arrêté (`stop()`) ou pas encore démarré      | `invalidate()` enregistre `dirty` mais ne demande rien                          | Rien jusqu'à `start()`                                          | `packages/glaze/src/core/time/FrameScheduler.ts:51-55,90-95`                                                                              |

`start()` positionne `dirty = true` inconditionnellement, donc un `invalidate()` enregistré avant `start()` est vidé par la première frame démarrée (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`). Les invalidations multiples entre deux frames fusionnent car au plus un handle de frame d'animation est stocké (`packages/glaze/src/core/time/FrameScheduler.ts:22,90-95`).

> **📘 Note d'architecture — Une table de décision vaut mieux que dix `if`**
> Cette table résume tout le comportement du scheduler en 5 lignes. Quand une classe a plusieurs « modes » (en marche, en pause, gelée, arrêtée…), écrire ce genre de tableau _avant_ ou _après_ le code aide à voir les cas oubliés, et sert de base directe aux tests (une ligne = au moins un test). Si les modes se multiplient, envisage une machine à états explicite (un `type State = 'idle' | 'running' | 'stopped' | 'disposed'`) plutôt que plusieurs booléens (`running`, `disposed`, `dirty`) qui peuvent former des combinaisons incohérentes. Principe : _rendre les états invalides non représentables_.

### 3.5 Invalidation pendant une frame et réentrance

- Un appel `invalidate()` depuis `onFrame` survit : `dirty` est effacé avant le callback et la vérification `shouldKeepPolling` après le callback replanifie (`packages/glaze/src/core/time/FrameScheduler.ts:124-125,112-114`). Verrouillé par un test (`packages/glaze/src/core/time/FrameScheduler.test.ts:145-168`).
- Une mutation d'horloge depuis `onFrame` (par exemple `clock.pause()` dans un callback de frame) déclenche l'abonnement à l'horloge de façon synchrone ; comme le handle a été effacé à l'entrée du callback, `scheduleNextFrame()` peut demander la frame _suivante_ de façon réentrante. Le garde à handle unique absorbe alors la replanification normale après le callback. **Interprétation** : le résultat est au plus un réveil superflu et inoffensif — le callback suivant ne rend rien quand l'horloge est en pause et que rien n'est dirty — mais la frame suivante peut être planifiée avant que `frameIndex` de la frame courante ait été incrémenté.
- `stop()` depuis `onFrame` s'arrête proprement : le `scheduleNextFrame()` après callback refuse de planifier car `running` est faux (`packages/glaze/src/core/time/FrameScheduler.ts:90-95`).
- `dispose()` depuis `onFrame` est de même absorbé par le garde `disposed` (`packages/glaze/src/core/time/FrameScheduler.ts:91`).

### 3.6 Consommation en aval

Le scheduler transmet `FrameInfo` à exactement un consommateur en production, `Engine.renderFrame` (`packages/glaze/src/core/engine/Engine.ts:125`). Engine :

1. associe `elapsedSeconds → uTime`, `deltaSeconds → uFrameDelta`, `frameIndex → uFrame` dans l'environnement de frame standard (`packages/glaze/src/core/engine/Engine.ts:53-59`) ;
2. passe `frame.ticksDue` à `PipelineRuntime.render`, qui exécute chaque passe à cadence `tick` `ticksDue` fois et chaque passe à cadence `frame` une fois, en réutilisant les mêmes valeurs d'environnement pour chaque répétition (`packages/glaze/src/core/engine/Engine.ts:326`, `packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-716`) ;
3. notifie les listeners de `subscribeFrame` avec le `FrameInfo` d'origine (`packages/glaze/src/core/engine/Engine.ts:166-171,330-332`).

Consommateurs de données temporelles via les listeners de frame :

- `Fps` calcule `1 / frame.deltaSeconds` pour les frames à delta positif et affiche une lecture lissée exponentiellement, avec un délai d'inactivité qui retombe à `0 fps` (`packages/glaze/src/react/Fps.tsx:24-41,71-87`) ; l'analyse complète est react-facade §3.7 et R7.
- L'affichage de SpeedLab montre `clock.tickCount` à côté de `frame.frameIndex`, `frame.elapsedSeconds`, une référence d'horloge murale et `frame.deltaSeconds` (`packages/glaze/src/scenarios/speedlab/Readout.tsx:44-59`) ; son `frameUniforms` dérive `uTickFlash` de `context.ticksDue > 0` (`packages/glaze/src/scenarios/speedlab/Scene.tsx:133-141`).
- L'adaptateur Shadertoy associe `elapsedSeconds → iTime`, `deltaSeconds → iTimeDelta`, `frameIndex → iFrame`, et dérive `iFrameRate` d'une moyenne glissante des deltas sur `0.5 s` (`packages/glaze/src/core/shadertoy/adapter.ts:11-12,89-116`).

À noter, le découplage délibéré : comme l'environnement est calculé une fois par frame rendue, une frame avec `ticksDue = 3` exécute sa passe de tick trois fois avec des valeurs `uTime`/`uFrame` identiques ; il n'y a aucune interpolation du temps par tick nulle part dans ce domaine.

### 3.7 Cycle de vie

```text
construit (abonné à l'horloge, pas de RAF)
    -> start()  -> en marche, première frame dirty
    <-> stop()  -> annule la frame en attente ; dirty survit ; redémarrable
    -> dispose() -> terminal : stop + désabonnement de l'horloge
```

- `start()` est idempotent et refusé après disposition (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`) ; `stop()` annule la frame en attente et peut être suivi de `start()` (`packages/glaze/src/core/time/FrameScheduler.ts:66-72` ; test `packages/glaze/src/core/time/FrameScheduler.test.ts:170-198`).
- `dispose()` est idempotent, arrête, et détache l'abonnement à l'horloge pour que des `clock.step()` tardifs ne puissent rien réveiller (`packages/glaze/src/core/time/FrameScheduler.ts:74-82` ; test `packages/glaze/src/core/time/FrameScheduler.test.ts:186-197`).
- `Clock.reset()` remet à zéro toute la progression mais ne met ni en pause ni en marche ; `Engine.reset()` ne l'appelle volontairement **pas** — les scénarios qui ont besoin d'une remise à zéro du temps câblent eux-mêmes `clock.reset()` (Shadertoy, randomart), tandis que les resets de Conway/Automa laissent le compteur de ticks tourner (voir 7.2 et engine.md F6).
- Le scheduler ne réinitialise jamais `frameIndex` ni `lastRenderTimestampMilliseconds` ; ils vivent pour toute la durée de vie du scheduler, qui sous React égale une identité d'Engine (react-facade §4.4).

> **📘 Note d'architecture — Cycle de vie : `dispose` terminal, `stop` réversible**
> Distinguer « pause réversible » (`stop`) de « fin définitive » (`dispose`) est une bonne pratique. Tout objet qui acquiert une ressource (abonnement, timer, handle RAF) doit offrir une méthode de libération _idempotente_ (appelable plusieurs fois sans danger), car dans le monde réel (React StrictMode, démontage rapide) elle sera appelée plusieurs fois. Ici c'est bien fait, et testé. Remarque aussi que `Engine` n'expose pas `stop()` (engine.md F11) : une capacité présente dans une classe interne mais absente de l'API publique est un signal à examiner — soit elle est inutile, soit l'API publique est incomplète.

### 3.8 Comportement en cas d'exception

**Vérifié dans le code.** Ni `handleAnimationFrame` ni `renderFrame` ne contiennent de gestion d'erreur (`packages/glaze/src/core/time/FrameScheduler.ts:97-136`). Si `onFrame` lève une exception :

1. l'exception se propage hors du callback RAF (une erreur asynchrone non interceptée) ;
2. `frameIndex` n'est pas incrémenté (`packages/glaze/src/core/time/FrameScheduler.ts:135`) ;
3. la replanification après callback à `packages/glaze/src/core/time/FrameScheduler.ts:112-114` n'est jamais atteinte, donc **la boucle cale** — avec une horloge en marche, l'animation s'arrête complètement jusqu'à ce qu'un `invalidate()` ou `start()` externe se produise ;
4. `dirty` a déjà été effacé (`packages/glaze/src/core/time/FrameScheduler.ts:125`), donc une boucle calée avec une horloge en pause n'a pas non plus de drapeau en attente — même si une invalidation effectuée _dans_ le callback qui lève laisserait `dirty = true` et serait honorée par un appel de récupération ultérieur.

Les exceptions d'horloge ne peuvent pas déclencher ceci côté temps : `advance()` effectue de l'arithmétique pure et ne notifie aucun listener (`packages/glaze/src/core/time/Clock.ts:166-224`). C'est la vue côté temps de engine.md F1 (High) et react-facade R1 ; le canal `onError` d'aucun des deux rapports ne couvre les exceptions de frame.

> **📘 Note d'architecture — « Que se passe-t-il quand ça plante ? » est la question la plus importante**
> C'est le défaut le plus grave de l'audit, et c'est typique : le code est excellent sur le _chemin heureux_ et ne dit rien sur le chemin d'erreur. Une boucle qui se replanifie _à la fin_ de son corps meurt dès qu'une exception survient au milieu. Le réflexe à acquérir : **pour toute boucle ou tout processus long, décide explicitement de la politique d'erreur.** Les options sont : (a) laisser mourir (visible, mais l'app est figée), (b) intercepter, rapporter, et continuer, (c) intercepter, rapporter, et s'arrêter proprement. Voir T1 plus bas pour un exemple de correction et son piège.

## 4. Conventions

### 4.1 Unités

| Grandeur                                                          | Unité                                                                           | Preuves                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `timestampMilliseconds`, `lastTimestampMilliseconds`, handles RAF | millisecondes                                                                   | `packages/glaze/src/core/time/types.ts:4`, `packages/glaze/src/core/time/Clock.ts:51,167,184`  |
| `tickIntervalSeconds`, `deltaSeconds`, `elapsedSeconds`, `speed`  | secondes ; `speed` est sans dimension                                           | `packages/glaze/src/core/time/Clock.ts:3-4,11-12`, `packages/glaze/src/core/time/types.ts:5-6` |
| Enregistrement à unités mixtes                                    | Un `FrameInfo` porte un timestamp en millisecondes à côté de deltas en secondes | `packages/glaze/src/core/time/types.ts:3-9`                                                    |

L'horloge n'a pas de timer interne : c'est un modèle « push » pur, et le scheduler possède l'unique source de temps (le timestamp RAF, qui partage l'origine de `performance.now()` — **Interprétation** pour l'affirmation d'origine, **Vérifié dans le code** pour le fait que le scheduler est le seul appelant de `advance()` dans le dépôt).

> **📘 Note d'architecture — Les unités dans les noms**
> Les suffixes `Milliseconds` / `Seconds` dans les noms de variables sont une très bonne pratique : ils évitent la classe de bugs la plus coûteuse du monde (cf. la sonde Mars Climate Orbiter, perdue pour une confusion d'unités). Le seul point faible signalé est le mélange ms/s dans un même `FrameInfo` : c'est cohérent avec le navigateur (RAF donne des ms), mais à garder en tête. Pour aller plus loin, certains projets utilisent des « types marqués » (`type Seconds = number & { __unit: 's' }`) pour que le compilateur détecte les confusions.

### 4.2 Taux, plages et valeurs par défaut

- Intervalle de tick par défaut `1/60 s` ; vitesse par défaut `1` ; non en pause par défaut (`packages/glaze/src/core/time/Clock.ts:23-24,54-61`).
- Normalisation : `tickIntervalSeconds` doit être fini et `> 0`, `speed` fini et `>= 0` ; les valeurs invalides retombent silencieusement sur la valeur précédente/par défaut — `Infinity` retombe aussi car `Number.isFinite(Infinity)` est faux (`packages/glaze/src/core/time/Clock.ts:25-37`).
- Taux de ticks en régime permanent :

```text
ticksPerSecond ≈ speed / tickIntervalSeconds
effectiveCap   = 8 ticks par frame rendue  (MAX_TICKS_PER_FRAME)
```

donc une présentation à 60 fps supporte jusqu'à `8 × 60 = 480` ticks/seconde avant que la perte de retard ne commence ; les curseurs de SpeedLab exposent un taux de ticks `1..30`/s et une vitesse `0.1..4` (`packages/glaze/src/scenarios/speedlab/Controls.tsx:10-14`).

- `step()` accepte tout compte fini positif, l'arrondit à l'entier inférieur, et le met en file sans borne supérieure ; les comptes fractionnaires sont tronqués (`step(1.9)` → 1 tick, `packages/glaze/src/core/time/Clock.test.ts:95-97`).

### 4.3 Politique de plafond de ticks / retard

- Ticks planifiés : l'excédent au-delà de 8 par frame est **jeté** avec tout l'accumulateur, y compris tout reste sous-tick qui aurait autrement été conservé (`packages/glaze/src/core/time/Clock.ts:207-211`).
- Ticks manuels : vidés à raison d'au plus 8 par frame ; la file persiste d'une frame à l'autre en pause (`packages/glaze/src/core/time/Clock.ts:195-199` ; test `packages/glaze/src/core/time/Clock.test.ts:61-72`).
- Conséquence (**Vérifié dans le code**) : après un débordement de retard, `tickCount` augmente d'au plus 8 alors que `elapsedSeconds` a avancé du delta complet mis à l'échelle — `tickCount ≠ floor(elapsedSeconds / tickIntervalSeconds)` en général. Une simulation pilotée par ticks prend du retard sur `uTime` par conception ; SpeedLab existe précisément pour rendre cette divergence visible (`packages/glaze/src/scenarios/speedlab/Controls.tsx:94-110`).

### 4.4 Sémantique de `tickCount` vs `frameIndex`

| Compteur     | Compte                                                            | Remis à zéro par                                                | Première valeur                  |
| ------------ | ----------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------- |
| `tickCount`  | ticks _livrés_ (après plafond) depuis la construction/`reset()`   | `Clock.reset()` uniquement ; pas par `Engine.reset()`           | `0`                              |
| `frameIndex` | frames _rendues_ ; les frames d'animation sautées ne comptent pas | rien dans ce domaine ; survit à `Engine.reset()` (engine.md F6) | `0` sur la première frame rendue |

### 4.5 Horloge nulle vs horloge en pause vs vitesse zéro

Les trois rendent à la demande, avec des différences (**Vérifié dans le code**) :

- `clock: null` — aucune source de ticks ; `elapsedSeconds` vaut en permanence `0`, `ticksDue` en permanence `0` ; réveils uniquement via `invalidate()` (`packages/glaze/src/core/time/FrameScheduler.ts:5-6,100,105-106`).
- Horloge en pause — temps figé, mais `step()` met toujours en file et livre des ticks, et chaque livraison rend (`packages/glaze/src/core/time/Clock.ts:170-172` ; `packages/glaze/src/core/time/FrameScheduler.test.ts:119-143`).
- Vitesse zéro — même comportement gelé que la pause, atteint via `setSpeed(0)`, qui efface aussi le timestamp pour que le rétablissement d'une vitesse positive ne cause aucun saut de temps (`packages/glaze/src/core/time/Clock.ts:125-135`).

### 4.6 Valeurs par défaut du cycle de vie

Un provider React sans prop `clock` crée `new Clock()` — `1/60 s`, vitesse `1`, en marche (`packages/glaze/src/react/GlazeProvider.tsx:22`). Les consommateurs choisissent autrement explicitement : Conway/SpeedLab/Automa tournent à 8 ticks/s ; Conway et Automa se mettent de plus en pause au montage (`packages/glaze/src/scenarios/conway/Controls.tsx:35-37`, `packages/automa/src/components/Controls.tsx:50-53`) ; randomart est livré en pause (`packages/randomart-ui/src/Experiment.tsx:11`) ; equalizer et les deux expériences Fracture désactivent entièrement l'horloge (`packages/art-canvas/src/experiments/equalizer/Experiment.tsx:18`, `packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:16`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:39`).

> **📘 Note d'architecture — Trois façons de « ne pas avancer », un seul concept**
> `clock: null`, pause et vitesse zéro produisent presque le même effet mais par trois chemins différents. C'est un signe de _surface d'API qui grandit par accrétion_. Ce n'est pas un défaut ici (chacun a une raison d'être : `null` économise une allocation et prouve qu'aucun temps n'existe ; pause est une action utilisateur ; vitesse 0 est un cas limite du curseur), mais c'est le genre d'endroit où un bug se cache. Quand tu vois plusieurs mécanismes pour un même effet, assure-toi qu'ils sont tous testés et que la différence est documentée (comme le fait cette section 4.5).

## 5. Pièges, limitations et défauts

La gravité reflète l'impact probable sur les consommateurs, non l'intention de l'auteur. Les doublons inter-domaines gardent l'identifiant de l'autre rapport pour que le réconciliateur final puisse les fusionner.

### T1 — High : une exception de frame arrête la replanification (partagé avec engine.md F1, react-facade R1)

**Vérifié dans le code.** `handleAnimationFrame` efface le handle, avance, rend, et seulement ensuite replanifie ; il n'y a pas de `try/catch` (`packages/glaze/src/core/time/FrameScheduler.ts:97-136`). Une exception levée par `onFrame` — ce qui inclut tout `Engine.renderFrame` : `frameUniforms`, le pipeline, la complétion du pointeur et les listeners de frame (`packages/glaze/src/core/engine/Engine.ts:319-333`) — saute à la fois l'incrémentation de `frameIndex` et la replanification. Avec une horloge en marche, cela transforme une mauvaise frame en animation définitivement calée ; le `onError` de React ne la couvre pas (react-facade R1).

**Interprétation.** Un simple uniform dupliqué ou un listener qui lève une erreur gèle le canvas sans diagnostic routé. La récupération n'existe que par accident, via un `invalidate()`/`start()` externe ultérieur.

> **📘 Note d'architecture — Corriger T1 (et le piège de la correction)**
> Esquisse de correction : garantir la replanification avec `try/finally`, et router l'erreur vers un canal explicite.
>
> ```ts
> private handleAnimationFrame = (timestamp: number) => {
>   this.handle = null;
>   try {
>     this.runFrame(timestamp); // l'ancien corps : advance + gate + renderFrame
>   } catch (error) {
>     this.onError?.(error); // nouvelle option : le consommateur décide quoi faire
>   } finally {
>     if (this.shouldKeepPolling()) this.scheduleNextFrame();
>   }
> };
> ```
>
> **Piège** : si l'erreur est _persistante_ (ex. un shader invalide), la boucle va échouer à 60 fois par seconde et inonder la console/le rapporteur d'erreurs. Deux garde-fous classiques : (1) compter les erreurs consécutives et s'arrêter après N (« disjoncteur », _circuit breaker_), ou (2) ne pas replanifier après une erreur, et laisser un `invalidate()` explicite relancer la boucle. Il n'y a pas de bonne réponse unique : c'est une **décision de politique** (voir question 6 en section 9). Ce qui compte, c'est que ce soit une décision _consciente_, et non un effet de bord de l'absence de `try/catch`.

### T2 — Low : les ticks planifiés et manuels au-delà du plafond sont silencieusement perdus, non différés

**Vérifié dans le code.** Les deux files sont vidées avant que la somme soit plafonnée : `consumePendingStepTicks` retire jusqu'à 8 ticks manuels de `pendingStepTicks` (`packages/glaze/src/core/time/Clock.ts:195-199`) et `consumeAccumulatedTicks` retire tous les ticks planifiés dus de l'accumulateur (`packages/glaze/src/core/time/Clock.ts:201-215`), puis `advance` valide `min(scheduledTicks + manualTicks, 8)` (`packages/glaze/src/core/time/Clock.ts:181`). Si les deux coïncident au-dessus du plafond — par exemple 8 ticks de retard planifiés après un retour d'onglet plus un clic sur `step()` — les ticks en excès sont consommés de leurs files et ne s'exécutent jamais.

**Interprétation.** Jeter l'excès de ticks _planifiés_ est la politique anti-retard documentée (`packages/glaze/src/core/time/Clock.ts:207`) ; jeter des ticks manuels _explicitement demandés_ n'est indiqué nulle part et contredit le comportement en pause, où une file de 20 pas se vide toujours entièrement (`packages/glaze/src/core/time/Clock.test.ts:61-72`). Aucun test ne couvre le cas combiné. L'exposition pratique est étroite (il faut un retard planifié presque plein plus des pas manuels dans la même frame).

> **📘 Note d'architecture — « Consommer » et « appliquer » ne doivent pas être séparés**
> Le bug vient d'un schéma classique : on _retire_ des éléments d'une file (étape A), puis on _plafonne_ le total (étape B), et ce qui a été retiré mais pas appliqué disparaît. La règle : **ne retire d'une file que ce que tu vas réellement traiter.** Correction possible : calculer d'abord les ticks planifiés, puis ne consommer des ticks manuels que dans la capacité restante.
>
> ```ts
> const scheduledTicks = this.consumeAccumulatedTicks(); // ≤ 8
> const room = MAX_TICKS_PER_FRAME - scheduledTicks; // capacité restante
> const manualTicks = this.consumePendingStepTicks(room); // ne retire que `room`
> const ticksDue = scheduledTicks + manualTicks; // jamais > 8, rien de perdu
> ```
>
> Les ticks manuels restants restent dans la file et sont livrés aux frames suivantes, comme en pause. Remarque aussi le défaut de couverture : un test du cas combiné aurait révélé le problème. **Les cas où deux mécanismes interagissent sont ceux qu'il faut tester en priorité.**

### T3 — Low : le delta de présentation n'est pas borné après une inactivité (limitation + question de politique)

**Vérifié dans le code.** `computeRenderDeltaSeconds` ne borne que le côté inférieur, `max(0, …)` (`packages/glaze/src/core/time/FrameScheduler.ts:143-148`), et `lastRenderTimestampMilliseconds` n'est mis à jour que sur les frames rendues (`packages/glaze/src/core/time/FrameScheduler.ts:117-136`). Après un long sommeil — inactivité horloge en pause/nulle, `stop()`, ou onglet caché où RAF est bridé — la frame rendue suivante rapporte tout l'intervalle comme `deltaSeconds`.

**Interprétation.** Effets en aval : `uFrameDelta`/`iTimeDelta` font un pic pendant une frame (les pas d'intégration des shaders sautent), `iFrameRate` s'effondre momentanément via la moyenne glissante de l'adaptateur (`packages/glaze/src/core/shadertoy/adapter.ts:89-103`), et `Fps` affiche un échantillon proche de zéro avant que le lissage récupère (react-facade R7 couvre le comportement vide/inactif associé). Savoir si un plafond est souhaité — et sa valeur — est une question de politique (section 9).

> **📘 Note d'architecture — Les deltas de temps non bornés sont une bombe à retardement**
> Dans tout code de simulation ou d'animation, on clampe presque toujours le delta (`Math.min(delta, 0.1)` est courant). Sinon, un onglet caché pendant 10 minutes produit un delta de 600 s : les objets traversent les murs, les intégrateurs explosent. Ici le delta de _tick_ est protégé (plafond de 8), mais le delta de _présentation_ exposé aux shaders ne l'est pas. Ce n'est pas forcément un bug (certains shaders _veulent_ le delta brut), d'où la question de politique ; une solution propre serait d'exposer les deux (`deltaSeconds` brut et `clampedDeltaSeconds`) ou une option `maxDeltaSeconds`.

### T4 — Low : le débordement du plafond jette aussi le reste conservé

**Vérifié dans le code.** Quand `rawTicks > 8`, l'accumulateur entier est remis à zéro (`packages/glaze/src/core/time/Clock.ts:208-210`) au lieu de ne soustraire que `8 * tickIntervalSeconds`. Une frame de 150 ms avec un intervalle de 1/60 s (rawTicks `9`) jette l'équivalent d'un tick entier que la branche « garder le reste » aurait préservé.

**Interprétation.** Cohérent avec « ne jamais maintenir de retard » mais strictement plus perdant que nécessaire ; dérive de précision sous-tick pour les frames suivantes. Impact trivial ; listé par exhaustivité.

> **📘 Note d'architecture — Quand une politique est un choix, pas un bug**
> T4 est une bonne illustration d'un point de design : « jeter tout » et « jeter l'excès mais garder la fraction » sont deux politiques valides, et c'est à toi de décider laquelle te convient. La seconde se fait en une ligne (`accumulatorSeconds %= tickIntervalSeconds`). Ce qui compte : **écris la décision dans un commentaire avec la raison** (« on jette tout car… »). Dans six mois, c'est la raison, pas le code, que tu auras oubliée.

### T5 — Low : les listeners d'horloge n'ont pas d'isolation d'erreur et sont itérés en direct

**Vérifié dans le code.** `notifyListeners` itère directement sur le `Set` (`packages/glaze/src/core/time/Clock.ts:226-230`) ; un listener qui lève une erreur interrompt le tour de notification, se propage hors de l'API mutatrice (`pause()`, `setSpeed(0)`, …) et saute les listeners suivants. Un listener ajouté pendant l'itération est visité dans le même tour (sémantique du `Set` JavaScript) ; un listener supprimé avant d'être visité est sauté. Le listener propre du scheduler est en pratique le premier abonné, donc un listener d'UI qui lève pourrait casser le chemin de réveil qui le suit.

**Interprétation.** Même schéma déjà noté pour `EngineStore` (react-facade §3.5). Low car les neuf abonnés actuels sont de simples accesseurs d'instantané (section 7).

> **📘 Note d'architecture — Le motif Observer et ses deux précautions**
> Quand tu notifies des listeners : (1) **itère sur une copie** (`for (const l of [...this.listeners])`) pour que les ajouts/suppressions pendant la notification n'aient pas d'effet surprenant ; (2) **isole chaque listener** avec un `try/catch`, pour qu'un listener défaillant ne prive pas les autres. Point subtil à décider : que faire de l'erreur attrapée ? La relancer après la boucle, la rapporter à un canal d'erreur, ou la logguer. Le piège de l'approche « chacun pour soi » : on peut masquer des bugs réels si on avale l'erreur sans la rapporter.

### T6 — Low : la base de temps est une convention non appliquée

**Vérifié dans le code.** `advance(nowMilliseconds)` est public et accepte n'importe quel nombre (`packages/glaze/src/core/time/Clock.ts:166-167`), `FrameScheduler.clock` est public `readonly` (`packages/glaze/src/core/time/FrameScheduler.ts:18`), et rien n'enregistre à quelle base de temps l'horloge est ancrée. Le scheduler est le seul appelant dans le dépôt (vérifié par recherche sur tout le dépôt, section 7.3).

**Interprétation.** Un `advance(performance.now())` externe intercalé avec les avances pilotées par le scheduler corrompt silencieusement le calcul du delta et la comptabilité des ticks. Un contrat documenté « le scheduler possède la base de temps » (ou une API plus étroite) supprimerait cet angle vif.

> **📘 Note d'architecture — Si une règle n'est pas imposée par le code, elle sera brisée**
> C'est le point d'architecture le plus riche de la liste. `advance()` ne devrait être appelé que par le scheduler, mais rien ne l'empêche. Principe : _« rends le bon usage facile et le mauvais usage difficile »_. Techniques, de la plus simple à la plus forte :
>
> 1. **Documenter** : `/** @internal — ne pas appeler hors de FrameScheduler */`. Gratuit, mais non contraignant.
> 2. **Séparer les interfaces** (principe de ségrégation des interfaces) : le scheduler reçoit une `Clock` complète, mais les consommateurs (`useClock`) reçoivent une vue réduite sans `advance` :
>     ```ts
>     export type ClockControls = Pick<
>         Clock,
>         | 'pause'
>         | 'play'
>         | 'togglePause'
>         | 'setSpeed'
>         | 'setTickInterval'
>         | 'step'
>         | 'reset'
>         | 'subscribe'
>         | 'isPaused'
>         | 'speed'
>         | 'elapsedSeconds'
>         | 'tickCount'
>     >;
>     ```
>     `useClock()` retourne `ClockControls` ; `advance` n'est visible que de `FrameScheduler`.
> 3. **Fermer** : exporter `advance` via un symbole ou un module interne non listé dans la table d'exports du package.
>
> Le principe général est celui du **moindre privilège** appliqué aux API : chaque consommateur ne devrait voir que ce dont il a besoin.

### Observations qui ne sont pas des défauts

- **La planification réentrante depuis des listeners d'horloge pendant une frame** est bénigne (section 3.5) : fusionnée par le garde à handle unique.
- **`stop()` laisse `dirty` positionné** (`packages/glaze/src/core/time/FrameScheduler.ts:66-72`) : inoffensif car `start()` remarque `dirty` de toute façon (`packages/glaze/src/core/time/FrameScheduler.ts:57-64`).
- **`FROZEN_CLOCK_STEP` est un objet partagé au niveau du module** (`packages/glaze/src/core/time/FrameScheduler.ts:5-6`) : aujourd'hui il n'est que lu ; la mutabilité serait un danger futur, pas un défaut actuel.
- **Les appels `advance` au même timestamp donnent un delta nul** (`packages/glaze/src/core/time/Clock.test.ts:44-50`) : comportement « push » attendu.

> **📘 Note d'architecture — `FROZEN_CLOCK_STEP` : figer ce qui doit l'être**
> Un petit durcissement à coût nul : `Object.freeze(...)` ou le typer `Readonly<ClockStep>`. Cela transforme « personne ne le modifie aujourd'hui » en « personne _ne peut_ le modifier ». C'est la même philosophie que T6, à toute petite échelle.

## 6. Tests et couverture manquante

### 6.1 Couverture directe existante

`Clock.test.ts` (`packages/glaze/src/core/time/Clock.test.ts`) :

1. normalisation des options vers les valeurs par défaut (`:6-15`) ;
2. accumulation de ticks fractionnaires (`:17-31`) ;
3. mise à l'échelle par la vitesse plus plafond/rejet du retard et récupération (`:33-51`) ;
4. timestamps rétrogrades (`:53-59`) ;
5. pas manuels en file qui se vident en pause (`:61-72`) ;
6. réinitialisation du timestamp à la pause/reprise (`:74-86`) ;
7. vitesse zéro avec pas manuels (`:88-98`) ;
8. reset, discipline de notification et désabonnement (`:100-125`).

`FrameScheduler.test.ts` (`packages/glaze/src/core/time/FrameScheduler.test.ts`) :

1. rendu à la demande avec `clock: null`, y compris `start()` idempotent (`:37-73`) ;
2. présentation continue avec des frames à zéro tick (`:75-117`) ;
3. réveil par pas manuel et retour au sommeil (`:119-143`) ;
4. invalidation préservée à travers une frame (`:145-168`) ;
5. annulation par `stop()`, absence de planification à l'arrêt, `dispose` qui détache l'abonnement à l'horloge (`:170-198`).

Support au niveau d'Engine : chaque test direct d'Engine construit `clock: null` (`packages/glaze/src/core/engine/Engine.test.ts:65,87,333`), et `:323-353` prouve qu'aucune frame n'est planifiée avant `start()`.

### 6.2 Couverture manquante

- **File combinée T2** : aucun test avec des ticks planifiés et manuels dus dans le même `advance` (rien n'affirme ni n'interdit la perte).
- **Pas manuels en marche** au niveau du scheduler : le test de réveil n'utilise qu'une horloge en pause (`packages/glaze/src/core/time/FrameScheduler.test.ts:119-143`).
- **Chemins d'exception** : aucun test qu'un `onFrame` qui lève cale la boucle, que `frameIndex` se fige, ou qu'un `invalidate()` ultérieur récupère (miroir de engine.md §6.2).
- **Deltas après inactivité** : aucun test de `deltaSeconds` après un long sommeil ou un intervalle d'onglet caché, ni des conséquences sur `iFrameRate`/`Fps`.
- **Transitions d'état en pleine boucle** : aucun test au niveau du scheduler de `pause()`/`setSpeed()` appelé depuis `onFrame` (réveil réentrant, section 3.5).
- **Effets de `setTickInterval` sur un accumulateur en cours** : changer l'intervalle laisse l'accumulateur en unités de l'ancien intervalle ; comportement non testé.
- **`requestFrame` qui lève** ou retourne un handle en collision : non testé (react-facade R2 couvre l'analogue côté React).
- **Timing réel** : tous les tests pilotent une file de frames manuelle (`packages/glaze/src/core/time/FrameScheduler.test.ts:7-34`) ; la monotonicité réelle des timestamps RAF, la fusion et le bridage ne sont pas exercés.

Ce sont des observations de couverture, non des affirmations que chaque chemin non testé est défectueux.

> **📘 Note d'architecture — Les tests comme documentation et comme filet**
> Remarque que les tests _existants_ ressemblent à une spécification lisible : « les ticks fractionnaires s'accumulent », « le plafond jette le retard »… Les noms de tests décrivent des _comportements_, pas des fonctions. C'est le bon style. Quant aux manques, ils suivent un schéma net : **le chemin heureux est bien testé, les chemins d'erreur et les interactions ne le sont pas.** Pour progresser : après chaque fonctionnalité, écris un test « que se passe-t-il si… » (exception, valeur extrême, deux mécanismes en même temps). Autre idée : les **tests de propriétés** (par ex. avec `fast-check`) conviennent très bien à une `Clock` : « quelle que soit la suite de `advance`/`pause`/`step`, `ticksDue ≤ 8` et `tickCount` ne décroît jamais » ; l'outil génère des centaines de scénarios à ta place et aurait trouvé T2.

## 7. Usages exhaustifs

### 7.1 Dans `packages/glaze`

| Site                                                      | Usage                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/glaze/src/core/engine/Engine.ts:6-8,87,123-126` | Seule construction de `FrameScheduler` en production ; transmet l'`clock` du consommateur                                                                                                                                                                                                                                                                                              |
| `packages/glaze/src/react/GlazeProvider.tsx:22`           | `new Clock()` par défaut quand la prop est omise                                                                                                                                                                                                                                                                                                                                       |
| `packages/glaze/src/react/hooks.ts:49-51`                 | `useClock()` retourne l'horloge du provider ; lève une erreur avec `clock: null`                                                                                                                                                                                                                                                                                                       |
| `packages/glaze/src/react/Fps.tsx:24-33`                  | Échantillonnage par listener de frame (consomme `FrameInfo`, pas `Clock`)                                                                                                                                                                                                                                                                                                              |
| Conway                                                    | Horloge à 8 ticks/s (`scenarios/conway/Scenario.tsx:20`) ; bascule de pause, pas, pause automatique au montage (`scenarios/conway/Controls.tsx:15-19,35-37,44`)                                                                                                                                                                                                                        |
| SpeedLab                                                  | Horloge à 8 ticks/s (`scenarios/speedlab/Scenario.tsx:19`) ; curseurs de taux de ticks et de vitesse via `setTickInterval`/`setSpeed`, pas, pause (`scenarios/speedlab/Controls.tsx:26-50`) ; affichage de `tickCount`/`frameIndex`/`elapsedSeconds`/`deltaSeconds` (`scenarios/speedlab/Readout.tsx:44-59`) ; `uTickFlash` depuis `ticksDue` (`scenarios/speedlab/Scene.tsx:133-141`) |
| Scénario Shadertoy                                        | `togglePause` ; reset = `clock.reset()` + reset de l'adaptateur + `engine.invalidate()` explicite car une horloge en pause ne rend que sur invalidation (`scenarios/shadertoy/Controls.tsx:15-25`)                                                                                                                                                                                     |
| Scénario post-process                                     | Bascule de pause et pas (`scenarios/post-process/Controls.tsx:9-29`)                                                                                                                                                                                                                                                                                                                   |
| Adaptateur Shadertoy                                      | Association du temps dans `FrameContext` (`core/shadertoy/adapter.ts:105-116`)                                                                                                                                                                                                                                                                                                         |
| Tests                                                     | `publicExports.test.ts:9-10,44-45,57` ; `hooks.test.tsx:29-31` (sonde `useClock`) ; les suites de temps elles-mêmes                                                                                                                                                                                                                                                                    |

### 7.2 Packages externes

| Package             | Usage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automa**          | Possède une `Clock` stable à 8 ticks/s passée au provider (`packages/automa/src/Experiment.tsx:24,68`) ; `useClock` pilote la bascule de pause, un curseur d'intervalle de tick (`setTickInterval(1/value)` gardé par `value >= 1`, curseur `1..64`), la pause automatique au montage et un bouton de pas (`packages/automa/src/components/Controls.tsx:16-28,51,67`) ; `<Fps>` consomme les frames indirectement (`:95`)                                                                                                                                                                                                                                                              |
| **Randomart UI**    | Livre une horloge en pause (`packages/randomart-ui/src/Experiment.tsx:11`) ; lecture/pause et reset d'horloge (`packages/randomart-ui/src/components/controls/PlaybackControls.tsx:12-30`) ; l'export PNG lit `clock.elapsedSeconds` comme temps de rendu (`packages/randomart-ui/src/components/controls/ArtworkActions.tsx:33`) ; l'adaptateur Shadertoy qu'il alimente consomme `elapsedSeconds`/`deltaSeconds`/`frameIndex` (`packages/randomart-ui/src/components/Scene.tsx:47-67`)                                                                                                                                                                                               |
| **Art Canvas**      | Cobweb : horloge par défaut en marche ; bascule de pause (`packages/art-canvas/src/experiments/cobweb/Experiment.tsx:12-17`, `cobweb/Controls.tsx:11-28`). Guilloché : horloge par défaut en marche ; bascule de pause (`guilloche/Experiment.tsx:23,44`, `guilloche/Controls.tsx:35-94`). Folded Space : horloge par défaut en marche ; bascule de pause (`folded-space/Experiment.tsx:12,15`, `folded-space/Controls.tsx:7-12`). Shader Drawing : horloge par défaut en marche ; bascule de pause (`shader-drawing/Experiment.tsx:29,40`, `shader-drawing/Controls.tsx:30-35`). Equalizer : `clock={null}` — rendu purement à la demande, temps figé (`equalizer/Experiment.tsx:18`) |
| **Fracture**        | Les deux expériences Mandelbrot passent `clock={null}` (`packages/fracture/src/experiments/mandelbroot-naive/Experiment.tsx:16`, `packages/fracture/src/experiments/mandelbroot-pertubation/Experiment.tsx:39`) ; elles ne consomment les frames que via `<Fps>`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **apps/playground** | Aucun import direct lié au temps ; monte ce qui précède sous StrictMode                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Les consommateurs externes n'appellent jamais `advance()` ni ne construisent de `FrameScheduler` ; ils rencontrent le temps exclusivement via `useClock` (mutateurs + accesseurs d'instantané), `<Fps>` et les uniforms fournis par l'adaptateur.

### 7.3 Vérifications d'absence

Une recherche sur tout le dépôt de `new Clock(`, `new FrameScheduler(`, `.advance(`, `hasPendingSteps`, `tickIntervalSeconds`, `setTickInterval`, `setSpeed`, `togglePause`, `ticksDue` et `subscribeFrame` dans `packages/` et `apps/` n'a produit aucun site en dehors de ceux listés ci-dessus. Correspondances par simple nom exclues délibérément : `packages/ui/src/scenarios/workbench/Scene.tsx:116` (`speedVal` est un état local sans rapport) et les mentions GLSL de `uTime` dans des packages qui n'importent pas Glaze.

> **📘 Note d'architecture — L'usage réel est la meilleure documentation**
> Cette section révèle un fait précieux : _personne en dehors du module n'appelle `advance()`_. Quand l'usage réel est plus étroit que l'API exposée, c'est l'occasion de **réduire l'API** (voir T6). Moins il y a de surface publique, moins tu as de comportements à maintenir et à ne pas casser. Dans une lib, chaque export public est une promesse : n'en fais pas plus que nécessaire.

## 8. Propositions de glossaire

`docs/GLOSSARY.md` définit déjà **Clock**, **Simulated time**, **Tick**, **Tick interval**, **Ticks due**, **Frame**, **Frame scheduler**, **Invalidate** et **Cadence** (`docs/GLOSSARY.md:60-96`) ; `packages/glaze/docs/GLOSSARY.md` n'a que **Render gate** (`packages/glaze/docs/GLOSSARY.md:10`). Propositions, alignées sur les définitions existantes et indépendantes de l'implémentation :

- **Tick cap** (plafond de ticks) : nombre maximal de ticks livrés dans une frame (actuellement 8). Les ticks planifiés en excès sont jetés, non différés.
- **Backlog** (retard accumulé) : ticks planifiés non exécutés accumulés quand la présentation est plus lente que le taux de ticks. Politique : jetés une fois le plafond dépassé, de sorte qu'une simulation prend du retard sur le temps simulé au lieu de rattraper en rafale.
- **Manual step** (pas manuel) : tick explicitement mis en file par un consommateur (`Clock.step`) qui s'exécute même en pause ou à vitesse zéro, au plus 8 par frame.
- **Render on demand** (rendu à la demande) : comportement du scheduler quand le temps est figé : ne rendre qu'après invalidation ou pas manuels, puis dormir.
- **Frozen clock** (horloge gelée) : scheduler configuré avec `clock: null` : aucun tick, aucun temps écoulé, piloté uniquement par invalidation.
- **Presentation delta** (delta de présentation) : secondes réelles entre les frames rendues (`FrameInfo.deltaSeconds`) ; distinct de l'intervalle de tick et du temps écoulé simulé.
- **Frame index** (index de frame) : nombre de frames rendues en base zéro ; pas des ticks ; non affecté par le reset du pipeline.
- **Tick count** (compteur de ticks) : ticks livrés cumulés depuis la construction ou le reset de l'horloge ; peut être en retard sur le temps écoulé après un rejet de retard.

> **📘 Note d'architecture — Un vocabulaire partagé est une partie de l'architecture**
> Ce glossaire n'est pas décoratif : plusieurs défauts de cet audit viennent d'ambiguïtés de sens (`tickCount` : dus ou livrés ? `deltaSeconds` : réel ou simulé ?). Nommer précisément les concepts (« delta de présentation » ≠ « intervalle de tick » ≠ « temps simulé ») réduit les bugs _avant_ d'écrire du code. Une habitude utile : quand tu hésites sur un nom, c'est que le concept n'est pas encore clair dans ta tête. Clarifie le concept, le nom suivra.

## 9. Questions de politique réservées à l'auteur

1. La somme plafonnée dans `advance` doit-elle abandonner des ticks manuels explicitement mis en file (T2), ou les ticks manuels doivent-ils être exemptés du plafond / différés comme sur le chemin en pause ?
2. La politique « jeter tout l'accumulateur en cas de débordement » (T4) est-elle voulue, ou le reste sous-tick doit-il survivre à un débordement ?
3. Le delta de présentation doit-il être borné après une inactivité (T3), et si oui à quelle valeur — ou l'écart brut est-il la sémantique voulue pour `uFrameDelta`/`iTimeDelta` ?
4. `tickCount` doit-il compter les ticks livrés (actuel) ou dus, sachant que les deux divergent après un rejet de retard ?
5. `Clock.advance` est-il censé être une API interne au scheduler (T6), ou un point d'entrée public supporté pour un temps piloté par le consommateur ?
6. `FrameScheduler` doit-il intercepter les exceptions de `onFrame` (sauter, rapporter, replanifier) — le côté temps de la question 1 de engine.md ?
7. `Engine` doit-il exposer une pause sans dispose (`stop()` du scheduler), alors qu'Engine n'offre actuellement ni l'un ni l'autre (engine.md F11) ?
8. Partager une même `Clock` entre plusieurs canvases sous un même provider est-il une configuration supportée (l'horloge stable à la Automa plus react-facade R4) ?

> **📘 Note d'architecture — Savoir distinguer « bug » et « décision »**
> Cette section est précieuse : elle transforme des défauts potentiels en _décisions que tu dois prendre_. Une partie du métier d'architecte est exactement ça : repérer les endroits où le code fait un choix _implicite_ et le rendre _explicite_. Pour chaque question, une approche simple : (1) écris ce que tu veux, (2) écris pourquoi, (3) ajoute un test qui verrouille ce choix, (4) mets une ligne dans la doc. Même si tu changes d'avis plus tard, tu sauras ce que tu avais décidé.

## 10. Vérifications croisées pour les autres audits

- **Engine** : la séquence en sept étapes du scheduler dans engine.md §3.3 correspond à `FrameScheduler.ts:97-136`, y compris « efface dirty avant d'appeler Engine » (`packages/glaze/src/core/time/FrameScheduler.ts:124-125` tel que cité là). L'affirmation d'Engine selon laquelle tous les tests directs d'Engine utilisent `clock: null` est revérifiée à `packages/glaze/src/core/engine/Engine.test.ts:65,87,333`. Le mécanisme de calage du scheduler de Engine F1 est confirmé ici comme T1.
- **Reset d'Engine** : engine.md F6 indique que `Engine.reset()` laisse l'état d'horloge/d'index de frame tranquille — cohérent avec le fait que `Clock.reset()` n'est atteignable que via les contrôles des scénarios (`packages/glaze/src/scenarios/shadertoy/Controls.tsx:19-25`, `packages/randomart-ui/src/components/controls/PlaybackControls.tsx:24-30`).
- **React** : react-facade R3 (un changement d'identité de `frameUniforms` ne réveille pas un scheduler en pause/horloge nulle) découle directement de la condition de sommeil de la section 3.4. Le comportement vide/inactif du FPS en R7 est cohérent avec le premier delta nul et le delta d'inactivité non borné (T3). Aucune contradiction trouvée.
- **uPointerPosition.md** : son affirmation que plusieurs événements de pointeur fusionnent en une frame rendue cite ce domaine (`FrameScheduler.ts:51-55,90-109` dans ce rapport) — confirmée : un handle, un drapeau dirty, le dernier état gagne.
- **Pipeline** : la jonction `ticksDue → répétition des passes tick` (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:704-716`) devrait être décrite dans pipeline.md ; y noter que les passes de tick répétées partagent des valeurs d'environnement identiques (section 3.6).
- **Shadertoy** : `iTimeDelta`/`iFrameRate` héritent du pic d'inactivité de T3 ; shadertoy.md devrait énoncer le comportement de réinitialisation de la moyenne glissante après inactivité (`packages/glaze/src/core/shadertoy/adapter.ts:89-103`).
- **Scénarios** : SpeedLab est le contrat observable de la sémantique du plafond/de la vitesse (`packages/glaze/src/scenarios/speedlab/Controls.tsx:94-110`) ; scenarios.md ne devrait pas décrire de pertes de ticks (T2) puisqu'aucun scénario n'atteint aujourd'hui la condition de retard combiné.

## Confirmation d'achèvement

Ce rapport est complet et autonome pour `packages/glaze/src/core/time/**` et ses jonctions avec Engine/scénarios/consommateurs. Chaque citation `file:line` ci-dessus a été vérifiée contre l'arbre de travail actuel pendant cette session ; les formules sont délimitées ; **Vérifié dans le code** est distingué d'**Interprétation** partout ; aucun fichier source, de test ou de configuration n'a été lu-modifié, et aucune commande génératrice d'artefact n'a été exécutée.

**Principaux défauts vérifiés, par gravité :**

- **High** — T1 : une exception dans un callback de frame arrête la replanification du scheduler (animation calée, pas d'avance de `frameIndex`, aucune voie de diagnostic) ; partagé avec engine.md F1 / react-facade R1.
- **Low** — T2 : les ticks planifiés + manuels au-dessus du plafond de 8 sont silencieusement perdus au lieu d'être différés ; non testé.
- **Low** — T3 : le delta de présentation n'est pas borné après une inactivité/retour d'onglet ; fait un pic sur `uFrameDelta`/`iTimeDelta`, effondre momentanément `iFrameRate` et produit un échantillon FPS erroné.
- **Low** — T4 : le débordement du plafond jette aussi le reste conservé de l'accumulateur.
- **Low** — T5 : la notification des listeners d'horloge n'a pas d'isolation d'erreur et itère un `Set` en direct.
- **Low** — T6 : la base de temps de l'horloge est une convention non appliquée (`advance` public, `scheduler.clock` public).

---

# Annexe (ajout pédagogique) — Ce que cet audit t'apprend sur l'architecture

> Cette annexe n'existe pas dans l'audit d'origine. Elle résume les leçons transversales et propose un ordre de travail réaliste pour un projet personnel.

## A. Ce que ton code fait déjà bien (à garder comme réflexes)

1. **Cœur pur + coquille impérative.** `Clock` calcule, `FrameScheduler` agit. Ça rend la logique testable sans navigateur.
2. **Dépendances injectables.** `requestFrame`/`cancelFrame` en options : testabilité gratuite.
3. **Cycle de vie explicite et idempotent.** `start`/`stop`/`dispose`, sans danger si appelés plusieurs fois.
4. **Décisions commentées.** Le plafond de 8, la politique de retard, l'ordre `dirty` avant `onFrame` : chaque choix non évident a une explication dans le code.
5. **Tests qui décrivent des comportements**, pas des fonctions.
6. **Vocabulaire précis** (unités dans les noms, glossaire).

## B. Les cinq schémas de défauts à reconnaître

| Schéma                                              | Où il apparaît | Question à te poser                                                   |
| --------------------------------------------------- | -------------- | --------------------------------------------------------------------- |
| Le chemin d'erreur est oublié                       | T1             | « Que se passe-t-il si ça lève une exception ici ? »                  |
| Deux mécanismes qui interagissent sans test         | T2             | « Que se passe-t-il quand A et B arrivent en même temps ? »           |
| Une règle qui n'existe que dans la tête de l'auteur | T6             | « Le code _empêche-t-il_ l'erreur, ou je compte sur la discipline ? » |
| Valeur non bornée                                   | T3             | « Quelle est la pire valeur possible, et qu'est-ce qui casse ? »      |
| Choix implicite d'une politique                     | T2, T4         | « Est-ce une décision ou un accident ? Où est-ce écrit ? »            |

## C. Ordre de travail suggéré (du plus rentable au moins urgent)

1. **T1 — gérer les exceptions de frame.** Seul défaut High. Décide d'une politique (rapporter + s'arrêter, ou rapporter + continuer avec disjoncteur), implémente-la avec `try/catch/finally`, ajoute un test « onFrame lève → que se passe-t-il ».
2. **Écrire le test du cas combiné T2**, _avant_ de décider de le corriger. Un test qui documente le comportement actuel est déjà utile.
3. **T6 — réduire la surface publique.** Introduis un type `ClockControls` pour `useClock()`. Pour une lib, c'est le meilleur rapport effort/bénéfice à long terme.
4. **T5 — copier le `Set` avant d'itérer** (une ligne), et décider si les erreurs de listeners sont rapportées ou relancées.
5. **T3, T4 — après décision de politique** (questions 2 et 3 de la section 9). Pas d'urgence : écris d'abord ce que tu veux.
6. **Tests manquants de la section 6.2**, par ordre d'intérêt : exceptions, réentrance, deltas après inactivité, `setTickInterval` en cours d'accumulation.

## D. Conseils pour un projet d'apprentissage

- **Fais des erreurs, mais écris-les.** Un fichier `DECISIONS.md` (une ligne par décision : contexte, choix, raison, date) vaut de l'or quand tu reviens sur ton code des mois plus tard. C'est exactement ce que cet audit reconstitue après coup.
- **N'optimise pas l'architecture avant d'avoir une douleur.** Aucun de ces défauts n'est urgent pour un projet personnel (un seul est « High », et seulement quand un shader plante). Corrige ce qui te fait mal ou ce qui t'enseigne quelque chose.
- **Une correction à la fois, avec un test.** Écris le test qui échoue, corrige, vérifie qu'il passe. Tu apprends à la fois le design et la discipline de test.
- **Relis les audits comme des cours.** Chaque défaut est un exemple concret d'un principe général : lis la note d'architecture, puis cherche le même schéma dans une _autre_ partie de ta lib (l'audit mentionne que `EngineStore` a le même problème de listeners que T5).

## E. Pour aller plus loin (lectures)

- _Fix Your Timestep_ (Glenn Fiedler) : l'accumulateur à pas fixe et la spirale de la mort.
- _Game Programming Patterns_ (Robert Nystrom, gratuit en ligne) : chapitres « Game Loop », « Observer », « State ».
- _A Philosophy of Software Design_ (John Ousterhout) : API étroites, « deep modules ».
- Documentation de `fast-check` : tests de propriétés, adaptés à `Clock`.
