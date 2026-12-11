# Audit du pipeline Glaze et des uniforms — version française annotée

> **À propos de ce document.** C'est la traduction française de l'audit `pipeline.md`, enrichie pour un usage pédagogique. Les sections techniques (1 à 4, 6 à 10) sont traduites fidèlement. Les sections **5** (défauts) et **11** (leçons d'architecture) sont augmentées de blocs **🎓 Principe d'architecture** et **🛠 Solution recommandée** : ce sont des ajouts de cette version, absents de l'audit original. Les chemins de fichiers et numéros de ligne sont ceux de l'audit original (arbre de travail au moment de l'audit) et n'ont pas été modifiés.
>
> **Un mot sur le ton.** Cet audit est plutôt bon, et ta lib aussi : la séparation description/exécution, la validation pure avant toute allocation GPU, le nettoyage complet en cas d'échec et les tests de séquences d'appels sont des choix solides. Les défauts listés sont presque tous de niveau « Faible » à « Moyen » et sont typiques d'un projet qui grandit. Aucun n'est une faute de débutant : ce sont les sujets que rencontre tout projet de rendu qui mûrit.

---

## Sommaire

1. Objectif, en termes simples
2. API publique et exemples réels du dépôt
3. Fonctionnement interne et flux de données complet
4. Conventions
5. Pièges, limitations et défauts (avec solutions recommandées)
6. Tests et couverture manquante
7. Usages exhaustifs
8. Propositions de glossaire
9. Questions de politique réservées à l'auteur (avec recommandations)
10. Vérifications croisées avec les autres audits
11. **Leçons d'architecture à retenir** _(ajout)_
12. **Feuille de route priorisée** _(ajout)_

---

## Périmètre et niveau de preuve

Cet audit couvre tous les fichiers sous `packages/glaze/src/core/pipeline/**` :

- `types.ts` — les types de description déclarative (`packages/glaze/src/core/pipeline/types.ts:1-63`) ;
- `Uniforms.ts` — le magasin partagé de valeurs d'uniforms (`packages/glaze/src/core/pipeline/Uniforms.ts:1-52`) ;
- `PipelineRuntime.ts` — l'exécuteur WebGL2 (`packages/glaze/src/core/pipeline/PipelineRuntime.ts:1-799`) ;
- les trois suites de tests : `PipelineRuntime.test.ts` (`:1-204`), `PipelineRuntime.behavior.test.ts` (`:1-409`) et `Uniforms.test.ts` (`:1-36`).

Engine, time, Shadertoy, React et les scénarios ne sont couverts que dans la mesure nécessaire pour établir le comportement observable du pipeline ; leurs audits complets sont dans [engine.md](./engine.md), [time.md](./time.md), [shadertoy.md](./shadertoy.md), [react-facade.md](./react-facade.md) et [scenarios.md](./scenarios.md) (scénarios en attente au moment de la rédaction). Il s'agit d'un **audit statique** : le code source et les tests ont été lus, mais aucun test, navigateur ni programme GPU n'a été exécuté. Les citations de lignes renvoient à l'arbre de travail courant.

- **Vérifié dans le code** : établi directement par le source, un test ou un site d'appel du dépôt.
- **Interprétation** : conséquence, risque ou jugement de conception déduit ; ce n'est pas une affirmation sur l'intention de l'auteur.
- **Preuve statique d'appel WebGL** : le code a été montré comme _émettant_ un appel GL avec certains arguments. Sauf mention contraire, rien n'a été validé sur un vrai driver : les tests à base de mocks exercent des séquences d'appels, pas le comportement GPU. Les affirmations sur les effets côté GL (par exemple quels appels génèrent `INVALID_OPERATION`) viennent de la spécification WebGL/OpenGL ES et sont marquées « basé sur la spec » ; elles n'ont pas été reproduites sur du matériel.

Le jargon est expliqué à sa première apparition ; des définitions canoniques sont proposées en section 8.

---

## 1. Objectif, en termes simples

Le module pipeline transforme une **description** — des données simples qui disent _quelles passes dessinent, dans quel ordre, en lisant et écrivant quelles textures hors écran_ — en véritables appels de dessin WebGL2, et recommence à chaque frame rendue :

1. **`Uniforms`** est un petit magasin clé/valeur observable pour les paramètres de shader qui vivent hors du canvas (valeurs de sliders, nombres d'itérations). Il ne sait rien de WebGL (`Uniforms.ts:11-14`).
2. **`PipelineRuntime`** valide une `PipelineDescription`, compile une fois ses ressources et ses programmes de shader, puis les exécute à chaque appel de `render()` en imposant l'ordre des passes, la cadence (`init`/`tick`/`frame`), les liaisons d'unités de texture et les échanges ping-pong de rétroaction. Sa JSDoc de classe énonce exactement ce contrat (`PipelineRuntime.ts:561-564`).

Le runtime est volontairement étroit : il reçoit un _environnement de frame_ déjà construit (résolution, temps, vue, pointeur — engine.md §3.5) et un nombre de ticks, et il dessine. Il ne décide pas _quand_ rendre (c'est `FrameScheduler`, time.md §3), ne touche pas au DOM et n'interprète pas les coordonnées.

En production, `Engine` est le seul appelant du constructeur : il construit le runtime avec la description et les uniforms du consommateur, et relaie ses invalidations au scheduler (`packages/glaze/src/core/engine/Engine.ts:113-126`). Les consommateurs React n'y accèdent que via `<GlazeCanvas pipeline={…}>` (`packages/glaze/src/react/GlazeCanvas.tsx:35-45`).

> 🎓 **Ce que tu fais déjà bien.** Cette séparation en trois rôles (_décrire_ → _valider/compiler_ → _exécuter_) est un patron classique et sain : la description est de la donnée pure, donc testable, sérialisable, comparable. Garde-la.

---

## 2. API publique et exemples réels du dépôt

### 2.1 Surface du package

La table d'exports expose tout le répertoire via `./core/pipeline/*` (`packages/glaze/package.json:11-17`), et le test de fumée des exports publics importe `PipelineRuntime` et `Uniforms` via les chemins du package (`packages/glaze/src/tests/publicExports.test.ts:4-5,39-40`). Les types de description sont consommés sous la forme `@repo/glaze/core/pipeline/types` par tous les consommateurs listés en section 7.

`types.ts` exporte :

| Export                   | Signification                                                                                           | Preuve                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `PassCadence`            | `'init' \| 'tick' \| 'frame'` — quand une passe s'exécute                                               | `types.ts:3`                                            |
| `ResourceWrap`           | `'repeat' \| 'clamp'` — comportement de bord d'une texture de ressource                                 | `types.ts:5`                                            |
| `ResourceFormat`         | `'rgba8' \| 'rg32f'` — cible de rendu ping-pong ou texture de données alimentée par le CPU              | `types.ts:51`                                           |
| `ResourceDescription`    | Texture hors écran déclarée : `id`, `width`, `height`, `wrap`, `format` optionnel                       | `types.ts:7-13` fusionné avec `:53-63` (voir défaut P4) |
| `PassRead`               | Lie un nom d'uniform sampler à un id de ressource                                                       | `types.ts:15-19`                                        |
| `PassTarget`             | `'screen'` ou `{ resource }`                                                                            | `types.ts:22`                                           |
| `PassBlend`              | `'alpha'` — composition en alpha droit (straight alpha) ; l'absence remplace la cible                   | `types.ts:24-25`                                        |
| `PassDescription`        | Une étape de shader : `id`, `cadence`, `fragmentShader`, `reads` optionnel, `target`, `blend` optionnel | `types.ts:27-36`                                        |
| `PipelineDescription`    | `resources?` + `passes` — le graphe entier sous forme de données                                        | `types.ts:38-42`                                        |
| `PipelineRuntimeOptions` | `gl`, `description`, `uniforms` optionnel, `onInvalidate` optionnel                                     | `types.ts:44-49`                                        |

`Uniforms.ts` exporte `UniformValue` (un `number` ou un tuple readonly de 2/3/4 nombres, `Uniforms.ts:2-6`), `UniformChangeListener` (`:9`) et la classe `Uniforms` (`:15-52`).

`PipelineRuntime.ts` n'exporte que la classe `PipelineRuntime` (`PipelineRuntime.ts:565`).

### 2.2 `Uniforms`

| API                          | Comportement vérifié                                                    | Exemple réel du dépôt                                                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new Uniforms(initial?)`     | Copie le record dans une `Map` interne (`Uniforms.ts:19-23`)            | `new Uniforms({ uGridSize: [128, 128], uBrushRadius: 1.5, uShowGrid: 0 })` (`packages/glaze/src/scenarios/conway/Scenario.tsx:21-23`)                   |
| `get(name)`                  | Retourne la valeur stockée ou `undefined` (`:25-27`)                    | Fracture ne relit rien ; Fracture _écrit_ `uMaxIterations`/`uRefLength` (`packages/fracture/src/experiments/mandelbroot-pertubation/Scene.tsx:104-105`) |
| `set(name, value, options?)` | Stocke toujours ; notifie les listeners sauf `notify: false` (`:29-34`) | Chaque slider : `uniforms.set('uIntensity', value)` (`packages/glaze/src/scenarios/post-process/Controls.tsx:17-20`)                                    |
| `entries()`                  | Itérable de `[name, value]` dans l'ordre d'insertion (`:36-38`)         | Seul `PipelineRuntime.draw` l'itère en production (`PipelineRuntime.ts:524`)                                                                            |
| `onChange(listener)`         | Ajoute un listener, retourne un désabonneur (`:40-45`)                  | Seul le runtime s'abonne en production (`:592-594`)                                                                                                     |

Il n'existe pas d'API de suppression : une fois défini, un nom reste dans le magasin pour toute la vie de l'objet (**Vérifié dans le code**, `Uniforms.ts:16-51`).

### 2.3 `PipelineRuntime`

| API                                       | Comportement vérifié                                                                                                                                           | Exemple réel du dépôt                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new PipelineRuntime(options)`            | Valide la description, crée le VAO, compile ressources et passes ; nettoie tout en cas d'échec et relance l'erreur (`PipelineRuntime.ts:576-595`)              | Seul `Engine` le construit en production (`Engine.ts:115-121`)                                                                                    |
| `uniforms`                                | Référence publique readonly vers le magasin utilisé au dessin ; par défaut un `Uniforms` neuf (`:566,580`)                                                     | Non lu à l'extérieur dans le dépôt ; Engine y passe l'instance du provider (`Engine.ts:118`)                                                      |
| `isDisposed`                              | Getter sur le drapeau interne (`:597-599`)                                                                                                                     | Vérifié dans le test de disposal (`PipelineRuntime.behavior.test.ts:353`)                                                                         |
| `reset()`                                 | Ré-arme les passes `init` pour le prochain rendu et invalide ; sans effet si disposé (`:601-608`)                                                              | `Engine.reset()` y délègue (`Engine.ts:159-164`) ; le bouton Reset de Conway l'atteint (`packages/glaze/src/scenarios/conway/Controls.tsx:31-33`) |
| `render(ticksDue, environment?)`          | Exécute le pipeline une fois ; lève une erreur si disposé ; lève avant tout dessin si une clé d'environnement duplique une clé du magasin (`:610-636`)         | Appelé une fois par frame rendue depuis `Engine.renderFrame` (`Engine.ts:326`)                                                                    |
| `dispose()`                               | Idempotent ; se désabonne de `Uniforms` et supprime tous les objets GPU (`:638-645,786-799`)                                                                   | `Engine.dispose()` (`Engine.ts:268-283`), déclenché par le nettoyage React (`GlazeCanvas.tsx:65-69`)                                              |
| `uploadResource(id, data, width, height)` | Remplace le contenu d'une ressource de données `rg32f` et invalide ; lève une erreur pour un id inconnu/non-données ; no-op silencieux si disposé (`:647-657`) | Fracture envoie son orbite de référence CPU via `Engine.uploadResource` (`Scene.tsx:97-105`)                                                      |

`onInvalidate` est l'unique callback par lequel le runtime demande une nouvelle frame : changements d'uniforms (`:592-594`), `reset()` (`:607`) et uploads réussis (`:656`) le déclenchent tous. Engine le branche sur `scheduler.invalidate()` (`Engine.ts:119`).

---

## 3. Fonctionnement interne et flux de données complet

### 3.1 Construction : validation, puis compilation

Le constructeur exécute trois phases (`PipelineRuntime.ts:576-595`) :

1. **Validation pure** (`:577`, implémentée en `:58-169`) — aucun appel GL :
    - chaque ressource a un id non vide et des `width`/`height` entiers positifs (`:58-71`) ; les ids sont uniques (`:73-87`) ;
    - les ids de passes sont non vides et uniques (`:89-103`) ;
    - chaque cible et chaque lecture de passe référence une ressource déclarée (`:105-115`, `:117-137`) ; une passe ne peut pas déclarer deux fois le même uniform sampler (`:125-129`) ;
    - restrictions de blend : une passe `blend` ne peut pas lire sa propre cible (`:151-156`), ne peut pas avoir la cadence `init` (`:157-161`) et ne peut pas cibler une ressource de données `rg32f` (`:162-166`). La règle sur les ressources de données n'est appliquée **que pour les passes blend** — voir défaut P1.
2. **Création du VAO** (`:582`) — un vertex array object par runtime (`:553-559`).
3. **Compilation dans un `try`** (`:584-590`) : ressources d'abord (`:659-668`), puis passes (`:670-694`). Toute exception déclenche `releaseGpuResources()` (`:786-799`) puis relance l'erreur : un runtime partiellement construit ne fuit rien (vérifié par les tests d'échec de compilation et de framebuffer incomplet, `PipelineRuntime.behavior.test.ts:363-408`).

Ce n'est qu'après une compilation réussie que le runtime s'abonne à `Uniforms.onChange` et relaie les notifications vers `onInvalidate` (`:592-594`).

> 🎓 **Bonne pratique déjà appliquée : « valider d'abord, allouer ensuite ».** Séparer la validation pure (pas d'effet de bord) de l'allocation de ressources coûteuses rend les erreurs rapides, peu chères et faciles à tester. C'est exactement ce qu'on recommande.

### 3.2 Compilation des ressources : ping-pong RGBA8 contre données RG32F

`compileResources` choisit l'une de deux formes par ressource déclarée (`PipelineRuntime.ts:659-668`) :

- **Défaut (`rgba8`, ou tout `format` autre que `'rg32f'`)** — une `CompiledResource` : _deux_ paires texture+framebuffer complètes, `front` et `back` (`:259-298`, construites par `createTexturePair` en `:246-257`). Les textures sont allouées avec `texImage2D(…, RGBA8, w, h, …, RGBA, UNSIGNED_BYTE, null)` (`:181-192`), un filtrage min/mag `NEAREST` (`:193-194`) et le mode de wrap déclaré (`REPEAT` ou `CLAMP_TO_EDGE`, `:171-173,196-198`). Chaque texture reçoit un framebuffer avec `COLOR_ATTACHMENT0`, et la complétude est vérifiée immédiatement — un framebuffer incomplet est supprimé et provoque une erreur (`:203-223`).
- **`format: 'rg32f'`** — une `CompiledDataResource` : une _seule_ texture, pas de framebuffer (`:300-352`). Elle est allouée en `RG32F`/`RG`/`FLOAT` et forcée en `NEAREST` car le filtrage linéaire des flottants 32 bits n'est pas garanti (commentaire en `:325`). Elle est faite pour être écrite depuis le CPU via `uploadResource` et seulement _lue_ par les passes — sa JSDoc de type dit « jamais ciblée par une passe » (`types.ts:58-61`).

Les données d'initialisation valent `null` dans les deux cas : la spécification GL initialise la mémoire de texture à zéro. Rendre dans une texture `rg32f` est impossible par construction car `requireResource` n'accepte que des `CompiledResource` (`:770-776`).

### 3.3 Compilation des passes : triangle plein écran, programmes, uniforms actifs

Pour chaque passe déclarée, `compilePasses` (`PipelineRuntime.ts:670-694`) :

1. rejette les passes dont le nombre de `reads` dépasse `MAX_TEXTURE_IMAGE_UNITS` (`:671-683` ; la lecture du paramètre est défensive — un résultat non positif ou non numérique est traité comme « illimité », `:672-675`) ;
2. compile un `CompiledPassProgram` : le vertex shader plein écran fixe plus le fragment shader de la passe (`:493-515`). Les objets shader sont toujours supprimés dans un bloc `finally`, y compris en cas d'échec de link (`:501-512`) ; les échecs de compilation et de link suppriment l'objet fautif et lèvent une erreur avec l'id de la passe et le log d'info (`:354-399`) ;
3. collecte les **uniforms actifs** du programme — ceux que le compilateur GLSL a conservés — dans une map nom→(location, type) (`:401-425`) ;
4. précalcule les liaisons de samplers : la lecture _i_ d'une passe est liée à l'unité de texture _i_, en repartant de 0 pour chaque passe (`:691`).

Le vertex shader partagé n'a besoin d'aucun vertex buffer : il dérive les positions de `gl_VertexID` (`:15-24`). Évalué par sommet :

```text
id 0 → (x, y) = (-1, -1)
id 1 → (x, y) = ( 3, -1)
id 2 → (x, y) = (-1,  3)
```

(`(id & 1) << 2 - 1` et `(id & 2) << 1 - 1`, `PipelineRuntime.ts:17-23`.) Le triangle sur-couvre le carré de clip `[-1,1]²`, donc chaque fragment de chaque viewport est produit par `drawArrays(TRIANGLES, 0, 3)` (`:545`). Le commentaire source « three vertices cover [-1, 1]^2 » sous-estime la couverture — sans conséquence, mais pas littéralement ce que disent les coordonnées (**Vérifié dans le code** pour les coordonnées ; l'écart de commentaire est une remarque de documentation).

### 3.4 `render()` : le chemin d'une frame

`render(ticksDue, environment = {})` (`PipelineRuntime.ts:610-636`) exécute, dans l'ordre :

1. **Vérification de disposal** — lève `'PipelineRuntime has been disposed…'` (`:611-613`).
2. **Vérification de collision magasin/environnement** (`:615-622`) — pour _chaque_ clé d'environnement, si `uniforms.get(name)` est défini, lève une erreur avant tout dessin. Cela couvre aussi les clés qu'aucun shader ne déclare ; c'est la moitié côté pipeline de engine.md F2. Verrouillé par un test (`PipelineRuntime.behavior.test.ts:261-275`, qui vérifie aussi zéro dessin).
3. **Liaison du VAO** (`:624`).
4. **Passes init** — si `needsInit` (vrai après la construction et après `reset()`), exécute toutes les passes de cadence `'init'` dans l'ordre de déclaration, puis efface le drapeau (`:626-629`, boucle en `:696-702`). Si une passe init lève une erreur, le drapeau reste vrai : le rendu suivant ré-exécute _toutes_ les passes init depuis le début.
5. **Passes frame et tick** (`:704-717`) — toujours dans l'ordre de déclaration : chaque passe `'frame'` s'exécute une fois ; chaque passe `'tick'` s'exécute `ticksDue` fois :

```text
pour chaque pass (ordre de déclaration):
    si pass.cadence == 'frame': executePass(pass)
    si pass.cadence == 'tick':  répéter ticksDue fois: executePass(pass)
```

C'est la couture `ticksDue → répétition des passes tick` signalée par time.md §10 : l'environnement est construit une fois par frame rendue (Engine.ts `:321-324`), donc les exécutions répétées d'une passe tick reçoivent des valeurs d'uniforms **identiques** — il n'y a ni temps par tick, ni index de frame, ni compteur de ticks dans le pipeline. Conway et Automa l'acceptent par construction (chaque tick est un pas d'automate cellulaire pur lisant l'état ping-pong) ; SpeedLab existe pour rendre ce découplage visible (time.md §3.6).

6. **Restauration d'état** — délie le VAO, lie le framebuffer par défaut, désactive `BLEND` (`:633-635`).

`ticksDue` n'est pas validé : pour une valeur fractionnaire, la boucle ferait `ceil(ticksDue)` exécutions, et une valeur négative donne zéro. En production la valeur vient toujours de `Clock.advance`, qui arrondit à l'entier inférieur et plafonne à 8 (`packages/glaze/src/core/time/Clock.ts:181,202`) : c'est donc un entier non négatif (**Vérifié dans le code** côté Clock ; côté pipeline, tout est accepté — noté comme limitation en section 4.8).

### 3.5 Exécution d'une passe : cible, lectures, blend, dessin, échange

`executePass` (`PipelineRuntime.ts:719-727`) exécute cinq étapes :

1. **Détection de rétroaction** — `passReadsTarget` (`:50-56`) est vrai quand la passe cible une ressource qu'elle lit aussi. C'est calculé à partir de la description, pas de l'état runtime.
2. **Liaison de la cible** (`:743-753`) :

```text
target 'screen'                      → bindFramebuffer(null); viewport(0, 0, drawingBufferWidth, drawingBufferHeight)
target { resource }, sans feedback   → bindFramebuffer(front.framebuffer); viewport(0, 0, resource.width, resource.height)
target { resource }, feedback        → bindFramebuffer(back.framebuffer);  viewport(0, 0, resource.width, resource.height)
```

Les passes écran suivent donc toujours le drawing buffer du canvas, tandis que les passes hors écran utilisent les dimensions déclarées fixes de la ressource — le mécanisme derrière engine.md F5 (`uResolution` n'est pas la taille de la cible active).

3. **Liaisons de lecture** (`:755-761`) — pour la lecture _i_, active l'unité de texture `TEXTURE0 + i` et lie la `readingTexture` de la ressource, qui est toujours la texture **front** (`:280-282,333-335`). Toute ressource déclarée peut être lue, y compris les ressources de données `rg32f` (`:778-784`).
4. **État de blend** (`:729-741`) — `'alpha'` active `BLEND` avec `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)` ; tout autre cas désactive explicitement `BLEND`, si bien qu'aucun état ne fuit entre passes (vérifié par le test de séquence d'appels exacte, `PipelineRuntime.test.ts:100-135`).
5. **Dessin et échange** (`:725-726,763-768`) — le programme dessine (section 3.6), puis une passe en rétroaction échange la paire front/back de sa ressource ; les passes sans rétroaction n'échangent jamais.

L'invariant ping-pong, pour une passe en rétroaction :

```text
lit front.texture  →  écrit back.framebuffer  →  swap()
après swap : front contient le contenu le plus récent ; l'ancien front (devenu back) contient la génération précédente
```

(`PipelineRuntime.ts:259-262,284-292`.) L'alternance est verrouillée par le test mock qui vérifie que la texture cible de chaque dessin égale la texture lue du dessin précédent (`PipelineRuntime.behavior.test.ts:182-211`). Les écritures sans rétroaction atterrissent directement dans `front`, ce qui permet aux chaînes de post-traitement fixes (scénario post-process, chaînes d'effets Shadertoy) de lire correctement leur entrée à la passe suivante.

### 3.6 Envoi des uniforms et correspondance GLSL

`CompiledPassProgram.draw` (`PipelineRuntime.ts:517-546`) lie son programme, puis envoie trois groupes dans un ordre fixe :

1. chaque entrée du **magasin** (`uniforms.entries()`), `:524-529` ;
2. chaque entrée de l'**environnement**, `:531-536` ;
3. les liaisons d'**unités de sampler** de la passe via `uniform1i(location, unit)`, `:538-543`.

Seuls les noms présents dans la map d'uniforms actifs du programme sont écrits ; tout le reste — valeurs de magasin ou d'environnement qu'aucun shader ne déclare — est ignoré silencieusement. Comme les clés du magasin et de l'environnement ne peuvent pas se recouvrir (étape 2 de §3.4), l'ordre d'envoi magasin/environnement ne permet pas qu'ils s'écrasent mutuellement.

Chaque valeur passe par `uploadUniformValue` (`:437-491`) selon le **type déclaré du shader** (de type entier ou flottant, `:427-435`) et l'**arité de la valeur** :

| `UniformValue` JS | type flottant (`float`, `vec2..4`) | type entier (`int`, `ivec2..4`, `bool`) |
| ----------------- | ---------------------------------- | --------------------------------------- |
| `number`          | `uniform1f(v)`                     | `uniform1i(trunc(v))`                   |
| `[a, b]`          | `uniform2f(a, b)`                  | `uniform2i(trunc(a), trunc(b))`         |
| `[a, b, c]`       | `uniform3f(…)`                     | `uniform3i(…)`                          |
| `[a, b, c, d]`    | `uniform4f(…)`                     | `uniform4i(…)`                          |

`trunc` est `Math.trunc` — vers zéro (`-1.9 → -1`), verrouillé par le test d'envoi (`PipelineRuntime.behavior.test.ts:213-259`, y compris `uCount: 3.9 → 3`, `uIndices: [1.2, 2.8, -1.9] → [1, 2, -1]`, et un bool recevant `1`). La **largeur** de la valeur n'est jamais comparée à la largeur de l'uniform déclaré ; une discordance émet un appel GL avec la mauvaise arité (par exemple `uniform2f` sur un emplacement `float`), ce qui, selon la spécification GL, génère `INVALID_OPERATION` et laisse l'uniform inchangé (basé sur la spec ; voir P2).

### 3.7 `uploadResource` et ressources de données

`uploadResource(id, data, width, height)` (`PipelineRuntime.ts:647-657`) :

1. retourne silencieusement si disposé (`:648-650` — à comparer avec `render`, qui lève une erreur ; voir P5) ;
2. lève `Resource "…" is not a data resource.` sauf si l'id correspond à une `CompiledDataResource` (`:651-654`) ;
3. délègue à `CompiledDataResource.upload` (`:338-347`), qui vérifie le contrat de longueur

```text
data.length === width * height * 2        // RG = 2 composantes float32 par texel
```

puis _réalloue_ la texture avec `texImage2D(…, RG32F, width, height, …, RG, FLOAT, data)` aux dimensions demandées ; 4. déclenche `onInvalidate` (`:656`).

Les `width`/`height` déclarés initialement d'une ressource de données ne servent qu'à la première allocation ; les uploads peuvent changer la taille définitivement. La Mandelbrot à perturbation de Fracture s'appuie exactement là-dessus : la hauteur de sa texture d'orbite grandit avec la capacité d'itérations (`packages/fracture/src/experiments/mandelbroot-pertubation/referenceOrbit.ts:75-78`, upload en `Scene.tsx:97-105`). `upload` ne valide pas que les nouvelles dimensions sont des entiers positifs, contrairement à la validation de description (`:63-70`) — le cas de taille zéro n'est pas gardé (P3).

### 3.8 `reset()`

`reset()` (`PipelineRuntime.ts:601-608`) met `needsInit = true` et déclenche `onInvalidate`. Rien d'autre ne change : aucune ressource n'est effacée, aucun uniform ni contrôleur n'est touché, et les paires ping-pong gardent leur contenu courant jusqu'à ce qu'une passe init écrase la texture front de la ressource. Le rendu suivant ré-exécute donc toutes les passes `'init'` avant le flux normal frame/tick. C'est la mécanique sous `Engine.reset()`, et la raison pour laquelle cette opération signifie « ré-amorcer les passes init », et non « restaurer l'état initial » (engine.md F6).

### 3.9 `dispose()` et nettoyage après construction partielle

`dispose()` (`PipelineRuntime.ts:638-645`) est idempotent : il lève le drapeau `disposed`, désabonne le listener `Uniforms` (les appels tardifs à `uniforms.set` n'invalident plus) et appelle `releaseGpuResources()` (`:786-799`), qui supprime chaque programme, chaque texture et framebuffer de ressource, et le VAO, puis vide les conteneurs. Le chemin d'échec du constructeur réutilise la même libération (`:587-590`), et les helpers internes nettoient leurs propres allocations partielles à chaque niveau d'imbrication : un framebuffer incomplet supprime son framebuffer (`:216-220`), une ressource en échec supprime sa texture (`:240-243`), une paire back en échec détruit le front (`:251-256`). Tous ces chemins sont couverts par des tests qui vérifient des nombres exacts de suppressions (`PipelineRuntime.behavior.test.ts:344-408`).

Après disposal, le runtime est un objet fermé : `render` lève une erreur (`:611-613`), `reset` et `uploadResource` sont des no-ops silencieux (`:602-604,648-650`).

---

## 4. Conventions

### 4.1 Dimensions et pixels

- Les `width`/`height` des ressources sont des entiers en **texels**, pas en pixels CSS ; ils sont déclarés une fois et fixes pour la durée de vie du runtime, sauf pour les ré-uploads `rg32f` (section 3.7).
- Les passes écran rendent dans le drawing buffer du canvas ; leur viewport est `drawingBufferWidth × drawingBufferHeight` en pixels physiques (`PipelineRuntime.ts:746`), soit `round(cssSize × DPR)` selon Engine (`Engine.ts:38-51`). Les passes hors écran utilisent les texels déclarés de la ressource comme viewport (`:752`).

### 4.2 Formats, canaux, types

| Format             | Stockage                | Canaux               | Créé par                            | Ciblable                            | Écrit par                           |
| ------------------ | ----------------------- | -------------------- | ----------------------------------- | ----------------------------------- | ----------------------------------- |
| `'rgba8'` (défaut) | `RGBA8`/`UNSIGNED_BYTE` | RGBA, normalisé      | `createTexture` (`:181-192`)        | oui (`requireResource`, `:770-776`) | les passes                          |
| `'rg32f'`          | `RG32F`/`FLOAT`         | RG, flottant 32 bits | `CompiledDataResource` (`:313-324`) | non                                 | CPU via `uploadResource` uniquement |

Le design `'rg32f'` évite le rendu vers un flottant et n'a donc pas besoin de `EXT_color_buffer_float` ; l'échantillonnage et l'upload de textures `RG32F` font partie du cœur de WebGL2. Aucune vérification d'extension n'existe dans le module (**Vérifié dans le code** — absence). La précision est laissée au source du shader ; le pipeline n'injecte jamais de qualificateurs `precision` (chaque fragment shader apporte les siens, par exemple `packages/glaze/src/scenarios/conway/brush.glsl:2`, et Fracture ajoute `precision highp sampler2D` pour lire les texels flottants, `fragment.glsl:4`).

### 4.3 Wrap et filtrage

- `wrap: 'repeat'` → `GL.REPEAT` (tore) ; `'clamp'` → `GL.CLAMP_TO_EDGE` ; appliqué à S et T (`:171-173,196-198,328-330`).
- Le filtrage est toujours `NEAREST` en min et mag pour les deux formats (`:193-194,326-327`) ; pas de mipmapping, pas d'option linéaire. Pour `rg32f` c'est requis par la lacune de l'extension float-linear (commentaire `:325`) ; pour `rgba8` c'est une simplification aux conséquences visibles pour le post-traitement à taille fixe (P7).

### 4.4 Ordre des passes et cadence

- Dans un même `render()` : **toutes** les passes init d'abord (ordre de déclaration), puis les passes frame/tick dans l'ordre de déclaration, les ticks étant répétés (`:696-717`). L'entrelacement des déclarations est permis et le test d'exécution verrouille l'ordre exact `init-c, frame-a, tick-b ×2, frame-d` (`PipelineRuntime.behavior.test.ts:143-180`).
- Sens des cadences : `'init'` — une fois après la construction et après chaque `reset()` ; `'tick'` — une fois par tick dû, en partageant l'environnement de la frame ; `'frame'` — une fois par rendu.
- Les passes `init` ne peuvent pas faire de blend (`:157-161`) ; le blend sert aux passes de superposition sur un contenu déjà établi (**Interprétation** pour la justification ; la règle elle-même est **Vérifiée dans le code**).

### 4.5 Unités de texture et samplers

- La lecture _i_ d'une passe est liée à l'unité _i_ ; les unités repartent de 0 à chaque passe ; l'uniform sampler est réglé sur l'index d'unité (`:538-543,755-761,691`).
- Les liaisons d'unités de texture persistent entre passes et frames (rien ne les délie en fin de `render`), ce qui est sans conséquence car chaque passe lie exactement les unités que ses lectures déclarent (**Vérifié dans le code** ; noté comme observation, pas comme défaut).
- La vérification de collision magasin/environnement ne réserve pas les noms de samplers — une valeur de magasin ou d'environnement dont le nom correspond à un uniform sampler est envoyée comme nombre et, selon la spec, génère `INVALID_OPERATION` (P2).

### 4.6 Sémantique front/back

- `front` est toujours ce que lisent les passes ; les passes en rétroaction écrivent `back` puis échangent (`:284-292,763-768`).
- Une ressource utilisée seulement comme cible sans rétroaction n'échange jamais ; sa texture `back` reste inutilisée (zéros). C'est invisible sauf si un consommateur mélange cibles avec et sans rétroaction sur la même ressource — aucune description du dépôt ne le fait (**Vérifié dans le code** par inspection de toutes les descriptions de la section 7).

### 4.7 Blending

`blend: 'alpha'` compose en alpha droit (non prémultiplié) par-dessus le contenu courant de la cible :

```text
rgbOut = src.rgb * src.a + dst.rgb * (1 - src.a)
aOut   = src.a           + dst.a   * (1 - src.a)
```

(Issu de `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)`, `PipelineRuntime.ts:729-741` ; la mathématique GL est basée sur la spec, l'appel est **Vérifié dans le code**.) Sans `blend`, la passe remplace simplement la cible (aucun blend activé, et aucun clear — le triangle plein écran couvre chaque pixel). `types.ts:24` le documente ainsi : « Straight-alpha compositing over the target; absence replaces the target. »

### 4.8 Cycle de vie et politique d'erreur

- **Construction** : valide tout ce qui est peu coûteux, puis alloue ; tout échec libère tous les objets GPU avant de relancer (section 3.9).
- **Échecs à l'exécution de `render()`** — un id ciblable inconnu lève une erreur depuis `requireResource` (`:770-776`) en pleine frame ; le nettoyage de fin de frame en `:633-635` est sauté, si bien que les liaisons VAO/framebuffer et l'état de blend restent tels que la passe fautive les a laissés. L'exception se propage ensuite via `Engine.renderFrame` jusqu'au scheduler, où elle arrête la replanification (time.md T1, engine.md F1) — le pipeline n'ajoute aucun `catch` (**Vérifié dans le code** ; il n'y a aucun `try`/`catch` dans le chemin d'exécution de `render`, `:610-636`).
- **Après disposal** : `render` lève une erreur ; `reset`/`uploadResource` sont silencieux (`:602-604,648-650`).
- **Contrat de `ticksDue`** : entier non négatif, garanti en amont par `Clock.advance` (`Clock.ts:181,202`) ; le pipeline ne l'impose pas lui-même.

---

## 5. Pièges, limitations et défauts

La sévérité reflète l'impact probable pour les consommateurs, pas l'intention de l'auteur. Les doublons inter-domaines gardent l'identifiant de l'autre rapport pour le réconciliateur final.

> Pour chaque défaut ci-dessous, la description (« Vérifié dans le code » / « Interprétation ») est la traduction de l'audit. Les blocs **🎓** et **🛠** sont des ajouts pédagogiques.

### P1 — Moyen : une passe sans blend peut cibler une ressource de données `rg32f` ; la validation passe et le premier rendu échoue

**Vérifié dans le code.** L'interdiction de cibler une ressource de données se trouve à l'intérieur de `if (pass.blend !== undefined)` (`PipelineRuntime.ts:151-167`), donc une passe sans `blend` ciblant une ressource de données traverse la construction sans encombre (son id cible _est_ déclaré, `:105-115`). Au premier rendu, `bindTarget → requireResource` lève `Unknown or non-targetable resource: "…"` car `CompiledDataResource` n'est pas une `CompiledResource` (`:743-753,770-776`). Si la passe fautive a la cadence `'init'`, `needsInit` reste vrai et chaque rendu suivant ré-exécute toutes les passes init avant d'échouer à nouveau (`:626-629`).

La JSDoc de type énonce clairement le contrat voulu : une ressource `rg32f` est « jamais ciblée par une passe » (`types.ts:58-61`). Le validateur ne l'impose que pour le cas blend, et le message d'erreur d'exécution (« Unknown or non-targetable ») décrit mal une ressource _déclarée mais du mauvais type_. L'impact est un échec tardif et légèrement trompeur au lieu d'un échec à la construction ; le rendu ne se corrompt jamais silencieusement. React le fait remonter via `onError` (`GlazeCanvas.tsx:46-53`).

🎓 **Principe d'architecture : « fail fast » et « rendre les états illégaux irreprésentables ».**
Une règle métier (« une ressource de données n'est jamais ciblée ») est ici écrite à trois endroits différents : dans un commentaire, dans un `if` partiel du validateur, et dans le comportement de `requireResource`. Quand une règle est répartie ainsi, elle finit toujours par être appliquée de façon incomplète. Deux niveaux de défense existent : (1) faire échouer le plus tôt possible avec un message clair ; (2) faire en sorte que le compilateur TypeScript interdise l'erreur avant même l'exécution.

🛠 **Solution recommandée.**

_Niveau 1 — correctif minimal (10 minutes)_ : sortir la règle du `if (blend)` et la rendre inconditionnelle, avec un message qui décrit vraiment le problème.

```ts
// dans validateDescription, pour chaque passe
if (typeof pass.target === 'object') {
    const target = resourcesById.get(pass.target.resource);
    if (target?.format === 'rg32f') {
        throw new Error(
            `Pass "${pass.id}" targets data resource "${target.id}" (rg32f). ` +
                `Data resources can only be read by passes and written with uploadResource().`,
        );
    }
}
```

_Niveau 2 — correctif structurel (quand tu es à l'aise)_ : modéliser les deux sortes de ressources comme une **union discriminée**, ce qui est aussi la façon de résoudre P4.

```ts
export type ResourceDescription = RenderTargetResource | DataResource;

interface BaseResource {
    id: string;
    width: number;
    height: number;
    wrap: ResourceWrap;
}
export interface RenderTargetResource extends BaseResource {
    kind?: 'target' /* format: 'rgba8' */;
}
export interface DataResource extends BaseResource {
    kind: 'data';
    format: 'rg32f';
}
```

Avantage : `PassTarget` peut ensuite référencer un id de `RenderTargetResource` seulement, et le runtime n'a plus besoin de deviner la nature d'une ressource en inspectant `format`. Contrepartie : c'est un changement d'API qui touche tous les consommateurs (Fracture) ; à ne faire que si tu en ressens le besoin.

_Test à ajouter_ : un cas « pass sans blend ciblant une ressource rg32f » dans la liste des descriptions invalides de `PipelineRuntime.behavior.test.ts`.

### P2 — Moyen : les discordances de type/largeur d'uniform et les collisions de noms de sampler sont des erreurs WebGL silencieuses ; rien ne consulte `getError`

**Vérifié dans le code.** `uploadUniformValue` choisit l'appel `uniformNf`/`uniformNi` d'après l'arité de la valeur et le type du shader, mais ne compare jamais cette arité à la largeur vectorielle de l'uniform déclaré (`PipelineRuntime.ts:437-491`). Une valeur `vec2` du magasin visant un uniform `float` (ou un `number` visant un `vec2`) émet un appel d'arité erronée qui, selon la spécification GL, génère `INVALID_OPERATION` et laisse l'uniform à sa valeur précédente (basé sur la spec ; non validé sur driver ici). Aucun code du module — ni d'Engine — n'appelle `gl.getError` (**Vérifié dans le code**, absence dans tout le dépôt).

Deux conséquences visibles pour les consommateurs :

1. **Les envois de mauvaise largeur rendent des données périmées/nulles en silence.** Le test de régression de post-traitement de randomart documente le mode de défaillance exact : un `uResolution` déclaré avec le mauvais type GLSL « makes the uniform upload fail with INVALID_OPERATION and leaves it at (0, 0), which turns the effect into a flat or black image » (`packages/randomart-ui/src/postProcessing/effects.test.ts:7-19`) ; engine.md §5 consigne le même cas.
2. **Les noms de samplers ne sont pas réservés.** `collectActiveUniforms` garde les uniforms sampler dans la même map que les uniforms de valeur (`:401-425`, aucun filtre de type), donc une entrée de magasin ou d'environnement nommée comme un uniform de lecture (disons `uState`) est envoyée comme nombre via `uniform1f/2f/…` sur un emplacement `sampler2D` — selon la spec, un `INVALID_OPERATION` ignoré — avant que la bonne liaison d'unité `uniform1i` n'arrive (`:524-543`). Le validateur de description ne peut pas l'attraper car il ne voit jamais le magasin `Uniforms` (`:139-169`), et la vérification de collision au rendu ne compare que les clés du magasin aux clés de l'environnement (`:615-622`).

**Interprétation.** La vérification stricte de collision magasin/environnement (engine.md F2) montre que le projet veut que ces erreurs échouent bruyamment ; l'absence de contrôle de largeur et l'espace de noms de samplers non vérifié laissent un cousin plus discret de la même erreur sans diagnostic.

🎓 **Principe d'architecture : ne jamais avoir d'échec silencieux aux frontières avec un système externe.**
WebGL est une API à _état global_ qui signale les erreurs par un drapeau que tu dois aller lire, et non par des exceptions. C'est un piège connu : si personne ne lit le drapeau, tout « marche » et l'écran reste noir. La règle générale : **à chaque frontière avec un système qui échoue silencieusement, ajoute une couche de diagnostic**. Idéalement activable en développement et gratuite en production.

🛠 **Solution recommandée (par ordre de coût croissant).**

_1. Valider l'arité à l'envoi, en mode dev seulement._ Tu as déjà le type GLSL de chaque uniform actif (`gl.getActiveUniform` te donne `type`). Calcule une fois, à la compilation, la « largeur attendue » et compare à l'envoi :

```ts
// à la collecte des uniforms actifs
interface ActiveUniform {
    location: WebGLUniformLocation;
    type: number;
    size: number;
    width: 1 | 2 | 3 | 4;
    isSampler: boolean;
}

// à l'envoi
const w = Array.isArray(value) ? value.length : 1;
if (info.isSampler)
    throw new Error(
        `Uniform "${name}" is a sampler; it is bound via pass.reads, not set as a value.`,
    );
if (w !== info.width)
    throw new Error(`Uniform "${name}" expects ${info.width} component(s) but received ${w}.`);
```

Cette vérification est peu coûteuse (une comparaison d'entiers) ; tu peux la laisser en production, ou la garder derrière une option `debug`.

_2. Option `debug` qui active `getError`._ Une petite fonction utilitaire appelée après chaque passe quand `debug: true` :

```ts
private checkGlError(context: string): void {
    if (!this.debug) return
    const code = this.gl.getError()
    if (code !== this.gl.NO_ERROR) throw new Error(`WebGL error 0x${code.toString(16)} after ${context}`)
}
```

`gl.getError()` force une synchronisation CPU/GPU, donc ne l'active qu'en dev. Les extensions de type « Spector.js » ou les DevTools WebGL peuvent aussi te montrer ces erreurs sans modifier ton code.

_3. Réserver les noms de samplers._ Dans le validateur de description tu connais déjà tous les noms de `reads` ; au premier `render`, vérifie qu'aucune clé du magasin/environnement n'est dans cet ensemble (c'est la même boucle que la vérification de collision déjà présente).

_Test à ajouter_ : étendre le mock pour qu'il enregistre un drapeau d'erreur (voir section 6) ; sinon tester directement la fonction de validation d'arité, qui est pure.

### P3 — Faible : `uploadResource` accepte des dimensions non positives ou non entières ; un upload de taille zéro émet silencieusement un appel invalide

**Vérifié dans le code.** `CompiledDataResource.upload` ne vérifie que `data.length === width * height * 2` (`PipelineRuntime.ts:338-347`) ; `uploadResource` n'ajoute aucune validation de dimension (`:647-657`). Un upload de `new Float32Array(0)` avec `width = 0, height = 0` passe le contrôle de longueur et appelle `texImage2D` avec des dimensions nulles, ce qui, selon la spécification GL, génère `INVALID_VALUE` (basé sur la spec) — invisible puisque personne ne lit le drapeau d'erreur (P2). La validation de description, elle, exige des entiers positifs (`:63-70`). Des dimensions non entières ou négatives avec un buffer de longueur correspondante atteindraient aussi GL sans validation. Le redimensionnement délibéré (fracture, section 3.7) est légitime ; c'est la borne inférieure qui manque.

🎓 **Principe d'architecture : une règle = un seul endroit (DRY appliqué aux invariants).**
La règle « dimensions = entiers positifs » existe déjà dans le validateur, mais n'est pas réutilisée par `upload`. Chaque fois qu'un invariant est réécrit (ou oublié) à un second endroit, il diverge. Extrais-le dans une fonction nommée.

🛠 **Solution recommandée.**

```ts
function assertTextureSize(label: string, width: number, height: number): void {
    if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
        throw new Error(
            `${label}: width and height must be positive integers (got ${width}×${height}).`,
        );
    }
}
// utilisée par validateDescription ET par CompiledDataResource.upload
```

Ajoute aussi, si tu veux être strict, une borne supérieure `gl.getParameter(gl.MAX_TEXTURE_SIZE)`. _Test_ : upload `0×0`, `1.5×2`, `-1×1` → erreur.

### P4 — Faible : `ResourceDescription` est déclarée deux fois dans `types.ts` (fusion de déclarations accidentelle)

**Vérifié dans le code.** L'interface apparaît en `types.ts:7-13` puis à nouveau en `:53-63` avec un `format?` supplémentaire. TypeScript fusionne les deux déclarations (les membres communs ont des types identiques), donc le type effectif est le type fusionné et tout compile. L'historique git montre que le commit `314445b6` (« gros refactor de tout ») a créé le fichier avec les deux blocs d'un coup. **Interprétation :** un reste de refactor, pas une fusion délibérée — le fichier se lit comme si l'extension `format` avait été greffée et le premier bloc oublié. Risque de maintenance seulement ; aucun effet à l'exécution.

🎓 **Principe d'architecture : la _declaration merging_ de TypeScript est une fonctionnalité puissante pour étendre des types tiers, mais presque toujours un piège pour ses propres types.** Elle masque la source de vérité : en lisant le premier bloc, tu crois connaître le type complet.

🛠 **Solution recommandée.** Fusionner à la main en un seul bloc (30 secondes), et activer la règle ESLint `@typescript-eslint/no-unsafe-declaration-merging` pour que ça ne se reproduise pas. C'est un bon exemple de « petit coup de ménage à coût quasi nul ». Si tu adoptes l'union discriminée de P1, le problème disparaît de lui-même.

### P5 — Faible : la politique d'erreur après disposal est incohérente (`render` lève, `reset`/`uploadResource` sont silencieux)

**Vérifié dans le code.** Après `dispose()`, `render` lève une erreur (`PipelineRuntime.ts:611-613`) tandis que `reset` (`:602-604`) et `uploadResource` (`:648-650`) retournent silencieusement. Engine reproduit la même asymétrie dans sa propre façade et la teste là (`Engine.test.ts:393-411`). **Interprétation :** les variantes silencieuses ont du sens pour les courses de démontage React, mais la scission n'est pas documentée au niveau pipeline, et seul `render`-après-dispose est couvert par un test pipeline (`PipelineRuntime.behavior.test.ts:360`).

🎓 **Principe d'architecture : choisir une politique d'erreur et l'écrire.**
Il n'y a pas de bonne ou de mauvaise politique en soi ; il y a des politiques _cohérentes et documentées_ et des politiques _accidentelles_. Ici, l'asymétrie est défendable : une lecture écran après démontage doit être vue comme un bug (on lève), alors qu'une commande de plus après démontage (reset, upload) est souvent juste une course bénigne.

🛠 **Solution recommandée.** Garde le comportement actuel mais **formalise-le** :

1. Dans la JSDoc de la classe : « Après `dispose()` : `render()` lève ; les commandes (`reset`, `uploadResource`) sont ignorées. »
2. Ajoute les deux tests manquants (`reset()` et `uploadResource()` après disposal ne lèvent pas et n'appellent pas `onInvalidate`).
3. Option : ajouter un mode `debug` qui logue un `console.warn` dans ces cas silencieux, pour que le développeur voie le problème sans casser l'application en production.

### P6 — Faible : les tableaux d'uniforms GLSL et les formes de valeur non supportées sont ignorés sans diagnostic

**Vérifié dans le code.** Les envois comparent les clés du magasin/de l'environnement à `activeUniforms` par nom exact (`PipelineRuntime.ts:524-536`). Pour un _tableau_ d'uniforms GLSL, la spec rapporte le nom actif sous la forme `name[0]` (basé sur la spec), donc une entrée `uFoo` du consommateur ne correspond jamais et est ignorée en silence. Les valeurs hors de l'union `UniformValue` à l'exécution (un 5-uplet, un 1-uplet) traversent le switch d'`uploadUniformValue` sans envoi (`:454-490` n'a que les cas 2/3/4). `UniformValue` plafonne aussi à 4 composantes : pas de `mat*`, pas de tableau de flottants, pas de `samplerCube` — une frontière d'API plutôt qu'un défaut, mais rien ne la rejette ni ne l'explique à l'exécution.

🎓 **Principe d'architecture : « être strict dans ce qu'on accepte » vs « être tolérant ».**
Pour une librairie destinée à d'autres développeurs (même toi dans six mois), mieux vaut signaler un usage non supporté que l'ignorer. L'ignorer en silence est confortable pour l'auteur, coûteux pour l'utilisateur.

🛠 **Solution recommandée.**

- Un `default:` dans le `switch` d'`uploadUniformValue` qui lève (ou, en mode dev, `console.warn`) : `Unsupported uniform value shape for "uFoo"`.
- Normaliser à la collecte : `const baseName = name.replace(/\[0\]$/, '')` pour enregistrer les tableaux sous leur nom de base, puis soit les supporter (`uniform1fv`), soit lever une erreur claire « arrays are not supported yet ».
- **Détection des clés orphelines** (très utile en pratique) : à la première frame, si une clé du magasin n'est active dans _aucun_ programme, `console.warn` une fois (« uniform "uIntensty" is never used by any pass — typo? »). Ça attrape les fautes de frappe, qui sont l'erreur la plus fréquente avec des uniforms.

### P7 — Faible (limitation) : filtrage `NEAREST` uniquement pour toutes les ressources, y compris RGBA8

**Vérifié dans le code.** Les deux types de ressources codent en dur des filtres min/mag `NEAREST` (`PipelineRuntime.ts:193-194,326-327`) ; il n'y a pas d'option par ressource. Pour `rg32f`, le commentaire donne la raison : le filtrage linéaire des textures float32 n'est pas garanti sans `OES_texture_float_linear` (`:325`). Pour `rgba8`, le filtrage linéaire fait partie du cœur de WebGL2, donc la restriction est une simplification, pas une contrainte. Effet pratique : toute chaîne de post-traitement dont la taille de ressource diffère du canvas est ré-échantillonnée au plus proche voisin — le scénario post-process fixe une ressource 512×512 et sa passe d'affichage l'échantillonne avec `texture()` (`packages/glaze/src/scenarios/post-process/Scene.tsx:6,30-39,50-53`), donc sur toute autre taille de canvas l'image présente de l'aliasing. Randomart évite le problème en dimensionnant sa ressource `main` d'après le conteneur au DPR (`packages/randomart-ui/src/components/Scene.tsx:22-29,46-58`), ce qui garde un mappage texel 1:1. Listé comme limitation à impact visuel réel, pas comme défaut de correction ; selon la règle de base de la demande, l'absence d'une fonctionnalité n'est un défaut que dans la mesure où l'impact est réel — ici il l'est, mais borné et évitable par le consommateur.

🎓 **Principe d'architecture : les « défauts raisonnables » (sensible defaults) plus une porte de sortie.**
Un défaut simple (`NEAREST`) est une très bonne décision pour une première version : il évite des cas limites (flou involontaire sur des automates cellulaires, par exemple — Conway _veut_ du nearest). L'erreur serait de ne laisser _aucune_ porte de sortie.

🛠 **Solution recommandée.** Ajouter une propriété optionnelle, **rétrocompatible** puisque le défaut reste identique :

```ts
export type ResourceFilter = 'nearest' | 'linear';
interface ResourceDescription {
    /* … */ filter?: ResourceFilter;
} // défaut: 'nearest'
```

- Valider à la construction : `filter: 'linear'` + `format: 'rg32f'` → erreur claire (« linear filtering of float textures is not guaranteed »).
- Appliquer dans `createTexture` : `gl.texParameteri(..., TEXTURE_MIN_FILTER, filter === 'linear' ? gl.LINEAR : gl.NEAREST)`.
- Pour les cas qui veulent `rg32f` linéaire, plus tard : vérifier `gl.getExtension('OES_texture_float_linear')` et exposer l'échec proprement.

Règle d'or pour un projet d'apprentissage : n'ajoute cette option que quand un vrai cas d'usage (ton scénario post-process, par exemple) en a besoin. Une alternative sans changement d'API : ajuster le scénario pour dimensionner sa ressource sur le canvas, comme le fait randomart.

### P8 — Faible : la notification des listeners de `Uniforms` n'a pas d'isolation d'erreur (même motif que time.md T5)

**Vérifié dans le code.** `notifyListeners` itère directement sur le `Set` (`Uniforms.ts:47-51`) ; un listener qui lève une erreur interrompt la boucle, se propage hors de `set()` et saute les abonnés suivants — y compris, s'il est enregistré plus tôt, le relais d'invalidation du runtime (`PipelineRuntime.ts:592-594`), ce qui laisserait un changement d'uniform sans frame planifiée. En production aujourd'hui le runtime est le seul abonné (vérifié en section 7.3), donc l'exposition dans le dépôt est nulle.

🎓 **Principe d'architecture : dans un patron Observer, un abonné ne doit jamais pouvoir casser les autres.** C'est la règle numéro un de tout système d'événements (le DOM lui-même isole les erreurs de listeners). Autre piège classique : un listener qui se désabonne (ou s'abonne) _pendant_ la notification modifie le `Set` en cours d'itération.

🛠 **Solution recommandée.**

```ts
private notifyListeners(name: string, value: UniformValue): void {
    for (const listener of [...this.listeners]) {   // copie : tolère (dés)abonnement pendant la boucle
        try {
            listener(name, value)
        } catch (error) {
            queueMicrotask(() => { throw error })   // ne cache pas l'erreur, mais n'interrompt pas la boucle
        }
    }
}
```

`queueMicrotask(() => { throw error })` re-lève l'erreur de façon asynchrone : elle reste visible dans la console et dans les outils de monitoring, mais ne bloque pas les autres abonnés. Ajoute au passage une méthode `delete(name)` si un cas d'usage la réclame (question 8, section 9).

### Observations qui ne sont pas des défauts

- **Aucune gestion de `getError` / perte de contexte nulle part** (`PipelineRuntime.ts`, `Engine.ts` — absence vérifiée). Sur un contexte perdu, tous les appels deviennent des no-ops silencieux ; la récupération est hors périmètre des deux modules et suivie en engine.md F11.
- **`releaseGpuResources` supprime des objets qui peuvent encore être liés** (VAO courant, textures sur des unités, framebuffer). La sémantique de suppression GL délie les objets supprimés de leurs points de liaison (basé sur la spec), donc c'est sûr ; le module ne tente pas de déliaison explicite.
- **Les init ne se rejouent pas après un rendu de passe frame en échec** — `needsInit` est consommé avant l'exécution frame/tick (`:626-631`), donc un crash dans une passe `'frame'` ne ré-amorce pas à la tentative suivante ; seul un crash _dans_ init ré-exécute init.
- **Deux mocks GL faits main coexistent** (le minimal dans `PipelineRuntime.test.ts:12-97` et le partagé `packages/glaze/src/tests/webgl2Mock.ts:55-306`). Duplication, pas un défaut ; le partagé couvre en sur-ensemble l'enregistrement d'événements de blend du petit.
- **`MAX_TEXTURE_IMAGE_UNITS` est traité comme illimité si la lecture du paramètre se comporte mal** (`:671-675`) — repli permissif, codage défensif délibéré.

### Défaut transversal à garder en tête : l'état GL n'est pas restauré si `render` échoue en cours de frame (§4.8)

Ce n'est pas numéroté dans l'audit, mais c'est lié à la politique d'erreur. 🛠 **Solution recommandée :** envelopper l'exécution dans un `try { … } finally { restaurer VAO/framebuffer/blend }`. Le nettoyage de fin de frame (`:633-635`) devient alors garanti, que la frame réussisse ou non. C'est le patron « **RAII / try-finally pour les ressources et états globaux** » : quand tu modifies un état global, tu le restaures dans un `finally`.

---

## 6. Tests et couverture manquante

### 6.1 Couverture directe existante

`PipelineRuntime.behavior.test.ts` (`webgl2Mock` partagé) :

1. neuf cas de description invalide : ids vides, dimensions non entières, ids de ressource/passe dupliqués, ressource cible/lecture inconnue, uniform sampler dupliqué (`:14-117`) ;
2. rejet du dépassement de `MAX_TEXTURE_IMAGE_UNITS` (`:119-140`) ;
3. ordre d'exécution : init une fois, frame dans l'ordre, tick une fois par tick, ré-init après `reset()`, invalidation sur reset (`:143-180`) ;
4. alternance ping-pong : la texture cible du dessin _n_ égale la texture lue du dessin _n+1_ et inversement (`:182-211`) ;
5. la correspondance complète des uniforms, y compris troncature, bool et envoi d'environnement (`:213-259`) ;
6. rejet de collision magasin/environnement avant tout dessin (`:261-275`) ;
7. invalidation sur changement d'uniform observable seulement, aucune pour `notify: false`, aucune après dispose (`:277-295`) ;
8. forme de l'upload RG32F, rejet de longueur, rejet de non-données, invalidation (`:298-342`) ;
9. disposal : idempotence, nombres exacts de suppressions, render qui lève (`:344-361`) ;
10. nettoyage après échec de compilation de shader et après framebuffer incomplet (`:363-408`).

`PipelineRuntime.test.ts` (mock à enregistrement d'événements fait main) :

1. séquence exacte d'appels enable/disable/`blendFuncSeparate` par passe, sans fuite entre passes et frames (`:100-135`) ;
2. blend autorisé sur une cible de ressource sans rétroaction (`:137-166`) ;
3. blend rejeté sur les passes en rétroaction (`:168-185`) et sur `'init'` (`:187-203`).

`Uniforms.test.ts` : valeurs initiales/itération, mise à jour, `notify: false`, désabonnement (`Uniforms.test.ts:5-35`).

### 6.2 Couverture manquante

- **Aucun vrai WebGL nulle part.** Chaque test du pipeline tourne sur des mocks JS ; ni GL headless, ni test navigateur. Les mocks codent en dur le succès (`getShaderParameter` réussit sauf si le source contient `'compile-error'`, `webgl2Mock.ts:228`), donc rien ici ne valide le comportement d'un driver — la distinction que ce rapport maintient partout.
- **L'application du wrap/filtre n'est pas vérifiée.** `resolveWrapMode` choisit `REPEAT`/`CLAMP_TO_EDGE` (`PipelineRuntime.ts:171-173`), mais les deux mocks avalent `texParameteri` (`webgl2Mock.ts:201`, `PipelineRuntime.test.ts:50`) — aucun test ne vérifie quelle valeur de wrap une description produit, ni les appels `NEAREST`.
- **Les valeurs de viewport ne sont pas vérifiées.** Aucun test n'enregistre les appels `viewport`, donc la règle viewport écran/ressource (section 4.1) n'est vérifiée que dans le source.
- **P1** : aucun test pour une passe sans blend ciblant une ressource `rg32f` (échec tardif au premier rendu).
- **P2** : aucun test pour les envois de mauvaise largeur ou une collision de nom de store/sampler ; les deux nécessiteraient une capture du drapeau d'erreur que les mocks n'implémentent pas.
- **P3** : aucun test d'upload de dimension nulle/non entière ; le comportement de redimensionnement de fracture n'a pas non plus de test côté glaze (seulement le flux mocké du consommateur).
- **Cas limites de disposal** : `reset()` et `uploadResource()` après disposal ne sont pas testés au niveau pipeline (Engine teste le silence au niveau façade, `Engine.test.ts:393-411`).
- **Entrées limites de `ticksDue`** (fractionnaire, négatif) non testées ; le contrat de Clock est la seule garde.
- **Comportement d'écrasement des groupes d'upload** : aucun test qu'une entrée de magasin ultérieure n'écrase pas un envoi d'environnement antérieur pour le _même programme_ quand les deux sont actives sous des noms différents — la dépendance à l'ordre n'est pas exercée (inoffensive par la règle de collision, mais non vérifiée).
- **Plusieurs passes init et échec d'init** : le comportement de ré-exécution après exception dans init (section 3.4) n'est pas testé.
- **Listener `Uniforms` qui lève** (P8) et `set` ré-entrant depuis un listener non testés.

Ce sont des observations de couverture, pas des affirmations que chaque chemin non testé est défectueux.

### 6.3 🎓🛠 Conseils sur les tests (ajout)

1. **Mocks vs vrai GL : comprendre ce que chaque niveau prouve.** Tes tests actuels prouvent que _tu appelles GL dans le bon ordre avec les bons arguments_ ; ils ne prouvent pas que _le résultat à l'écran est correct_. Les deux sont utiles, mais différents. Pour combler le second, deux voies simples :
    - **`headless-gl`** (paquet npm `gl`) : un vrai contexte WebGL1 en Node (attention : WebGL2 n'est pas supporté, donc limité pour ton code) ;
    - **Playwright / navigateur headless** avec un petit test « smoke » qui rend une scène et lit les pixels avec `gl.readPixels` (ou `canvas.toDataURL`) pour vérifier, par exemple, « le canvas n'est pas entièrement noir ». Un seul test de ce type par scénario attrape la classe de bugs « écran noir silencieux » (P2) que les mocks ne verront jamais.
2. **Rends le mock capable de simuler des erreurs** : ajoute un champ `errorFlag` et un `getError()` qui renvoie `INVALID_OPERATION` si on appelle `uniform2f` sur un emplacement de type `FLOAT`. Cela te permet de tester P2 sans GPU.
3. **Fusionne les deux mocks** en un seul (`webgl2Mock.ts`) : un mock unique évolue plus facilement et évite que deux simulations divergent.
4. **Teste d'abord les règles pures.** La validation de description et la validation d'arité (P2) sont des fonctions pures : ce sont les tests les moins chers et les plus rentables.
5. **Un bug = un test.** Quand tu corriges P1, P3 ou P8, écris d'abord le test qui échoue, puis le correctif. Ça construit petit à petit un filet de sécurité.

---

## 7. Usages exhaustifs

### 7.1 À l'intérieur de `packages/glaze`

| Site                                                     | Usage                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Engine.ts:2-4,86,113-131`                               | Construit le runtime avec le pipeline consommateur + uniforms ; branche `onInvalidate → scheduler.invalidate` ; dispose en cas d'échec                                                                                                                                                      |
| `Engine.ts:159-164,173-178`                              | Délégation de `reset()`/`uploadResource()`                                                                                                                                                                                                                                                  |
| `Engine.ts:319-328,335-357`                              | Construit l'environnement de frame une fois et appelle `render(frame.ticksDue, environment)`                                                                                                                                                                                                |
| `packages/glaze/src/core/shadertoy/adapter.ts:2-7,33-83` | Construit une `PipelineDescription` à partir d'un shader Shadertoy : passe source, puis passes d'effets lisant chacune `u_source` dans la ressource partagée `main` et réécrivant dedans (chaîne ping-pong en rétroaction), le dernier effet ciblant l'écran                                |
| `packages/glaze/src/core/shadertoy/types.ts:2-7`         | `PipelineDescription`/`UniformValue` dans l'interface de l'adaptateur                                                                                                                                                                                                                       |
| Conway                                                   | `resources: state 128×128 repeat` + seed(init)/brush(frame, rétroaction)/step(tick, rétroaction)/display(frame)/grid(frame, blend alpha) (`packages/glaze/src/scenarios/conway/Scene.tsx:11-58`) ; uniforms `uGridSize`, `uBrushRadius`, `uShowGrid` (`Scenario.tsx:21-23`)                 |
| Fractal                                                  | une seule passe écran, sans ressources (`packages/glaze/src/scenarios/fractal/Scene.tsx:44-53`)                                                                                                                                                                                             |
| Post-process                                             | deux ressources 512×512 clamp chaînées render-source → apply-vignette → display (`post-process/Scene.tsx:6,56-93`) ; `uIntensity` depuis un slider (`Controls.tsx:17-20`, `Scenario.tsx:12`)                                                                                                |
| SpeedLab                                                 | ressource compteur 1×1, passes init/tick(rétroaction)/display démontrant la cadence tick (`speedlab/Scene.tsx:88-119`)                                                                                                                                                                      |
| Scénario Shadertoy                                       | consomme la description de l'adaptateur (`shadertoy/Scene.tsx:23-28`)                                                                                                                                                                                                                       |
| React                                                    | typage `GlazeCanvasProps.pipeline`/`frameUniforms` (`packages/glaze/src/react/types.ts:5-6,46-56`) ; `Uniforms` possédé par le provider (`GlazeProvider.tsx:4,23`) ; `useUniforms` (`hooks.ts:53-56`) ; recréation d'engine quand l'identité de `pipeline` change (`GlazeCanvas.tsx:29-70`) |
| Tests                                                    | `publicExports.test.ts:4-5,39-40` ; `hooks.test.tsx:6` ; `GlazeCanvas.test.tsx:9`, `Fps.test.tsx:6`, `CameraControls.test.tsx:6` (types de description) ; `Engine.test.ts:7-8,405` (couture façade) ; les trois suites pipeline                                                             |

### 7.2 Packages externes

| Package                                       | Usage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automa**                                    | Description de type Conway régénérée quand cols/rows changent — ressource `state` dimensionnée depuis le store, passes seed/brush/step/display/grid incluant une superposition alpha de grille (`packages/automa/src/components/Scene.tsx:16-66`) ; `Uniforms` du provider avec `uGridDims`/`uCellSize`/`uBrushRadius`/`uShowGrid` (`Experiment.tsx:29-36`) ; mises à jour impératives via `useUniforms` (`Controls.tsx:16-18,32-40`)                                                             |
| **Art Canvas**                                | Cinq expériences, toutes des pipelines écran à passe unique typées `PipelineDescription` (`cobweb`, `equalizer`, `folded-space`, `guilloche`, `shader-drawing` — `Scene.tsx:1-13` environ pour chacune), chacune avec un `Uniforms` au niveau provider (`cobweb/Experiment.tsx:13`, `equalizer/Experiment.tsx:15`, `guilloche/Experiment.tsx:33`, `shader-drawing/Experiment.tsx:30`)                                                                                                             |
| **Fracture**                                  | Mandelbrot naïve : une passe écran (`mandelbroot-naive/Scene.tsx:6-14`). Mandelbrot à perturbation : le seul consommateur `rg32f` — ressource `refOrbit` déclarée `2048×1 rg32f clamp` (`Scene.tsx:19-28`), uploads redimensionnés quand la capacité d'orbite change (`referenceOrbit.ts:75-78`), `engine.uploadResource` + `uniforms.set` à chaque dérive de vue (`Scene.tsx:97-105`) ; son shader lit les texels RG via `texelFetch` avec `precision highp sampler2D` (`fragment.glsl:4,20-21`) |
| **Randomart UI**                              | Indirect : construit un adaptateur Shadertoy (description + frameUniforms) par source/effets/taille et passe les deux à `GlazeCanvas` (`packages/randomart-ui/src/components/Scene.tsx:46-65`) ; sa chaîne d'effets exerce la ressource `main` en rétroaction et les règles magasin-vs-environnement ; le test de régression de la déclaration `uResolution` documente le mode de défaillance de P2 (`effects.test.ts:7-19`)                                                                      |
| **glaze3d, mol-demo, pixel, apps/playground** | N'utilisent pas `core/pipeline` (vérifié ; détail de l'absence en 7.3)                                                                                                                                                                                                                                                                                                                                                                                                                            |

### 7.3 Vérifications d'absence

Une recherche dans tout le dépôt de `PipelineRuntime`, `new Uniforms(`, `uploadResource`, `notify: false`, `uniforms.onChange`, `uniforms.entries`, `isDisposed` et des imports `core/pipeline` dans `packages/` et `apps/` n'a produit aucun site au-delà de ceux listés ci-dessus. `PipelineRuntime` n'est construit que par `Engine` et les tests ; `Uniforms.onChange` n'a aucun abonné de production hormis le runtime ; `notify: false` n'apparaît dans aucun code de production (tests seulement — `PipelineRuntime.behavior.test.ts:289`, `Uniforms.test.ts:28`), c'est donc actuellement une échappatoire non utilisée en production. Aucun shader hors de glaze/fracture/automa/art-canvas ne dépend de la sémantique du pipeline ; la mathématique pointeur/aspect de l'equalizer est un problème de _consommateur d'uniform_ relevant de scene-input.md, pas du pipeline.

---

## 8. Propositions de glossaire

`docs/GLOSSARY.md` définit déjà **Pass**, **Blend**, **Cadence**, **Target**, **Resource**, **Pipeline**, **Uniform** et **Frame environment** (`docs/GLOSSARY.md:98-126`) ; `packages/glaze/docs/GLOSSARY.md` définit déjà **Wrap**, **Ping-pong**, **Front / back buffer**, **Binding**, **Texture unit** et **Description / Runtime** (`packages/glaze/docs/GLOSSARY.md:10-19`). Propositions pour des termes utilisés ci-dessus et encore non définis, indépendantes de l'implémentation :

- **Data resource (ressource de données)** : une ressource que les passes peuvent lire mais jamais cibler ; son contenu vient du CPU, pas d'une passe.
- **Feedback pass (passe en rétroaction)** : une passe qui lit la ressource qu'elle cible ; s'exécute sur une paire ping-pong pour que son entrée et sa sortie ne se télescopent jamais.
- **Seed pass (passe d'amorçage)** : une passe de cadence init qui établit le contenu initial d'une ressource ; ré-armée par reset.
- **Straight alpha (alpha droit)** : composition non prémultipliée — la source contribue `rgb × alpha` par-dessus la destination.
- **Upload** : remplacement du contenu d'une ressource de données depuis un buffer CPU, éventuellement à de nouvelles dimensions.
- **Active uniform (uniform actif)** : un uniform de shader conservé par le compilateur GLSL ; seuls les uniforms actifs reçoivent des valeurs, les extras sont ignorés.
- **Fullscreen triangle (triangle plein écran)** : le dessin sans attributs à trois sommets qui couvre le viewport, unique chemin de sommets de chaque passe.

> 🎓 **Conseil :** tenir un glossaire est une excellente habitude d'architecture. Un vocabulaire partagé (même s'il est « partagé » avec toi-même dans six mois) réduit les bugs de compréhension et rend les noms de variables cohérents.

---

## 9. Questions de politique réservées à l'auteur — avec recommandations

| #   | Question                                                                                                                                                                                                         | Recommandation                                                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Le validateur devrait-il rejeter _toute_ passe ciblant une ressource de données (pas seulement avec blend), à la construction plutôt qu'au premier rendu (P1) ?                                                  | **Oui.** C'est la règle documentée dans la JSDoc ; l'appliquer partout est strictement plus sûr.                                                                                        |
| 2   | Les noms d'uniforms sampler devraient-ils être réservés contre les collisions magasin/environnement, ou au moins vérifiés au dessin avec un diagnostic (P2) ?                                                    | **Oui, au moins avec un diagnostic en mode dev.** Réserver les noms est peu coûteux (tu connais déjà les `reads`).                                                                      |
| 3   | `uploadResource` devrait-il valider des dimensions entières positives comme la validation de description (P3), et le no-op silencieux après disposal est-il intentionnel vis-à-vis du `throw` de `render` (P5) ? | **Valider : oui** (réutilise `assertTextureSize`). **No-op silencieux : garde-le, mais documente-le et teste-le.**                                                                      |
| 4   | La déclaration `ResourceDescription` dupliquée dans `types.ts` est-elle un reste à fusionner (P4) ?                                                                                                              | **Oui, fusionne** (ou passe à l'union discriminée de P1).                                                                                                                               |
| 5   | Le `NEAREST` seul pour RGBA8 est-il une simplification délibérée, ou faut-il une option de filtre par ressource (P7) ?                                                                                           | **Garde `nearest` par défaut, ajoute `filter?` quand un vrai besoin se présente.** Pas avant.                                                                                           |
| 6   | Le contrat de `ticksDue` (entier non négatif, garanti par Clock) fait-il partie de l'API publique du pipeline, ou `render` devrait-il le valider ?                                                               | **Valide-le** : `render` est une API publique exportée ; une garde d'une ligne (`Number.isInteger(ticksDue) && ticksDue >= 0`) coûte presque rien et protège contre les appels directs. |
| 7   | `PassBlend` doit-il rester une union à un seul membre en attente de futurs modes, ou `'alpha'` est-il l'ensemble final ?                                                                                         | **Garde l'union** ; elle est déjà extensible (`'additive'`, `'multiply'` viendront peut-être). N'ajoute rien tant que tu n'en as pas besoin (principe YAGNI).                           |
| 8   | `Uniforms` devrait-il gagner une API de suppression et l'isolation d'erreurs autour des listeners (P8) ?                                                                                                         | **Isolation : oui** (correctif de quelques lignes). **Suppression : seulement si un cas d'usage l'exige** (aujourd'hui aucun).                                                          |

---

## 10. Vérifications croisées pour les autres audits

- **time.md** demandait à ce rapport de décrire la couture `ticksDue → répétition des passes tick` et la conséquence de l'environnement partagé — fait en sections 3.4 et 4.4 ; l'affirmation « valeurs identiques à chaque répétition » correspond exactement à time.md §3.6. Le blocage du scheduler de time.md T1 est la moitié aval de la note d'échec en cours de frame de la section 4.8.
- **engine.md** F2 (les collisions d'uniforms échouent tard, au premier rendu) : le côté pipeline est confirmé — l'exception précède tout dessin et couvre chaque clé d'environnement (`PipelineRuntime.ts:615-622` ; test `PipelineRuntime.behavior.test.ts:261-275`). La description de frontière de rendu d'engine.md §3.5 (ordre des uniforms, séparation du viewport) correspond à `PipelineRuntime.ts:517-546,743-753`.
- **engine.md** F5 / **scene-input.md** (`uResolution` n'est pas la taille de la cible active) : confirmé de ce côté — les viewports écran suivent le drawing buffer, les viewports hors écran la taille déclarée de la ressource (`:743-753`), et le pipeline n'apporte aucun uniform de résolution par cible.
- **engine.md** F6 (sémantique de reset) : confirmé — `reset()` ne ré-arme que init (`:601-608`) ; ressources et magasin sont intacts.
- **react-facade.md** : changement d'identité du pipeline → recréation complète d'Engine/runtime → les passes init se rejouent et les ressources GPU sont reconstruites (`GlazeCanvas.tsx:29-70`) ; cohérent avec la couture de recréation de react-facade. La note « la mutation de `Uniforms` contourne React » (react-facade.md) est corroborée ici : le code de production n'abonne jamais de composants UI à `Uniforms.onChange` (section 7.3).
- **shadertoy.md** : la chaîne d'effets est une véritable séquence en rétroaction sur la ressource partagée `main` — chaque effet lit `u_source` depuis `main` et réécrit dedans jusqu'au dernier effet qui dessine à l'écran (`adapter.ts:64-78`) ; les règles ping-pong du pipeline rendent cela sûr, et l'interdiction de blend sur rétroaction (`:151-156`) signifie qu'aucun effet ne peut déclarer `blend` — aucun ne le fait actuellement (`packages/randomart-ui/src/postProcessing/effects.ts:13-35`). L'UV basé sur `uResolution` de l'effet grain n'a un mappage 1:1 que parce que randomart dimensionne `main` d'après le conteneur au DPR (`Scene.tsx:22-29`) — shadertoy.md devrait continuer d'attribuer ce couplage au consommateur, pas au pipeline.
- **scenarios.md** (en attente) : Conway et Automa sont les utilisateurs de référence d'init/tick/frame + rétroaction ; SpeedLab de la cadence tick avec une ressource d'un texel ; post-process de la chaîne sans rétroaction ; les cinq expériences art-canvas sont des descriptions à passe unique. Les conventions d'envoi d'uniforms sur lesquelles tous les scénarios s'appuient (troncature des entiers, règles de surcharge d'environnement) sont les sections 3.4 et 3.6 ici.
- **uPointerPosition.md** : ses affirmations sur le chemin d'envoi (`PipelineRuntime.ts:517-545,437-460`) sont revérifiées sur l'arbre courant ; la conclusion « pas de multiplication d'aspect dans le pipeline » tient — les valeurs vectorielles d'environnement atteignent `gl.uniform2f` inchangées.

---

## 11. Leçons d'architecture à retenir _(ajout)_

Voici les principes qui ressortent de l'audit, formulés pour être réutilisables dans tes autres projets. Chacun est illustré par un cas de ta propre lib.

### 11.1 Ce que ta lib fait déjà très bien (à conserver)

| Pratique                                           | Où on la voit                                                   | Pourquoi c'est bien                                                                       |
| -------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Description déclarative séparée de l'exécution** | `PipelineDescription` vs `PipelineRuntime`                      | La description est de la donnée : testable, comparable, sérialisable, indépendante de GL. |
| **Validation pure avant allocation**               | `PipelineRuntime.ts:58-169`                                     | Échecs rapides, peu coûteux, faciles à tester.                                            |
| **Nettoyage complet en cas d'échec partiel**       | `releaseGpuResources` + nettoyage à chaque niveau d'imbrication | Aucune fuite GPU ; tests avec nombres exacts de suppressions.                             |
| **Responsabilité étroite**                         | Le runtime ne décide ni _quand_ rendre ni _comment lire le DOM_ | Chaque module change pour une seule raison.                                               |
| **Invariants testés par séquence d'appels**        | Test ping-pong, test blend                                      | Les comportements les plus subtils sont verrouillés.                                      |
| **Dispose idempotent**                             | `dispose()`                                                     | Évite les doubles suppressions et les courses de démontage React.                         |
| **Sûreté par construction**                        | `requireResource` n'accepte que `CompiledResource`              | Rendre vers une texture de données est impossible, pas seulement « interdit ».            |

### 11.2 Les sept principes à retenir

**1. Fail fast, avec un bon message.**
Un échec précoce (à la construction) coûte une ligne de lecture ; un échec tardif (au premier rendu, ou pire : silencieux à l'écran) coûte une heure de débogage. _Cas : P1, P3._

**2. Rendre les états illégaux irreprésentables.**
Plus tu peux faire interdire une erreur par le **système de types**, moins tu as de validation à écrire et à tester. Une union discriminée (`kind: 'target' | 'data'`) vaut mieux qu'un champ optionnel (`format?`) que chaque lecteur doit interpréter. _Cas : P1, P4._

**3. Une règle, un seul endroit.**
Si un invariant (« dimensions entières positives ») est écrit à deux endroits, il divergera. Nomme-le (`assertTextureSize`) et réutilise-le. _Cas : P3._

**4. Aux frontières avec un système silencieux, ajoute un mode diagnostic.**
WebGL, le DOM, le réseau, le système de fichiers : tous peuvent échouer sans bruit. Une option `debug` qui active des vérifications coûteuses (`getError`, validation d'arité, avertissements d'uniforms orphelins) transforme des heures de « pourquoi c'est noir ? » en un message clair. _Cas : P2, P6._

**5. Choisis une politique d'erreur, écris-la, teste-la.**
Lever, ignorer, logguer : chacune est défendable ; l'accidentel ne l'est pas. Documente le contrat dans la JSDoc, au niveau du module (« après dispose : render lève, les commandes sont ignorées »). _Cas : P5, `ticksDue`._

**6. Valide aux frontières publiques, fais confiance à l'intérieur.**
`PipelineRuntime.render` est exporté : n'importe qui peut l'appeler avec n'importe quoi. Valide donc ses entrées _une fois, à l'entrée_ (`ticksDue`, dimensions d'upload, forme des valeurs d'uniforms), puis laisse le code interne les supposer correctes. À l'inverse, ne revalide pas à chaque niveau interne. _Cas : question 6, P3, P6._

**7. Isole les abonnés, et restaure l'état global dans un `finally`.**
Deux réflexes pour tout code qui touche à des événements ou à un état partagé (comme l'état global de WebGL) : un abonné qui plante ne doit pas empêcher les autres de s'exécuter ; une exception ne doit pas laisser l'état global dans un état à moitié modifié. _Cas : P8, échec mi-frame (§4.8)._

### 11.3 Principes secondaires utiles

- **YAGNI (« You Aren't Gonna Need It »)** : n'ajoute pas `filter`, `delete`, modes de blend, support des tableaux d'uniforms _avant_ qu'un scénario le demande. Garde la liste des limitations (comme P6/P7) : elle suffit.
- **Défauts sûrs + portes de sortie** : `NEAREST` par défaut est un bon choix ; prévoir une option rétrocompatible le jour où ça gêne est mieux que d'anticiper.
- **Les tests documentent les décisions** : le test qui verrouille « init, frame, tick×2, frame » est de la documentation exécutable. Ajoute un test à chaque correction de défaut.
- **Séparer « limitation » et « défaut »** (comme le fait cet audit) évite de « corriger » des choix volontaires et aide à décider quoi réparer d'abord.
- **Une dépendance de moins vaut mieux qu'une abstraction de plus** : la lib n'a aucune dépendance d'exécution côté pipeline ; garde cet avantage.

### 11.4 Ce qu'il ne faut _pas_ conclure de cet audit

- Ce n'est pas un signe d'une mauvaise architecture : la plupart des défauts sont des **trous de validation** (ce qui est le plus facile à corriger), pas des défauts de structure.
- Tu n'as **pas besoin** de tout corriger. Le but de la feuille de route ci-dessous est de choisir _quelques_ bons petits chantiers qui t'apprennent quelque chose.
- Les erreurs que tu as faites te servent : un audit statique d'un projet aussi propre est un signe que le code est lisible et que ses intentions sont claires.

---

## 12. Feuille de route priorisée _(ajout)_

Classée par **rapport apprentissage / effort**. Chaque étape est indépendante et peut être faite en une session.

| Priorité                        | Chantier                                                                                           | Défauts / questions | Effort     | Ce que tu apprends                                              |
| ------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------- | ---------- | --------------------------------------------------------------- |
| 1                               | Fusionner `ResourceDescription` en un seul bloc + règle ESLint                                     | P4                  | ~15 min    | Les pièges de la fusion de déclarations ; lint comme filet      |
| 2                               | Rendre l'interdiction de cibler une ressource de données inconditionnelle + test                   | P1 (niveau 1)       | ~30 min    | _Fail fast_, un bon message d'erreur, un test de non-régression |
| 3                               | Extraire `assertTextureSize` et l'utiliser dans `upload` + tests                                   | P3                  | ~30 min    | Un invariant, un seul endroit                                   |
| 4                               | Isolation d'erreurs et copie du `Set` dans `notifyListeners` + test                                | P8                  | ~45 min    | Patron Observer robuste                                         |
| 5                               | `try/finally` autour de l'exécution de `render` pour restaurer l'état GL                           | §4.8                | ~45 min    | Restauration d'état global                                      |
| 6                               | Valider `ticksDue` en entrée de `render` + documenter la politique après disposal + tests          | Q6, P5              | ~1 h       | Validation aux frontières publiques, contrat documenté          |
| 7                               | Validation d'arité et réservation des noms de samplers ; avertissement d'uniforms orphelins en dev | P2, P6              | ~2-3 h     | Diagnostics, types GL (`getActiveUniform`)                      |
| 8                               | Option `debug` avec `getError` + mock capable de simuler des erreurs                               | P2                  | ~2-3 h     | Observabilité d'une API à état global                           |
| 9                               | Un test « smoke » en navigateur headless (Playwright) qui lit des pixels                           | Section 6.2         | ~½ journée | Ce que les mocks ne prouvent pas                                |
| 10 _(optionnel)_                | Union discriminée `RenderTargetResource` / `DataResource`                                          | P1 (niveau 2), P4   | ~½ journée | Modélisation par les types ; gestion d'un changement d'API      |
| 11 _(quand le besoin apparaît)_ | Option `filter` par ressource                                                                      | P7                  | ~1 h       | Ajouter une fonctionnalité de façon rétrocompatible             |

**Ordre conseillé pour apprendre :** 1 → 2 → 3 → 4 pour gagner de la confiance (changements petits, vérifiables), puis 7 et 8 (les plus formateurs sur WebGL), puis 9 pour compléter ta stratégie de tests.

---

## Confirmation de complétude de l'audit original

Ce rapport est complet et autonome pour `packages/glaze/src/core/pipeline/**` et ses coutures Engine/React/adaptateur/consommateurs. Chaque citation `file:line` ci-dessus a été vérifiée contre l'arbre de travail courant pendant la session d'audit ; les formules sont dans des blocs de code ; **Vérifié dans le code** est distingué d'**Interprétation** et des preuves basées sur la spec (appels WebGL statiques) tout du long ; rien ici ne doit être lu comme une validation sur vrai driver. Seul ce fichier a été écrit ; aucun fichier source, test ou de configuration n'a été modifié, et aucune commande génératrice d'artefacts n'a été exécutée.

Principaux défauts vérifiés : **P1** — les passes sans blend échappent à l'interdiction de cibler une ressource de données et n'échouent qu'au premier rendu, avec un message trompeur ; **P2** — les discordances de type/largeur d'uniform et les collisions de noms de sampler sont des `INVALID_OPERATION` silencieux (cas d'écran noir documenté dans randomart) car aucun `getError` n'est jamais consulté ; **P3** — uploads de taille zéro non gardés ; **P4** — déclaration dupliquée accidentelle de `ResourceDescription` ; plus des lacunes de cycle de vie/couverture de faible sévérité (P5–P8) et la limitation délibérée du filtrage `NEAREST` seul (P7).

> _Note sur la traduction : les termes techniques établis (ping-pong, uniform, sampler, blend, drawing buffer, framebuffer, VAO, texel, etc.) sont volontairement conservés ou donnés avec leur équivalent français entre parenthèses à la première apparition ; les citations de code, noms d'API et messages d'erreur sont laissés en anglais comme dans le source. Les blocs 🎓 et 🛠 sont des ajouts de cette version et n'engagent pas l'audit original._
