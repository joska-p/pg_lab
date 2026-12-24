# État de l'art : optimisation de grammaires visuelles et qualité-diversité

> Note de recherche pour le ticket [#91](https://github.com/joska-p/pg_lab/issues/91) (carte parente : [#88](https://github.com/joska-p/pg_lab/issues/88)).

## 1. Cadrage de notre problème par rapport à la littérature

Dans `@repo/randomart-core` ([`grammar.ts`](../../../packages/randomart-core/src/grammar.ts)), une
`Grammar` spécifie des `weights` d'opérateurs entiers dans `[0, 16]` accompagnés de bornes
structurelles (`minDepth`, `maxDepth`, `maxNodes`, `shareDepth`). Bornes structurelles fixées, un
vecteur de poids $\theta$ paramètre une **grammaire hors contexte probabiliste (PCFG)** sur des
arbres d'expressions mathématiques. Tirer une seed induit un arbre d'expression
$T \sim p(T \mid \theta, \text{seed})$, qui se rend en image $I = \text{render}(T)$.

Cela place notre problème à l'intersection de trois lignées de recherche :

1. **La synthèse visuelle par arbres d'expressions** (Sims, Random Art, Picbreeder/CPPNs).
2. **L'optimisation de paramètres de grammaires probabilistes** (EDA-GP, CEM, CMA-ES).
3. **L'esthétique computationnelle non supervisée et la qualité-diversité (QD)** (mesures
   inspirées de Birkhoff, MAP-Elites, CMA-ME).

Point crucial : contrairement au Genetic Programming (GP) classique ou à Picbreeder — qui
optimisent des arbres d'expressions ou des réseaux _individuels_ — notre cible initiale est
d'optimiser les **paramètres de distribution** $\theta$ de la grammaire elle-même, afin que les
tirages _typiques_ sur beaucoup de seeds soient non dégénérés, intéressants et divers.

---

## 2. Grammaires d'expressions visuelles et encodages indirects

