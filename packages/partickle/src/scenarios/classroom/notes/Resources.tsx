function ExternalLink({ href, children }: { readonly href: string; readonly children: string }) {
    return (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
        </a>
    );
}

export function Resources() {
    return (
        <>
            <header>
                <p className="eyebrow">Carnet de bord · packages/partickle</p>
                <h1>Particle Systems Resources</h1>
                <p className="lede">
                    Sources primaires, communautés et angles morts pour approfondir les systèmes de
                    particules.
                </p>
            </header>

            <main>
                <section aria-labelledby="knowledge">
                    <h2 id="knowledge">Knowledge</h2>
                    <ul className="sources">
                        <li>
                            <ExternalLink href="https://doi.org/10.1145/800059.801167">
                                Paper: "Particle Systems—A Technique for Modeling a Class of Fuzzy
                                Objects" by William T. Reeves (SIGGRAPH 1983)
                            </ExternalLink>
                            . The original paper that coined "particle system" (for Star Trek II).
                            Use for: the canonical definition (particles are born, move/change, and
                            die) and the design vocabulary.
                        </li>
                        <li>
                            <ExternalLink href="https://natureofcode.com/forces/">
                                Book chapter: The Nature of Code — Chapter 2, Forces by Daniel
                                Shiffman
                            </ExternalLink>
                            . Accessible walkthrough of <code>F = m · a</code>, force accumulation,
                            modeling forces and terminal velocity. Use for: forces, drag/buoyancy
                            intuition and why acceleration is the integration input.
                        </li>
                        <li>
                            <ExternalLink href="https://natureofcode.com/particles/">
                                Book chapter: The Nature of Code — Chapter 4, Particle Systems by
                                Daniel Shiffman
                            </ExternalLink>
                            . Accessible walkthrough from one particle to emitter, lifespan and
                            removal, forces, textures and additive blending. Use for: intuition and
                            progression of concepts (examples are p5.js, concepts transfer directly
                            to Canvas 2D).
                        </li>
                        <li>
                            <ExternalLink href="https://gafferongames.com/post/integration_basics/">
                                Article: "Integration Basics" by Glenn Fiedler (Gaffer On Games)
                            </ExternalLink>
                            . Explains Euler, explicit vs semi-implicit integration and stability.
                            Use for: update order, semi-implicit Euler, and why damped systems blow
                            up with a naive integrator.
                        </li>
                        <li>
                            <ExternalLink href="https://gafferongames.com/post/fix_your_timestep/">
                                Article: "Fix Your Timestep!" by Glenn Fiedler (Gaffer On Games)
                            </ExternalLink>
                            . Explains the accumulator pattern that turns continuous elapsed time
                            into whole fixed steps. Use for: the emission accumulator (
                            <code>emitAccumulator</code>) rationale and frame-rate independence.
                        </li>
                        <li>
                            <ExternalLink href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Basic_animations">
                                MDN: Canvas API tutorial — Basic animations
                            </ExternalLink>
                            . Official reference for the clear/draw loop and{' '}
                            <code>requestAnimationFrame</code>. Use for: Canvas 2D animation
                            fundamentals.
                        </li>
                        <li>
                            <ExternalLink href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas">
                                MDN: Optimizing canvas
                            </ExternalLink>
                            . Official performance guidance, including DPR scaling,{' '}
                            <code>clearRect</code> vs <code>fillRect</code>, and avoiding costly
                            operations. Use for: Canvas 2D sizing and performance questions.
                        </li>
                        <li>
                            <ExternalLink href="https://webglfundamentals.org/webgl/lessons/webgl-drawing-without-data.html">
                                WebGL Fundamentals: "Drawing Without Data"
                            </ExternalLink>
                            . Shows points, <code>gl_PointSize</code>, hash-based pseudo-randomness,
                            and the caveats of <code>gl.POINTS</code>. Use for: moving particles to
                            the GPU and vertex-shader-driven effects.
                        </li>
                        <li>
                            <ExternalLink href="https://webgl2fundamentals.org/webgl/lessons/webgl-gpgpu.html">
                                WebGL2 Fundamentals: "GPGPU"
                            </ExternalLink>
                            . Explains ping-pong buffers/textures and transform feedback, with a
                            particle update example. Use for: simulating particles on the GPU in
                            WebGL2 (later phase).
                        </li>
                        <li>
                            <ExternalLink href="https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles">
                                GPU Gems 3, Chapter 23: "High-Speed, Off-Screen Particles"
                            </ExternalLink>
                            . Classic production technique for rendering large particle counts
                            efficiently. Use for: advanced GPU particle rendering architecture
                            (later).
                        </li>
                        <li>
                            <ExternalLink href="https://thebookofshaders.com/">
                                The Book of Shaders by Patricio Gonzalez Vivo &amp; Jen Lowe
                            </ExternalLink>
                            . Gentle step-by-step shader primer. Use for: refreshing GLSL
                            fundamentals before the shader phase.
                        </li>
                        <li>
                            <ExternalLink href="https://learnopengl.com/In-Practice/2D-Game/Particles">
                                LearnOpenGL: Particles
                            </ExternalLink>
                            . Clear explanation of emitters, particle life, respawning from a pool,
                            and additive blending. Use for: the emitter/particle-pool concepts and
                            additive blending (OpenGL examples, concepts transfer to WebGL).
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="wisdom">
                    <h2 id="wisdom">Wisdom (Communities)</h2>
                    <ul className="sources">
                        <li>
                            <ExternalLink href="https://www.reddit.com/r/GraphicsProgramming/">
                                r/GraphicsProgramming
                            </ExternalLink>
                            . Well-moderated subreddit with experienced graphics programmers. Use
                            for: architecture and performance critique, debugging approaches.
                        </li>
                        <li>
                            <ExternalLink href="https://stackoverflow.com/questions/tagged/webgl">
                                Stack Overflow — webgl tag
                            </ExternalLink>
                            . High-signal Q&amp;A for concrete WebGL/GLSL problems. Use for:
                            specific API or shader bugs after reducing them to a minimal example.
                        </li>
                        <li>
                            <ExternalLink href="https://shader.zone/">
                                Shader.zone (The Book of Shaders community)
                            </ExternalLink>
                            . Discord community linked from The Book of Shaders. Use for: shader
                            feedback and creative-coding peers.
                        </li>
                    </ul>
                </section>

                <section aria-labelledby="gaps">
                    <h2 id="gaps">Gaps</h2>
                    <ul>
                        <li>
                            No French-language primary source found yet; lessons are written in
                            French from the English sources above.
                        </li>
                        <li>
                            No dedicated high-trust resource yet on Canvas 2D particle performance
                            at scale (object pools, <code>ImageBitmap</code>, offscreen sprites);
                            MDN Optimizing canvas and WebGL GPGPU cover the later path.
                        </li>
                        <li>No verified local community or meetup recorded yet.</li>
                    </ul>
                </section>
            </main>
        </>
    );
}
