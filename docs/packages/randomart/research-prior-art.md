# Prior Art on Visual Grammar Optimization and Quality-Diversity

> Research note for [issue #91](https://github.com/joska-p/pg_lab/issues/91) (parent map: [issue #88](https://github.com/joska-p/pg_lab/issues/88)).

## 1. Framing Our Problem Against the Literature

In `@repo/randomart-core` ([`grammar.ts`](../../../packages/randomart-core/src/grammar.ts)), a `Grammar` specifies integer operator `weights` in `[0, 16]` alongside structural bounds (`minDepth`, `maxDepth`, `maxNodes`, `shareDepth`). With structural bounds fixed, a weight vector $\theta$ parameterizes a **Probabilistic Context-Free Grammar (PCFG)** over mathematical expression trees. Sampling a seed induces an expression tree $T \sim p(T \mid \theta, \text{seed})$, which renders to an image $I = \text{render}(T)$.

This places our problem at the intersection of three research lineages:
1. **Expression-tree visual synthesis** (Sims, Random Art, Picbreeder/CPPNs).
2. **Parameter optimization over probabilistic grammars** (EDA-GP, CEM, CMA-ES).
3. **Unsupervised computational aesthetics and Quality-Diversity (QD)** (Birkhoff-inspired measures, MAP-Elites, CMA-ME).

Crucially, unlike standard Genetic Programming (GP) or Picbreeder—which optimize *individual* expression trees or networks—our initial target is optimizing the **distribution parameters** $\theta$ of the grammar itself so that *typical* draws across many seeds are non-degenerate, interesting, and diverse.

---

## 2. Visual Expression Grammars and Indirect Encodings

- **Symbolic Expression Trees — Karl Sims (1991)**: *Artificial Evolution for Computer Graphics* (ACM SIGGRAPH '91, [DOI: 10.1145/127719.122752](https://doi.org/10.1145/127719.122752)). Introduced evolving symbolic LISP S-expressions over $(x, y)$ coordinates using arithmetic, trigonometric, and vector operators. Because defining a mathematical fitness function for beauty was intractable, Sims used **interactive selection** (human-in-the-loop).
- **Random Art — Andrej Bauer**: [random-art.org](https://www.random-art.org/about/). Uses a deterministic PRNG seeded by an input string to expand a weighted expression grammar into a continuous function $F: [-1, 1]^2 \to [-1, 1]^3$. Demonstrates that careful operator choice and grammar weights strongly govern the baseline aesthetic hit rate across arbitrary seeds.
- **CPPNs & Picbreeder — Stanley (2007); Secretan et al. (2008, 2011)**: *Picbreeder: Evolving Pictures Collaboratively Online* (ACM CHI '08, [DOI: 10.1145/1357054.1357332](https://doi.org/10.1145/1357054.1357332); *Evolutionary Computation*, 2011). Compositional Pattern Producing Networks (CPPNs) generalize expression trees into DAGs with diverse activation functions (sine, Gaussian, sigmoid) over $(x, y, r)$, naturally producing symmetry, repetition, and smooth gradients.
  - **Key lesson for `@repo/randomart-core`**: Picbreeder's major finding was that complex, recognizable, or compelling artifacts rarely emerge from direct optimization toward a fixed target; they emerge via **stepping stones**—unexpected intermediate forms discovered through open-ended exploration and branching.

---

## 3. Optimizing Grammar Weights (PCFGs, CEM, CMA-ES)

### 3.1 Grammar-Based Estimation of Distribution Algorithms (EDA-GP)
Instead of mutating individual trees, EDA-GP algorithms maintain a probabilistic model over grammar rules and update rule probabilities from high-scoring samples:
- **SG-GP (Stochastic Grammar-based GP)** — Ratle & Sebag (2001): Maintains a fixed Stochastic Context-Free Grammar (SCFG) and updates production rule probabilities toward their empirical frequencies in the top-selected individuals (PBIL-style). Shown to naturally resist expression bloat compared to standard GP crossover.
- **PEEL (Program Evolution with Explicit Learning)** — Shan, Abbass & McKay (2003): Extends SG-GP by conditioning rule probabilities on **tree depth and relative node location** (via a Search Space Description Table).
  - **Relevance**: Directly validates the deferred hypothesis in map #88: global operator weights are a clean starting point (like SG-GP), while depth- or parent-conditioned weights (like PEEL) are the natural next step if global weights plateau.

### 3.2 Cross-Entropy Method (CEM)
- **Primary source**: de Boer, Kroese, Mannor & Rubinstein (2005), *A Tutorial on the Cross-Entropy Method*, *Annals of Operations Research* 134(1), [DOI: 10.1007/s10479-005-5724-z](https://doi.org/10.1007/s10479-005-5724-z).
- **Concrete formulation for `Grammar`**:
  1. Parameterize continuous weight logits $\mu \in \mathbb{R}^K$ (or a multivariate Gaussian $\mathcal{N}(\mu, \text{diag}(\sigma^2))$ over logits), mapped to grammar weights via $w_k = \text{round}(W_{\max} \cdot \text{softmax}(\mu)_k)$ or clipped scaling, enforcing at least one terminal ($a=0$) and one non-terminal ($a>0$) with $w_k \ge 1$.
  2. Sample $N$ candidate grammars $\theta_1, \dots, \theta_N$.
  3. Estimate each candidate's expected quality over $M$ seeds:
     $$J(\theta_i) = \frac{1}{M} \sum_{j=1}^{M} S\bigl(\text{render}(T(\theta_i, \text{seed}_j))\bigr)$$
  4. Select the top $\rho$-quantile elite set $\mathcal{E}$ (e.g., $\rho = 0.1$–$0.2$) and update distribution parameters with smoothing $\alpha \in (0, 1]$:
     $$\mu_{t+1} = \alpha \, \hat{\mu}_{\mathcal{E}} + (1 - \alpha)\,\mu_t, \qquad \sigma_{t+1}^2 = \alpha \, \hat{\sigma}_{\mathcal{E}}^2 + (1 - \alpha)\,\sigma_t^2$$
- **Limitation**: Standard CEM uses a diagonal covariance and converges to a **single** unimodal peak, which destroys inter-grammar diversity.

### 3.3 Covariance Matrix Adaptation Evolution Strategy (CMA-ES)
- **Primary source**: Hansen & Ostermeier (2001), *Completely Derandomized Self-Adaptation in Evolution Strategies*, *Evolutionary Computation* 9(2):159–195, [DOI: 10.1162/106365601750190398](https://doi.org/10.1162/106365601750190398).
- **Concrete formulation**: Evolves a full-covariance multivariate normal $\mathcal{N}(m_t, \sigma_t^2 C_t)$ over continuous weight logits $\theta \in \mathbb{R}^K$, adapting step size $\sigma_t$ and covariance $C_t$ via rank-$\mu$ updates and cumulation (evolution paths).
- **Why it improves on diagonal CEM**: Operator weights are strongly **non-separable** (e.g., increasing `sin` may only work if `mul` and coordinate terminals are co-adjusted). CMA-ES captures pairwise operator correlations automatically, though it remains a unimodal optimizer on its own.

---

## 4. Automatic Aesthetic, Complexity, and Degeneracy Scoring

In unsupervised evolutionary art, literature separates **technical validity** (non-degeneracy: finite values, non-flat variance, dynamic range) from **aesthetic proxies**:

1. **Birkhoff-Inspired Compression Complexity — Machado & Cardoso (1998)** (*Computing Aesthetics*, SBIA '98; NEvAr system):
   Adapted George Birkhoff's aesthetic measure $M = O / C$ (order over complexity) using two compression proxies:
   $$\text{Aesthetic Value} = C_{Va} \cdot \left(\frac{IC}{PC(t_1)}\right)^b \cdot \left(1 - \frac{PC(t_0)}{PC(t_1)}\right)^c$$
   where **Image Complexity ($IC$)** is approximated by JPEG compression size/distortion (raw unpredictability), and **Processing Complexity ($PC$)** is approximated by **fractal compression** at perception times $t_0, t_1$ (capturing self-similarity and visual order). The ratio rewards images that are **information-rich yet structurally compressible**—avoiding both blank/flat canvases and white noise.

2. **Information-Theoretic Measures — Rigau, Feixas & Sbert (2008)**:
   *Informational Aesthetics Measures*, *IEEE Computer Graphics and Applications* 28(2), [DOI: 10.1109/MCG.2008.34](https://doi.org/10.1109/MCG.2008.34). Formalizes order and complexity via **Shannon entropy** of color/luminance distributions and **Kolmogorov/compression complexity** (approximated via lossless compressors like gzip/PNG or normalized compression distance).

3. **Gradient Normality ("Bell Curve" Model) — Ross, Ralph & Zong (2006)**:
   *Evolutionary Image Synthesis Using a Model of Aesthetics*, IEEE CEC '06. Based on William Ralph's empirical finding that fine art exhibits approximately normal (bell-curve) distributions of local color gradients; scores images by how closely their gradient histogram matches a target normal/log-normal profile.

4. **Cross-Evaluation of Aesthetic Measures — den Heijer & Eiben (2010, 2014)**:
   *Comparing Aesthetic Measures for Evolutionary Art* (EvoMUSART 2010) and *Investigating Aesthetic Measures for Unsupervised Evolutionary Art* (*Swarm and Evolutionary Computation*, 2014).
   - **Critical empirical finding**: Every algorithmic aesthetic measure imprints a strong, recognizable **stylistic bias** on evolved art. Images evolved to maximize measure $A$ frequently score poorly under measure $B$ ("low flexibility"). Relying on a single proxy narrows the visual repertoire.

---

## 5. Pitfalls: Goodhart's Law, Reward Hacking, and Mode Collapse

1. **Goodhart's Law & Reward Hacking**:
   *"When a measure becomes a target, it ceases to be a good measure."*
   - **Classical proxy hacking**: Optimizing a raw entropy or edge-density score pushes grammars toward high-frequency checkerboards, Moiré interference, or harsh saturated stripes—maximizing the proxy while producing visually repetitive artifacts.
   - **Learned / VLM proxy hacking (CLIP, aesthetic probes, PickScore, HPSv2)**: In gradient or evolutionary optimization against CLIP-based aesthetic predictors, generators exploit blind spots via "aesthetic glitches"—oversharpening, extreme neon contrast, glossy textures, or pseudo-text artifacts—without genuine structural interest.

2. **Mode Collapse (Inter-Grammar and Intra-Grammar)**:
   - **Inter-grammar collapse**: Unimodal optimizers (CEM, CMA-ES) converge to a single "sweet spot" grammar that games the scoring function.
   - **Intra-grammar collapse**: A grammar can score well on average by ignoring the seed (e.g., heavily weighting constants or degenerate operations that produce nearly the same gradient or pattern for every seed).

3. **Deceptive Fitness Landscapes — Lehman & Stanley (2011)**:
   *Abandoning Objectives: Evolution through the Search for Novelty Alone*, *Evolutionary Computation* 19(2):189–223, [DOI: 10.1162/EVCO_a_00025](https://doi.org/10.1162/EVCO_a_00025). Pure objective-driven search gets trapped in deceptive local optima (e.g., safe smooth gradients) and discards the stepping stones needed to reach complex visual regimes.

### Concrete Mitigations for `Grammar` Optimization
- **Separate hard gates from soft scores**: Treat non-degeneracy (finite pixels, minimum luminance variance, non-saturated clipping) as a binary filter or pass-rate threshold rather than an unbounded reward to maximize.
- **Penalize intra-grammar seed collapse**: Include a within-grammar diversity term across the $M$ evaluated seeds (e.g., mean pairwise distance in a compact image feature/embedding space) so grammars must remain seed-sensitive.
- **Ensemble / bounded proxies**: Combine orthogonal proxies (e.g., PNG-vs-JPEG compression ratio + gradient/entropy bounds) or clamp/target intermediate ranges rather than maximizing unboundedly.

---

## 6. Quality-Diversity (QD) and Diversity Mechanisms

Instead of seeking one "best" grammar, **Quality-Diversity** algorithms illuminate a space of diverse, high-performing solutions (Pugh, Soros & Stanley, 2016, *Quality Diversity: A New Frontier for Evolutionary Computation*, *Frontiers in Robotics and AI*, [DOI: 10.3389/frobt.2016.00040](https://doi.org/10.3389/frobt.2016.00040)).

### 6.1 MAP-Elites
- **Primary source**: Mouret & Clune (2015), *Illuminating search spaces by mapping elites*, [arXiv:1504.04909](https://arxiv.org/abs/1504.04909).
- **Mechanism**: Define a low-dimensional **Behavior Characterization (BC)** (feature space) discretized into a grid of cells. Candidate grammars are evaluated for both quality $Q(\theta)$ and behavior descriptor $b(\theta)$. A cell retains whichever grammar achieves the highest quality within that behavioral niche.
- **Candidate BCs for our `Grammar` experiment**:
  - *Image-space BCs* (averaged over $M$ seeds): e.g., `(spatial frequency / edge density, color entropy)` or `(symmetry, fractal/compression complexity)`.
  - *Grammar-space BCs*: e.g., `(normalized operator weight entropy, trigonometric-vs-arithmetic operator ratio)`.

### 6.2 CMA-ME (Covariance Matrix Adaptation MAP-Elites)
- **Primary source**: Fontaine, Togelius, Nikolaidis & Hoover (2020), *Covariance Matrix Adaptation for the Rapid Illumination of Behavior Space*, GECCO '20, [arXiv:1912.02400](https://arxiv.org/abs/1912.02400).
- **Mechanism**: Replaces random mutations in MAP-Elites with multiple **CMA-ES emitters** that adapt step sizes and covariance matrices to rapidly explore and fill the archive (optimizing for archive improvement rather than a single global peak).
- **Relevance**: Directly bridges our CEM/CMA-ES baseline and diversity preservation—allowing continuous weight-logit optimization while maintaining an explicit repertoire of visually distinct grammars.

---

## 7. Key Takeaways for the Validation Experiment Spec (#88)

1. **Baseline**: **CEM** or **CMA-ES** over continuous weight logits (mapped to integer `[0, 16]` weights) is the right unimodal baseline to test whether grammar weights meaningfully separate non-degenerate/interesting rates across seeds.
2. **Scoring hygiene**: Keep **non-degeneracy** as a hard objective filter, and pair any automatic **interestingness** proxy with multi-metric bounds and an **intra-grammar seed-diversity** check to detect Goodharting and seed-insensitivity early.
3. **Diversity upgrade path**: If CEM/CMA-ES demonstrates separability but collapses to one visual style, **MAP-Elites** or **CMA-ME** over a 2D image-feature archive provides a principled, non-neural QD mechanism to preserve inter-grammar diversity—and gives a stronger baseline before deciding whether a neural generator is justified.
