import { ClassroomLink } from '../components/ClassroomLink';

export function ParticleAnatomy() {
    return (
        <>
            <header className="ref-header">
                <p className="eyebrow">Référence · Systèmes de particules</p>
                <h1>Anatomie d'une particule</h1>
                <p className="lede">
                    La feuille de triche à garder ouverte pendant les leçons : pipeline, état,
                    équations, cycle de vie et vocabulaire.
                </p>
                <ul className="meta">
                    <li>À imprimer</li>
                    <li>Vocabulaire de référence</li>
                    <li>Canvas 2D puis shaders</li>
                </ul>
            </header>
            <main>
                <section aria-labelledby="pipeline">
                    <h2 id="pipeline">Le pipeline</h2>
                    <p>
                        Un système de particules n'est pas un objet mystérieux : c'est une boucle en
                        quatre temps. Reeves a formulé l'idée dès 1983 : des particules naissent,
                        évoluent à l'intérieur du système, puis meurent.
                    </p>
                    <ol className="pipeline">
                        <li>
                            <strong>Émettre</strong>{' '}
                            <span>
                                Créer un état initial : position, vitesse, âge 0, durée de vie.
                            </span>
                        </li>
                        <li>
                            <strong>Intégrer</strong>{' '}
                            <span>
                                Avancer chaque particule d'un pas de temps <code>dt</code>.
                            </span>
                        </li>
                        <li>
                            <strong>Rendre</strong>{' '}
                            <span>Dessiner à partir de l'état, sans le modifier.</span>
                        </li>
                        <li>
                            <strong>Retirer</strong>{' '}
                            <span>
                                Supprimer la particule quand <code>{`age >= lifetime`}</code>.
                            </span>
                        </li>
                    </ol>
                    <p>
                        En Canvas 2D, l'émetteur, l'intégration, le rendu et le retrait vivent
                        souvent dans la même boucle. Plus tard, sur GPU, l'émission et l'intégration
                        pourront tourner dans des shaders tandis que le rendu restera une passe
                        séparée : le <em>modèle</em>, lui, ne change pas.
                    </p>
                </section>
                <section aria-labelledby="etat">
                    <h2 id="etat">L'état minimal</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Champ</th>
                                    <th>Unité</th>
                                    <th>Rôle</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <code>x</code>, <code>y</code>
                                    </td>
                                    <td>pixels (CSS px)</td>
                                    <td>Position dans l'espace de dessin.</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>vx</code>, <code>vy</code>
                                    </td>
                                    <td>pixels / seconde</td>
                                    <td>Vitesse : de combien la position change par seconde.</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>age</code>
                                    </td>
                                    <td>secondes</td>
                                    <td>Temps écoulé depuis la naissance.</td>
                                </tr>
                                <tr>
                                    <td>
                                        <code>lifetime</code>
                                    </td>
                                    <td>secondes</td>
                                    <td>Durée de vie totale avant la mort.</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p>
                        Depuis la leçon 03, les forces sont un paramètre explicite de{' '}
                        <code>stepParticle</code> :{' '}
                        <code>{`ParticleForces = { gravity, drag }`}</code>, avec{' '}
                        <code>{`DEFAULT_FORCES = { gravity: 450, drag: 0 }`}</code>. La gravité
                        n'est plus une constante cachée dans le noyau ; voir{' '}
                        <ClassroomLink to="reference/forces-and-drag">
                            Forces &amp; traînée
                        </ClassroomLink>
                        .
                    </p>
                </section>
                <section aria-labelledby="equations">
                    <h2 id="equations">Les équations du pas</h2>
                    <div
                        className="formula"
                        aria-label="Équations d'intégration d'une particule avec traînée"
                    >
                        <div>
                            <span className="comment">
                                &#47;&#47; 1. traînée : vitesse → vitesse amortie
                            </span>
                        </div>
                        <div>d ← exp(-drag · dt)</div>
                        <div>vx ← vx · d</div>
                        <div>vy ← vy · d</div>
                        <div>
                            <span className="comment">
                                &#47;&#47; 2. gravité : accélération → vitesse
                            </span>
                        </div>
                        <div>vy ← vy + gravity · dt</div>
                        <div>
                            <span className="comment">&#47;&#47; 3. vitesse → position</span>
                        </div>
                        <div>x ← x + vx · dt</div>
                        <div>y ← y + vy · dt</div>
                        <div>
                            <span className="comment">&#47;&#47; 4. horloge de la particule</span>
                        </div>
                        <div>age ← age + dt</div>
                    </div>
                    <p>
                        On amortit puis on met la vitesse à jour <em>avant</em> la position (Euler
                        semi-implicite) : c'est l'ordre standard, celui qui reste cohérent quand on
                        ajoute d'autres forces. <code>dt</code> est en secondes, jamais en nombre
                        d'images. Avec <code>drag = 0</code>, le facteur <code>d</code> vaut 1 et on
                        retrouve exactement le pas de la leçon 01.
                    </p>
                    <div className="callout">
                        <p className="callout-title">Bonne habitude</p>
                        <p>
                            Dans la coquille, borne <code>dt</code> :{' '}
                            <code>Math.min((now - last) / 1000, 1 / 30)</code>. Sans cela, un onglet
                            resté en arrière-plan peut produire un <code>dt</code> de plusieurs
                            secondes et faire « téléporter » la particule.
                        </p>
                    </div>
                </section>
                <section aria-labelledby="cycle">
                    <h2 id="cycle">Le cycle de vie</h2>
                    <div className="formula" aria-label="Formules de cycle de vie">
                        <div>
                            u ← min(1, age / lifetime){' '}
                            <span className="comment">&#47;&#47; fraction de vie</span>
                        </div>
                        <div>
                            alpha ← 1 - u{' '}
                            <span className="comment">&#47;&#47; opacité au rendu</span>
                        </div>
                        <div>morte ⇔ age ≥ lifetime</div>
                    </div>
                    <ul>
                        <li>
                            <strong>Naissance :</strong> <code>age = 0</code>, donc{' '}
                            <code>u = 0</code> et <code>alpha = 1</code>. La coquille fournit les
                            valeurs aléatoires de départ.
                        </li>
                        <li>
                            <strong>Vie :</strong> chaque pas augmente <code>age</code>. Le rendu
                            dérive l'opacité, la taille ou la couleur de <code>u</code>.
                        </li>
                        <li>
                            <strong>Mort :</strong> dès que <code>{`age >= lifetime`}</code>, la
                            particule est retirée ou recyclée. On ne stocke pas <code>alpha</code>{' '}
                            dans l'état : c'est une projection.
                        </li>
                    </ul>
                </section>
                <section aria-labelledby="noyau-coquille">
                    <h2 id="noyau-coquille">Noyau pur, coquille impérative</h2>
                    <div className="ref-grid">
                        <div className="ref-card">
                            <h3>
                                Noyau — <code>particle.ts</code>
                            </h3>
                            <ul>
                                <li>
                                    <code>createParticle(...)</code> : fabrique un état initial.
                                </li>
                                <li>
                                    <code>stepParticle(p, dt, forces)</code> : avance l'état d'un
                                    pas, avec <code>DEFAULT_FORCES</code> par défaut.
                                </li>
                                <li>
                                    <code>isDead(p)</code> : teste la fin de vie.
                                </li>
                                <li>
                                    <code>lifeFraction(p)</code> : calcule <code>u</code>.
                                </li>
                                <li>
                                    <code>stepParticles(particles, dt, forces)</code> : avance toute
                                    la population et retire les mortes (voir{' '}
                                    <ClassroomLink to="reference/emitter-and-population">
                                        Émetteur &amp; population
                                    </ClassroomLink>
                                    ).
                                </li>
                            </ul>
                            <p>
                                Déterministe, sans canvas, sans horloge, sans{' '}
                                <code>Math.random</code>. Facile à tester et à porter sur GPU.
                            </p>
                        </div>
                        <div className="ref-card">
                            <h3>
                                Coquille — <code>Scene.tsx</code>
                            </h3>
                            <ul>
                                <li>Possède le canvas, le contexte 2D et le DPR.</li>
                                <li>
                                    Possède <code>requestAnimationFrame</code> et mesure{' '}
                                    <code>dt</code>.
                                </li>
                                <li>
                                    Possède l'accumulateur d'émission et le débit{' '}
                                    <code>EMIT_RATE</code>.
                                </li>
                                <li>Fournit l'aléatoire et les paramètres d'émission.</li>
                                <li>
                                    Nettoie le <code>cancelAnimationFrame</code> et l'observateur.
                                </li>
                            </ul>
                            <p>
                                C'est la partie impérative du projet : voir la{' '}
                                <span>
                                    convention PG_LAB (
                                    <code>docs/conventions/01-principles.md</code>)
                                </span>
                                .
                            </p>
                        </div>
                    </div>
                </section>
                <section aria-labelledby="glossaire">
                    <h2 id="glossaire">Glossaire</h2>
                    <div className="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Français</th>
                                    <th>Anglais</th>
                                    <th>Code</th>
                                    <th>Définition</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td className="term">Système de particules</td>
                                    <td>particle system</td>
                                    <td>—</td>
                                    <td>
                                        Ensemble de particules gouvernées par des règles communes de
                                        naissance, d'évolution et de mort.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Particule</td>
                                    <td>particle</td>
                                    <td>
                                        <code>Particle</code>
                                    </td>
                                    <td>
                                        Entité indépendante décrite par un petit état et mise à jour
                                        à chaque pas.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Émetteur</td>
                                    <td>emitter</td>
                                    <td>—</td>
                                    <td>
                                        Source qui crée les particules et choisit leur état initial.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">État</td>
                                    <td>state</td>
                                    <td>
                                        champs de <code>Particle</code>
                                    </td>
                                    <td>
                                        Valeurs nécessaires à la simulation : position, vitesse,
                                        âge, durée de vie.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Pas de temps</td>
                                    <td>time step / delta time</td>
                                    <td>
                                        <code>dt</code>
                                    </td>
                                    <td>Durée écoulée depuis l'image précédente, en secondes.</td>
                                </tr>
                                <tr>
                                    <td className="term">Intégration</td>
                                    <td>integration</td>
                                    <td>
                                        <code>stepParticle</code>
                                    </td>
                                    <td>
                                        Avancer l'état d'une particule sur une durée <code>dt</code>
                                        .
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Âge</td>
                                    <td>age</td>
                                    <td>
                                        <code>age</code>
                                    </td>
                                    <td>Temps écoulé depuis la naissance, en secondes.</td>
                                </tr>
                                <tr>
                                    <td className="term">Durée de vie</td>
                                    <td>lifetime</td>
                                    <td>
                                        <code>lifetime</code>
                                    </td>
                                    <td>Durée totale de vie avant la mort, en secondes.</td>
                                </tr>
                                <tr>
                                    <td className="term">Fraction de vie</td>
                                    <td>life fraction</td>
                                    <td>
                                        <code>u</code>, <code>lifeFraction</code>
                                    </td>
                                    <td>
                                        Progression normalisée <code>age / lifetime</code> entre 0
                                        et 1.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Naissance</td>
                                    <td>spawn / birth</td>
                                    <td>
                                        <code>createParticle</code>
                                    </td>
                                    <td>Création d'une particule avec un état initial.</td>
                                </tr>
                                <tr>
                                    <td className="term">Mort</td>
                                    <td>death</td>
                                    <td>
                                        <code>isDead</code>
                                    </td>
                                    <td>
                                        Condition <code>{`age >= lifetime`}</code> qui rend la
                                        particule retirable.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Retrait</td>
                                    <td>reaping / removal</td>
                                    <td>
                                        <code>stepParticles</code>
                                    </td>
                                    <td>Suppression ou recyclage des particules mortes.</td>
                                </tr>
                                <tr>
                                    <td className="term">Population</td>
                                    <td>particle population</td>
                                    <td>
                                        <code>particles</code>
                                    </td>
                                    <td>Ensemble des particules vivantes simulées à un instant.</td>
                                </tr>
                                <tr>
                                    <td className="term">Débit d'émission</td>
                                    <td>emission rate</td>
                                    <td>
                                        <code>EMIT_RATE</code>
                                    </td>
                                    <td>Nombre de particules qu'un émetteur crée par seconde.</td>
                                </tr>
                                <tr>
                                    <td className="term">Accumulateur d'émission</td>
                                    <td>emission accumulator</td>
                                    <td>
                                        <code>emitAccumulator</code>
                                    </td>
                                    <td>
                                        Reste de débit conservé d'une image à l'autre ; une
                                        naissance par unité entière.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Traînée</td>
                                    <td>drag</td>
                                    <td>
                                        <code>drag</code>, <code>ParticleForces</code>
                                    </td>
                                    <td>
                                        Force opposée à la vitesse, proportionnelle à sa norme en
                                        régime linéaire ; amortit la vitesse.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Amortissement exponentiel</td>
                                    <td>exponential damping</td>
                                    <td>
                                        <code>Math.exp(-drag · dt)</code>
                                    </td>
                                    <td>
                                        Facteur multiplicatif positif appliqué à la vitesse à chaque
                                        pas ; stable quel que soit <code>drag · dt</code>.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Vitesse limite</td>
                                    <td>terminal velocity</td>
                                    <td>
                                        <code>gravity / drag</code>
                                    </td>
                                    <td>
                                        Vitesse où gravité et traînée s'équilibrent ; l'accélération
                                        nette s'annule.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Poussée</td>
                                    <td>buoyancy</td>
                                    <td>gravité négative</td>
                                    <td>
                                        Gravité négative utilisée pour faire monter flammes, braises
                                        et fumée.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Champ de forces</td>
                                    <td>force field / forces config</td>
                                    <td>
                                        <code>ParticleForces</code>
                                    </td>
                                    <td>
                                        Ensemble explicite des accélérations et amortissements
                                        passés au noyau à chaque pas.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Noyau pur</td>
                                    <td>functional core / pure core</td>
                                    <td>
                                        <code>particle.ts</code>
                                    </td>
                                    <td>
                                        Logique de simulation sans effet de bord ni dépendance au
                                        navigateur.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Coquille impérative</td>
                                    <td>imperative shell</td>
                                    <td>
                                        <code>Scene.tsx</code>
                                    </td>
                                    <td>
                                        Partie qui possède le canvas, l'horloge, le DOM, l'aléatoire
                                        et le cycle de vie.
                                    </td>
                                </tr>
                                <tr>
                                    <td className="term">Rapport de pixels</td>
                                    <td>device pixel ratio</td>
                                    <td>
                                        <code>devicePixelRatio</code>
                                    </td>
                                    <td>
                                        Nombre de pixels physiques par pixel CSS ; détermine la
                                        taille du backing store.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
                <section aria-labelledby="pieges">
                    <h2 id="pieges">Pièges fréquents</h2>
                    <ul>
                        <li>
                            Compter en images (« avancer de 2 par frame ») → le mouvement dépend de
                            l'écran.
                        </li>
                        <li>
                            Oublier de borner <code>dt</code> → téléportation au retour d'un onglet
                            inactif.
                        </li>
                        <li>
                            Mettre à jour la position avant la vitesse → incohérent dès qu'une force
                            est ajoutée.
                        </li>
                        <li>
                            Modifier la particule dans la fonction de rendu → la simulation et
                            l'affichage se mélangent.
                        </li>
                        <li>
                            Stocker <code>alpha</code> ou <code>radius</code> alors qu'ils se
                            dérivent de <code>u</code>.
                        </li>
                        <li>
                            Oublier le DPR → canvas net en apparence, mais flou sur écran haute
                            densité.
                        </li>
                        <li>
                            Tirer au sort dans le noyau pur → impossible à tester et à porter sur
                            GPU.
                        </li>
                        <li>
                            Amortir avec <code>1 - drag * dt</code> → la vitesse peut changer de
                            signe ou osciller dès que <code>{`drag * dt > 1`}</code>. Utiliser{' '}
                            <code>Math.exp(-drag · dt)</code>.
                        </li>
                        <li>
                            Oublier de transmettre <code>forces</code> dans{' '}
                            <code>stepParticles</code> → les particules avancent avec les valeurs
                            par défaut.
                        </li>
                        <li>
                            Tester <code>isDead(particle)</code> au lieu de{' '}
                            <code>isDead(next)</code> → la particule vit un pas de trop.
                        </li>
                        <li>
                            Oublier de nettoyer <code>requestAnimationFrame</code> et{' '}
                            <code>ResizeObserver</code> → fuite au démontage.
                        </li>
                    </ul>
                </section>
                <section aria-labelledby="sources">
                    <h2 id="sources">Sources</h2>
                    <ul className="sources">
                        <li>
                            William T. Reeves,{' '}
                            <a
                                href="https://doi.org/10.1145/800059.801167"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                « Particle Systems—A Technique for Modeling a Class of Fuzzy Objects
                                »
                            </a>{' '}
                            (SIGGRAPH 1983). La définition d'origine.
                        </li>
                        <li>
                            Daniel Shiffman,{' '}
                            <a
                                href="https://natureofcode.com/particles/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>The Nature of Code</cite>, chapitre 4 — Particle Systems
                            </a>{' '}
                            . Particule unique, durée de vie, émetteur, forces.
                        </li>
                        <li>
                            MDN,{' '}
                            <a
                                href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_animations"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Canvas API — Basic animations
                            </a>{' '}
                            et{' '}
                            <a
                                href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Optimizing canvas
                            </a>{' '}
                            . Boucle d'animation et dimensionnement.
                        </li>
                        <li>
                            Daniel Shiffman,{' '}
                            <a
                                href="https://natureofcode.com/forces/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>The Nature of Code</cite>, chapitre 2 — Forces
                            </a>{' '}
                            : <code>F = m · a</code>, accumulation des forces, vitesse limite.
                        </li>
                        <li>
                            Glenn Fiedler,{' '}
                            <a
                                href="https://gafferongames.com/post/integration_basics/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>Integration Basics</cite>
                            </a>{' '}
                            et{' '}
                            <a
                                href="https://gafferongames.com/post/fix_your_timestep/"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <cite>Fix Your Timestep!</cite>
                            </a>{' '}
                            : Euler semi-implicite, stabilité et pas de temps.
                        </li>
                        <li>
                            PG_LAB,{' '}
                            <span>
                                Functional core / imperative shell (
                                <code>docs/conventions/01-principles.md</code>)
                            </span>{' '}
                            .
                        </li>
                    </ul>
                </section>
            </main>
            <footer className="lesson-footer">
                <div className="followup">
                    <p>
                        Une formule, un terme ou un piège qui reste flou ? Pose-moi la question : je
                        suis ton professeur, on peut dérouler n'importe quel point ensemble.
                    </p>
                </div>
                <nav aria-label="Navigation de la référence">
                    <ul>
                        <li>
                            <ClassroomLink to="lesson01">
                                ← Leçon 01 : Une particule, trois équations
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson02">
                                Leçon 02 : Une particule devient une foule →
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="lesson03">
                                Leçon 03 : La traînée freine la vitesse
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="reference/forces-and-drag">
                                Forces &amp; traînée
                            </ClassroomLink>
                        </li>
                        <li>
                            <ClassroomLink to="notes/resources">Ressources</ClassroomLink>
                        </li>
                    </ul>
                </nav>
            </footer>
        </>
    );
}
