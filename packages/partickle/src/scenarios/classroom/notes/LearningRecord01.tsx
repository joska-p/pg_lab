export function LearningRecord01() {
    return (
        <>
            <header>
                <p className="eyebrow">Journal 01 · packages/partickle</p>
                <h1>Point de départ</h1>
                <p className="lede">
                    Le niveau de départ et l'ordre choisi pour aborder le système de particules.
                </p>
            </header>

            <main>
                <section aria-labelledby="record">
                    <h2 id="record">Point de départ : Canvas 2D et WebGL, Canvas 2D d'abord</h2>
                    <p>
                        The user disclosed a little experience with Canvas 2D / animation loops and
                        a little with WebGL shaders. They want to start with Canvas 2D and later
                        move to shaders for performance, aiming at all four goals: fundamentals, a
                        reusable package, a recognizable effect, and GPU progress. Implication: skip
                        "what is a canvas" basics; start with the particle model, <code>dt</code>,
                        and the pure-core/shell split, then move to emitters and pools, and keep the
                        WebGL phase grounded in the same particle state.
                    </p>
                </section>
            </main>
        </>
    );
}