- **Arbres d'expressions symboliques — Karl Sims (1991)** : _Artificial Evolution for Computer
  Graphics_ (ACM SIGGRAPH '91, [DOI: 10.1145/127719.122752](https://doi.org/10.1145/127719.122752)).
  Introduit l'évolution de S-expressions symboliques en LISP sur $(x, y)$ avec des opérateurs
  arithmétiques, trigonométriques et vectoriels. Comme définir une fonction de fitness pour la
  beauté était intractable, Sims utilisait la **sélection interactive** (humain dans la boucle).
- **Random Art — Andrej Bauer** : [random-art.org](https://www.random-art.org/about/). Utilise un
  PRNG déterministe seedé par une chaîne d'entrée pour développer une grammaire d'expressions
  pondérée en une fonction continue $F: [-1, 1]^2 \to [-1, 1]^3$. Montre qu'un choix soigné
  d'opérateurs et que les poids de la grammaire gouvernent fortement le taux de base de résultats
  esthétiques sur des seeds arbitraires.
- **CPPNs et Picbreeder — Stanley (2007) ; Secretan et al. (2008, 2011)** : _Picbreeder: Evolving
  Pictures Collaboratively Online_ (ACM CHI '08, [DOI:
  10.1145/1357054.1357332](https://doi.org/10.1145/1357054.1357332) ; _Evolutionary Computation_,
  2011). Les Compositional Pattern Producing Networks (CPPNs) généralisent les arbres d'expressions
  en DAG avec des fonctions d'activation variées (sinus, gaussienne, sigmoïde) sur $(x, y, r)$,
  produisant naturellement symétries, répétitions et dégradés lisses.
    - **Leçon clé pour `@repo/randomart-core`** : le principal constat de Picbreeder est que des
      artefacts complexes, reconnaissables ou captivants émergent rarement d'une optimisation directe
      vers une cible fixe ; ils émergent via des **marches** (_stepping stones_) — des formes
      intermédiaires inattendues découvertes par exploration ouverte et ramification.

---

## 3. Optimiser les poids d'une grammaire (PCFG, CEM, CMA-ES)

### 3.1 Algorithmes d'estimation de distribution à base de grammaires (EDA-GP)

Plutôt que de muter des arbres individuels, les algorithmes EDA-GP maintiennent un modèle
probabiliste sur les règles de grammaire et mettent à jour les probabilités des règles à partir des
fréquences empiriques des individus les mieux sélectionnés :

- **SG-GP (Stochastic Grammar-based GP)** — Ratle & Sebag (2001) : maintient une SCFG (Stochastic
  Context-Free Grammar) fixe et met à jour les probabilités des règles de production vers leurs
  fréquences empiriques dans les individus les mieux notés (style PBIL). S'avère naturellement
  résistant au gonflement des expressions comparé au crossover GP standard.
- **PEEL (Program Evolution with Explicit Learning)** — Shan, Abbass & McKay (2003) : étend SG-GP
  en conditionnant les probabilités des règles sur la **profondeur de l'arbre et la position
  relative du nœud** (via une Search Space Description Table).
    - **Pertinence** : valide directement l'hypothèse différée de la carte #88 : les poids globaux
      d'opérateurs sont un point de départ propre (comme SG-GP), tandis que des poids conditionnés
      par la profondeur ou le parent (comme PEEL) sont l'étape suivante naturelle si les poids
      globaux plafonnent.

### 3.2 Cross-Entropy Method (CEM)

- **Source principale** : de Boer, Kroese, Mannor & Rubinstein (2005), _A Tutorial on the
  Cross-Entropy Method_, _Annals of Operations Research_ 134(1), [DOI:
  10.1007/s10479-005-5724-z](https://doi.org/10.1007/s10479-005-5724-z).
- **Formulation concrète pour `Grammar`** :
    1. Paramétrer des logits continus de poids $\mu \in \mathbb{R}^K$ (ou une gaussienne multivariée
       $\mathcal{N}(\mu, \text{diag}(\sigma^2))$ sur les logits), convertis en poids de grammaire via
       $w_k = \text{round}(W_{\max} \cdot \text{softmax}(\mu)_k)$ ou une mise à l'échelle tronquée,
       en imposant au moins un terminal ($a=0$) et un non-terminal ($a>0$) avec $w_k \ge 1$.
    2. Tirer $N$ grammaires candidates $\theta_1, \dots, \theta_N$.
    3. Estimer la qualité espérée de chaque candidate sur $M$ seeds :
       $$J(\theta_i) = \frac{1}{M} \sum_{j=1}^{M} S\bigl(\text{render}(T(\theta_i, \text{seed}_j))\bigr)$$
    4. Sélectionner l'ensemble d'élites au quantile supérieur $\rho$ (par exemple $\rho = 0.1$–$0.2$)
       et mettre à jour les paramètres de distribution avec un lissage $\alpha \in (0, 1]$ :
       $$\mu_{t+1} = \alpha \, \hat{\mu}_{\mathcal{E}} + (1 - \alpha)\,\mu_t, \qquad \sigma_{t+1}^2 = \alpha \, \hat{\sigma}_{\mathcal{E}}^2 + (1 - \alpha)\,\sigma_t^2$$
- **Limite** : le CEM standard utilise une covariance diagonale et converge vers un **unique** pic
  unimodal, ce qui détruit la diversité inter-grammaires.

### 3.3 Covariance Matrix Adaptation Evolution Strategy (CMA-ES)

- **Source principale** : Hansen & Ostermeier (2001), _Completely Derandomized Self-Adaptation in
  Evolution Strategies_, _Evolutionary Computation_ 9(2):159–195, [DOI:
  10.1162/106365601750190398](https://doi.org/10.1162/106365601750190398).
- **Formulation concrète** : fait évoluer une normale multivariée à covariance complète
  $\mathcal{N}(m_t, \sigma_t^2 C_t)$ sur des logits de poids continus $\theta \in \mathbb{R}^K$, en
  adaptant la taille de pas $\sigma_t$ et la covariance $C_t$ via des mises à jour rang-$\mu$ et
  cumulation (chemins d'évolution).
- **Pourquoi c'est mieux que le CEM diagonal** : les poids d'opérateurs sont fortement
  **non séparables** (par exemple augmenter `sin` ne marche que si `mul` et les terminaux de
  coordonnées sont ajustés en même temps). CMA-ES capture automatiquement les corrélations par
  paires d'opérateurs, même s'il reste un optimiseur unimodal à lui seul.

---

## 4. Scoring automatique d'esthétique, de complexité et de dégénérescence

Dans l'art évolutif non supervisé, la littérature sépare la **validité technique** (non
dégénérescence : valeurs finies, variance non plate, plage dynamique) des **proxys esthétiques** :

1. **Complexité de compression inspirée de Birkhoff — Machado & Cardoso (1998)** (_Computing
   Aesthetics_, SBIA '98 ; système NEvAr) :
   Adapte la mesure esthétique de George Birkhoff $M = O / C$ (ordre sur complexité) avec deux
   proxys de compression :
   $$\text{Aesthetic Value} = C_{Va} \cdot \left(\frac{IC}{PC(t_1)}\right)^b \cdot \left(1 - \frac{PC(t_0)}{PC(t_1)}\right)^c$$
   où **Image Complexity ($IC$)** est approchée par la taille/distorsion de compression JPEG
   (imprévisibilité brute), et **Processing Complexity ($PC$)** par la **compression fractale** aux
   temps de perception $t_0, t_1$ (capturant l'auto-similarité et l'ordre visuel). Le ratio
   récompense les images **riches en information mais structurellement compressibles** — évitant
   à la fois les toiles blanches/plates et le bruit blanc.

2. **Mesures informationnelles — Rigau, Feixas & Sbert (2008)** : _Informational Aesthetics
   Measures_, _IEEE Computer Graphics and Applications_ 28(2), [DOI:
   10.1109/MCG.2008.34](https://doi.org/10.1109/MCG.2008.34). Formalise l'ordre et la complexité via
   l'**entropie de Shannon** des distributions de couleur/luminance et la **complexité de
   Kolmogorov/compression** (approchée par des compresseurs sans perte comme gzip/PNG ou la distance
   de compression normalisée).

3. **Normalité du gradient (modèle « courbe en cloche ») — Ross, Ralph & Zong (2006)** :
   _Evolutionary Image Synthesis Using a Model of Aesthetics_, IEEE CEC '06. Basé sur le constat
   empirique de William Ralph que les beaux-arts présentent des distributions approximativement
   normales (courbe en cloche) des gradients de couleur locaux ; note les images selon leur
   proximité avec un profil normal/log-normal cible de l'histogramme des gradients.

4. **Évaluation croisée des mesures esthétiques — den Heijer & Eiben (2010, 2014)** :
   _Comparing Aesthetic Measures for Evolutionary Art_ (EvoMUSART 2010) et _Investigating Aesthetic
   Measures for Unsupervised Evolutionary Art_ (_Swarm and Evolutionary Computation_, 2014).
    - **Constat empirique critique** : chaque mesure esthétique algorithmique imprime un biais
      stylistique fort et reconnaissable sur l'art évolué. Les images optimisées pour maximiser la
      mesure $A$ sont souvent mal notées par la mesure $B$ (« faible flexibilité »). S'appuyer sur
      un proxy unique rétrécit le répertoire visuel.

---

## 5. Pièges : loi de Goodhart, reward hacking et effondrement de modes

1. **Loi de Goodhart et reward hacking** :
   _« Quand une mesure devient une cible, elle cesse d'être une bonne mesure. »_
    - **Reward hacking de proxy classique** : optimiser une entropie brute ou une densité de bords
      pousse les grammaires vers des damiers haute fréquence, des interférences de Moiré ou des
      rayures saturées dures — maximisant le proxy tout en produisant des artefacts visuellement
      répétitifs.
    - **Reward hacking de proxy appris / VLM (CLIP, sondes esthétiques, PickScore, HPSv2)** : dans
      l'optimisation par gradient ou évolution contre des prédicteurs esthétiques basés sur CLIP,
      les générateurs exploitent les angles morts via des « glitches esthétiques » —
      sur-accentuation, contraste néon extrême, textures brillantes ou artefacts de pseudo-texte —
      sans intérêt structurel réel.

2. **Effondrement de modes (inter-grammaires et intra-grammaire)** :
    - **Effondrement inter-grammaires** : les optimiseurs unimodaux (CEM, CMA-ES) convergent vers
      une unique « zone idéale » de grammaire qui exploite la fonction de score.
    - **Effondrement intra-grammaire** : une grammaire peut être bien notée en moyenne en ignorant
      la seed (par exemple en pondérant fortement des constantes ou des opérations dégénérées qui
      produisent presque le même dégradé ou motif pour chaque seed).

3. **Paysages de fitness trompeurs — Lehman & Stanley (2011)** :
   _Abandoning Objectives: Evolution through the Search for Novelty Alone_, _Evolutionary
   Computation_ 19(2):189–223, [DOI: 10.1162/EVCO_a_00025](https://doi.org/10.1162/EVCO_a_00025). La
   recherche guidée uniquement par un objectif se piège dans des optima locaux trompeurs (par
   exemple des dégradés lisses et sûrs) et jette les marches nécessaires pour atteindre des
   régimes visuels complexes.

### Atténuations concrètes pour l'optimisation de `Grammar`

- **Séparer les filtres durs des scores souples** : traiter la non-dégénérescence (pixels finis,
  variance minimale de luminance, écrêtage non saturé) comme un filtre binaire ou un seuil de taux
  de passage plutôt qu'une récompense non bornée à maximiser.
- **Pénaliser l'effondrement intra-grammaire** : inclure un terme de diversité au sein des $M$ seeds
  évaluées (par exemple distance moyenne par paires dans un espace compact de caractéristiques
  d'image/plongement) pour que les grammaires restent sensibles à la seed.
- **Proxys en ensemble / bornés** : combiner des proxys orthogonaux (par exemple ratio de
  compression PNG/JPEG + bornes d'entropie/gradient) ou clamper/cibler des plages intermédiaires au
  lieu de maximiser sans borne.

---

## 6. Qualité-diversité (QD) et mécanismes de diversité

Plutôt que de chercher une unique « meilleure » grammaire, les algorithmes de **qualité-diversité**
éclairent un espace de solutions diverses et performantes (Pugh, Soros & Stanley, 2016, _Quality
Diversity: A New Frontier for Evolutionary Computation_, _Frontiers in Robotics and AI_, [DOI:
10.3389/frobt.2016.00040](https://doi.org/10.3389/frobt.2016.00040)).

### 6.1 MAP-Elites

- **Source principale** : Mouret & Clune (2015), _Illuminating search spaces by mapping elites_,
  [arXiv:1504.04909](https://arxiv.org/abs/1504.04909).
- **Mécanisme** : définir une **caractérisation de comportement** (BC) de faible dimension
  (espace de caractéristiques) discrétisée en une grille de cellules. Les grammaires candidates sont
  évaluées à la fois pour leur qualité $Q(\theta)$ et leur descripteur de comportement $b(\theta)$.
  Une cellule conserve la grammaire à la meilleure qualité dans cette niche comportementale.
- **BC candidates pour notre expérience `Grammar`** :
    - _BC dans l'espace image_ (moyennées sur $M$ seeds) : par exemple `(fréquence spatiale /
      densité de bords, entropie couleur)` ou `(symétrie, complexité fractale/compression)`.
    - _BC dans l'espace grammaire_ : par exemple `(entropie normalisée des poids d'opérateurs, ratio
      d'opérateurs trigonométriques vs arithmétiques)`.

### 6.2 CMA-ME (Covariance Matrix Adaptation MAP-Elites)

- **Source principale** : Fontaine, Togelius, Nikolaidis & Hoover (2020), _Covariance Matrix
  Adaptation for the Rapid Illumination of Behavior Space_, GECCO '20, [arXiv:1912.02400](https://arxiv.org/abs/1912.02400).
- **Mécanisme** : remplace les mutations aléatoires de MAP-Elites par plusieurs **émetteurs
  CMA-ES** qui adaptent tailles de pas et matrices de covariance pour explorer rapidement l'espace
  de comportements et remplir l'archive (en optimisant l'amélioration de l'archive plutôt qu'un
  unique pic global).
- **Pertinence** : fait directement le pont entre notre base CEM/CMA-ES et la préservation de la
  diversité — permettant une optimisation continue des logits de poids tout en maintenant un
  répertoire explicite de grammaires visuellement distinctes.

---

## 7. À retenir pour la spécification de l'expérience de validation (#88)

1. **Base** : **CEM** ou **CMA-ES** sur des logits de poids continus (convertis en poids entiers
   `[0, 16]`) est la bonne base unimodale pour tester si les poids de grammaire séparent
   significativement les taux d'images non dégénérées/intéressantes entre seeds.
2. **Hygiène du scoring** : garder la **non-dégénérescence** comme filtre dur d'objectif, et
   associer tout proxy automatique d'**intérêt** à des bornes multi-métriques et à une vérification
   de **diversité de seeds intra-grammaire** pour détecter tôt le Goodharting et l'insensibilité aux
   seeds.
3. **Voie d'amélioration de la diversité** : si CEM/CMA-ES démontre la séparabilité mais s'effondre
   vers un seul style visuel, **MAP-Elites** ou **CMA-ME** sur une archive 2D de caractéristiques
   d'image fournit un mécanisme QD non neuronal fondé pour préserver la diversité inter-grammaires —
   et donne une base plus solide avant de décider si un générateur neuronal est justifié.
