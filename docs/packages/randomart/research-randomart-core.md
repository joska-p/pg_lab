# `randomart-core` : débit de rendu headless et profil de contraintes

Note de recherche pour la carte [#88](https://github.com/joska-p/pg_lab/issues/88) (ticket
[#93](https://github.com/joska-p/pg_lab/issues/93)).

## Résumé pour dimensionner le budget d'échantillons

- **L'évaluation CPU `evaluate()` est le goulot d'étranglement, pas `generate()` ni `compile()`.**
  Générer et compiler une expression prend **~0.38 ms** au total, alors que l'évaluation CPU
  mono-thread de `evaluate()` sur des expressions `drawGrammar` (`maxNodes` dans `[8, 67]`) prend en
  moyenne **~81.2 ms par image 64×64** (`0.05 Mpx/s`), soit **~13.5 min pour 10 000 images** sur un
  cœur en 64×64.
- **Le WebGL headless n'est pas intégré à `packages/randomart-core`.** `compile()` émet une chaîne
  GLSL `mainImage` de type Shadertoy ; `@repo/glaze` l'encapsule pour WebGL2 dans des contextes
  navigateur, et `@playwright/test` / `@playwright/cli` sont présents dans le catalogue du dépôt.
  À petite taille de vignette (par exemple 64×64), la latence par shader `gl.compileShader` +
  `gl.linkProgram` dans un contexte GL navigateur/headless doit être comparée aux ~80 ms/image de
  l'évaluation CPU (ou parallélisée sur des threads de travail CPU).
- **Les poids de grammaire sont des entiers stricts dans `[0, 16]` (`MAX_WEIGHT = 16`).** Les
  flottants non entiers lèvent `RandomArtError`. Les optimiseurs continus (CEM, réseaux de
  neurones) doivent quantifier/arrondir les poids dans `[0, 16]` et garantir qu'au moins un terminal
  (`arity === 0`) et un non-terminal (`arity > 0`) ont un poids `>= 1`.
- **`InfeasibleGrammarError` survient quand `minimumNodes(grammar) > maxNodes`.** Sans aucun
  opérateur unaire (`arity = 1`) activé, `minimumNodes` croît exponentiellement (`2^minDepth - 1`
  pour des opérateurs binaires, `(3^minDepth - 1) / 2` pour des ternaires).

---

## 1. Évaluation CPU (`evaluate.ts`) vs émission GLSL (`emit.ts` / `lower.ts`)

### Évaluateur de référence CPU (`packages/randomart-core/src/evaluate.ts`)

- `evaluate(expression, point)` évalue `expression.r`, `expression.g`, `expression.b` séparément
  via `evaluateNode(node, point)` et renvoie des valeurs `Rgb` brutes dans `[-1, 1]`.
- **Pas de partage de DAG / CSE** : `evaluateNode` parcourt l'AST brut récursivement par pixel. Les
  nœuds de tronc partagés au-dessus de `shareDepth` et les sous-arbres répétés sont ré-évalués à
  chaque visite.
- **Surcoût d'allocation par nœud** : chaque nœud non-`warp` alloue `node.inputs.map(...)` et
  `{ inputs, params, point }` (`evaluate.ts:26-30`) ; chaque nœud `warp` alloue un nouveau `Point`
  via `op.evalPoint` (`evaluate.ts:19-22`, `ops.ts:364-368`).
- **Conversion d'espace colorimétrique (`packages/randomart-core/src/colors.ts`)** :
  `toSrgb(space, [r, g, b])` est appelé séparément par pixel. `oklch` et `oklab` effectuent une
  recherche binaire de gamut chromatique en 12 étapes (`GAMUT_MAPPING_STEPS = 12`,
  `colors.ts:18, 173-197`) quand le sRGB linéaire sort de `[0, 1]³`.

### Compilateur GLSL (`packages/randomart-core/src/lower.ts`, `emit.ts`, `glsl.ts`)

- `lower(expression)` aplatit les trois canaux en un `LoweredDag` avec CSE structurel : les
  sous-arbres identiques `(context, op, params, inputs)` partagent un même `LoweredVertex`, et les
  `warp` frames identiques partagent un même `LoweredContext` (`lower.ts:50-131`).
- `emitDag(dag)` (`emit.ts:50-149`) hisse tout `LoweredVertex` avec `usages >= 2` en variable locale
  `float v<n> = ...;` et chaque `LoweredContext` en `vec2 c<id> = ...;`.
- `compile(expression, { space })` (`emit.ts:152-224`) émet un fragment shader Shadertoy autonome
  (`mainImage(out vec4 fragColor, in vec2 fragCoord)`), en rejetant les shaders dépassant
  `MAX_SOURCE_LENGTH = 256_000` caractères (`emit.ts:32, 209-213`).
- **Manque de WebGL headless** : `packages/randomart-core` n'a pas de runtime WebGL. Les
  consommateurs (`packages/randomart-ui`) encapsulent `compiled.source` via `@repo/glaze`
  (`wrapShadertoyFragment`) pour WebGL2. Aucun paquet natif Node `headless-gl` / `gl` n'est
  installé ; `@playwright/test` et `@playwright/cli` sont dans le catalogue du workspace.

### Débit mono-thread mesuré (Node v26.15.1, 64×64 = 4 096 px/image)

Mesuré en mémoire contre `packages/randomart-core/src/*` :

| Étape / Charge de travail                                                 | Coût mesuré                                | Notes                                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `drawGrammar(rng)` (1 000 appels)                                         | **0.017 ms/grammaire** (17.27 ms / 1 000)  | `maxNodes` moyen = 36.9 (plage `[8, 67]`)                                                                                                            |
| `generate(grammar, seed)` (1 000 exprs, 100 grammaires tirées × 10 seeds) | **0.230 ms/expr** (229.69 ms / 1 000)      | ~4 350 expr/s                                                                                                                                        |
| `compile(expr, { space: 'oklch' })` (1 000 exprs)                         | **0.147 ms/expr** (146.58 ms / 1 000)      | Moyenne 3 565 caractères, max 7 140 (`<< 256 000`) ; 56.9 vertex moyens, 1.4 contexte                                                                |
| `evaluate()` + `toSrgb()` sur `GRAMMAR_PRESETS` (64×64)                   | **18.26–28.80 ms/img** (`0.14–0.22 Mpx/s`) | `warped` (hsl) : 18.26 ms ; `prism` (oklch) : 20.96 ms ; `monochrome` (srgb) : 21.66 ms ; `graphic` (srgb) : 25.58 ms ; `default` (oklch) : 28.80 ms |
| `evaluate()` seul sur exprs `drawGrammar` (64×64, 20 exprs)               | **81.20 ms/img** (`0.05 Mpx/s`)            | ~3–4× plus lent que les presets à cause de `maxNodes` plus grands (jusqu'à 67) et d'un `shareDepth` plus bas                                         |
| `toSrgb()` seul (64×64, 20 exprs)                                         | **0.49–1.72 ms/img**                       | `srgb` : 0.49 ms ; `hsl` : 0.86 ms ; `oklab` : 1.03 ms ; `oklch` : 1.72 ms                                                                           |

Extrapolation pour `evaluate()` CPU sur des expressions `drawGrammar` (un cœur) :

- **64×64** (4 096 px) : ~82 ms/img (~12 img/s ; 10 000 images ≈ 13.7 min)
- **128×128** (16 384 px) : ~325 ms/img (~3 img/s ; 10 000 images ≈ 54 min)
- **256×256** (65 536 px) : ~1.30 s/img (~0.77 img/s)

---

## 2. Contraintes de poids (`MAX_WEIGHT = 16`, `grammar.ts`)

- **`MAX_WEIGHT = 16`** (`packages/randomart-core/src/grammar.ts:7`).
- **`normalizeWeights(weights)`** (`grammar.ts:106-127`) :
    - Les noms d'opérateurs inconnus (`!isOpName(name)`) lèvent `RandomArtError`.
    - Les poids `undefined` et `0` sont omis de `Grammar.weights`.
    - Tout poids non entier, négatif ou `> 16` (`!Number.isInteger(weight) || weight < 0 || weight > MAX_WEIGHT`) lève `RandomArtError`. **Les valeurs ne sont jamais arrondies ni bornées.**
- **Tirage non normalisé** : les poids ne sont pas normalisés à somme 1. Pendant la génération,
  `drawOperator` (`generate.ts:116`) appelle `state.rng.weighted(pool, (name) => weightOf(state.grammar, name))`
  sur le sous-ensemble `pool` des opérateurs activés valides à `(depth, budget)`.
- **Invariants du vocabulaire (`assertVocabulary`, `grammar.ts:129-143`)** : une grammaire doit
  activer au moins un terminal (`arity === 0`) et un non-terminal (`arity > 0`), sinon
  `createGrammar` lève `RandomArtError`.
- **Bornes structurelles (`createGrammar`, `grammar.ts:166-223`)** : `minDepth >= 1`,
  `maxDepth >= minDepth`, `maxNodes >= 1`, et `0 <= shareDepth <= maxDepth` doivent tous être des
  entiers (sinon `RandomArtError`).

---

## 3. Cas limites de `InfeasibleGrammarError` (`errors.ts`, `grammar.ts`)

- `InfeasibleGrammarError` (`errors.ts:13-18`) est une sous-classe récupérable de `RandomArtError`,
  levée par `createGrammar` quand `minimumNodes(tempGrammar) > maxNodes` (`grammar.ts:214-220`).
- `minimumNodes(grammar)` (`grammar.ts:89-91`) calcule
  `createMinimumSizer(vocabulary(grammar), grammar.minDepth)(1)` :
    - `minimumSize(depth) = 1` pour `depth >= minDepth`.
    - `minimumSize(depth) = 1 + min_{op in vocab, arity > 0}(arity * minimumSize(depth + 1))` pour
      `depth < minDepth`.
    - `shareDepth` n'affecte pas `minimumNodes` (`maxNodes` est un budget par canal).
- **Explosion exponentielle sans opérateurs unaires** :
    - Opérateurs unaires activés (`abs`, `neg`, `sqr`, `sin`, `cos`) : `minimumNodes = minDepth`.
    - Plus petit opérateur non terminal activé avec `arity = 2` : `minimumNodes = 2^minDepth - 1`
      (par exemple `minDepth = 6` exige 63 nœuds ; `minDepth = 7` en exige 127).
    - Seuls des opérateurs ternaires activés (`mix`, `select`, `warp`, `arity = 3`) :
      `minimumNodes = (3^minDepth - 1) / 2` (par exemple `minDepth = 4` exige 40 nœuds ;
      `minDepth = 5` en exige 121, au-delà du `maxNodes` max de `drawGrammar` qui est 67).
- **`drawGrammar(rng, pins)` (`grammar.ts:251-280`)** : tire des poids aléatoires dans `[0, 16]`,
  force au moins un terminal et un non-terminal via `ensureEnabled` (`grammar.ts:145-160`), et tire
  `minDepth` dans `[1, 6]`, `maxDepth` dans `[minDepth, minDepth + 4]`, `maxNodes` dans `[8, 67]`,
  `shareDepth` dans `[0, maxDepth]`. Il intercepte `InfeasibleGrammarError` et réessaie jusqu'à
  `MAX_ATTEMPTS = 100`, en levant `GrammarDrawError` (`errors.ts:21-26`) si les 100 tentatives
  échouent.
- `maxFeasibleMinDepth(grammar, limit)` (`grammar.ts:97-104`) permet de clamper `minDepth` à la plus
  grande valeur de `[1, limit]` qui tient dans `grammar.maxNodes`.

---

## 4. Espaces colorimétriques et opérateurs disponibles

### Espaces colorimétriques (`packages/randomart-core/src/colors.ts`)

`COLOR_SPACES` / `COLOR_SPACE_IDS` (`colors.ts:96, 121`) définit 4 espaces, tous convertissant le
brut `[-1, 1]³` vers sRGB `[0, 1]³` :

| `ColorSpaceId` | Conversion                                                         | Coût supplémentaire                                                 |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `srgb`         | `clamp(raw * 0.5 + 0.5, 0, 1)`                                     | Aucun                                                               |
| `hsl`          | `h = raw.x*0.5+0.5`, `s =                                          | raw.y                                                               | `, `l = clamp(raw.z*0.5+0.5, 0, 1)` | HSL->RGB sans branche ni trigonométrie                            |
| `oklab`        | `L = clamp(raw.x*0.5+0.5, 0, 1)`, `a = raw.y*0.4`, `b = raw.z*0.4` | Recherche binaire de gamut chromatique en 12 étapes hors gamut sRGB |
| `oklch`        | `L = clamp(raw.x*0.5+0.5, 0, 1)`, `C =                             | raw.y                                                               | *0.4`, `h = (raw.z*0.5+0.5)*2π`     | `cos`/`sin` + recherche binaire de gamut chromatique en 12 étapes |

### Opérateurs (`packages/randomart-core/src/ops.ts`)

`OPS` / `OP_NAMES` (`ops.ts:251-395`) définit **20 opérateurs** (tous préservant `[-1, 1]`) :

- **Terminaux (`arity = 0`, 3)** :
    - `x`, `y` : terminaux de coordonnées avec modulation temporelle optionnelle (`amp` dans
      `[0, 1]` pas `0.1`, `phase` dans `[0, 1]` pas `0.1`, `cycles` dans `[1, 4]` pas `1` ; statiques
      quand `amp === 0`).
    - `const` : scalaire continu `value` dans `[-1, 1]` (arrondi à 3 décimales par
      `PARAM_DECIMALS = 3` dans `generate.ts:16`).
- **Arithmétique (12)** :
    - Unaires (`arity = 1`) : `neg`, `abs`, `sqr`.
    - Binaires (`arity = 2`) : `add` (`(a+b)*0.5`), `sub` (`(a-b)*0.5`), `mul` (`a*b`), `div`
      (`a/(1+|b|)`), `min`, `max`, `smin` (`k` dans `[0.05, 0.5]` pas `0.05`), `smax` (`k` dans
      `[0.05, 0.5]` pas `0.05`).
    - Ternaire (`arity = 3`) : `mix` (`mix(a, b, (c+1)*0.5)`).
- **Trigonométrie (`arity = 1`, 2)** : `sin` (`sin(π*a)`), `cos` (`cos(π*a)`).
- **Logique (2, supprimés à `depth < LOGIC_MIN_DEPTH` (`2`) dans `generate.ts:25, 111-114` sauf s'il
  n'existe aucun autre candidat)** :
    - Binaire (`arity = 2`) : `gt` (`a > b ? 1 : -1`).
    - Ternaire (`arity = 3`) : `select` (`a > 0 ? b : c`).
- **Transformation (1)** :
    - `warp` (`kind: 'warp'`, `arity = 3`) : `dx`, `dy`, `body`, plie les coordonnées via
      `ra_fold2(p + 0.5 * vec2(dx, dy))` dans `[-1, 1]²`.
