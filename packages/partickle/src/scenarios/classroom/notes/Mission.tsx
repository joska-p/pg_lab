export function Mission() {
    return (
        <>
            <header>
                <p className="eyebrow">Carnet de bord · packages/partickle</p>
                <h1>Mission</h1>
                <p className="lede">
                    Build a particle system in <code>packages/partickle</code>: learn the
                    fundamentals, shape the code into a reusable package, reproduce a recognizable
                    visual effect, and grow into GPU-based rendering.
                </p>
            </header>

            <main>
                <section aria-labelledby="why">
                    <h2 id="why">Why</h2>
                    <p>
                        Learn how particle systems work by building one from scratch in the
                        scaffolded <code>partickle</code> experiment: understand the fundamentals,
                        shape the code into a reusable package, reproduce a recognizable visual
                        effect, and grow into GPU-based rendering starting from a Canvas 2D base.
                    </p>
                </section>

                <section aria-labelledby="success">
                    <h2 id="success">Success looks like</h2>
                    <ul>
                        <li>
                            Explain and implement the whole particle pipeline: emission, integration
                            over <code>dt</code>, lifetime, rendering, and removal of dead
                            particles.
                        </li>
                        <li>
                            <code>packages/partickle</code> renders a Canvas 2D particle effect
                            whose parameters are controllable from the ControlPanel.
                        </li>
                        <li>
                            A reusable particle core with a small public API lives in{' '}
                            <code>partickle</code>, tested on its key logic.
                        </li>
                        <li>
                            The same system runs on the GPU with WebGL shaders, handling thousands
                            of particles at 60 fps.
                        </li>
                        <li>
                            At least one recognizable effect (fire, smoke, sparks, …) is reproduced
                            and tunable.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="constraints">
                    <h2 id="constraints">Constraints</h2>
                    <ul>
                        <li>
                            Start with Canvas 2D, then move to WebGL shaders for performance. No
                            WebGPU for now.
                        </li>
                        <li>
                            Build inside the existing <code>partickle</code> mini-app and follow
                            PG_LAB conventions: pure core, imperative shell, no premature
                            abstraction.
                        </li>
                        <li>
                            Short lessons with a visual or interactive feedback loop. The user
                            verifies experiments in the browser; no Playwright/e2e tests.
                        </li>
                        <li>
                            Lessons and explanations are in French; code identifiers and comments
                            stay in English.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="out-of-scope">
                    <h2 id="out-of-scope">Out of scope</h2>
                    <ul>
                        <li>WebGPU compute shaders.</li>
                        <li>Full fluid simulation (Navier–Stokes) for now.</li>
                        <li>
                            Using a 3D engine (Three.js, Babylon) instead of building the system.
                        </li>
                    </ul>
                </section>
            </main>
        </>
    );
}
