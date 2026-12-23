import { ClassroomLink } from '../components/ClassroomLink';

export function AgentNotes() {
    return (
        <>
            <header>
                <p className="eyebrow">Carnet de bord · packages/partickle</p>
                <h1>Notes de suivi</h1>
                <p className="lede">
                    L'état du parcours, les décisions de mise en place et les points à ne pas perdre
                    de vue entre deux leçons.
                </p>
            </header>

            <main>
                <section aria-labelledby="notes">
                    <h2 id="notes">Notes</h2>
                    <ul>
                        <li>
                            <strong>Language</strong>: discuss and teach in French. Lesson and
                            reference components are written in French; code identifiers and
                            comments stay in English (repo convention).
                        </li>
                        <li>
                            <strong>Starting point</strong>: the user scaffolded{' '}
                            <code>packages/partickle</code> (Vite+ React mini-app with{' '}
                            <code>Experiment</code>, <code>Scene</code>, <code>Controls</code>).
                            They have a little experience with Canvas 2D / animation loops and a
                            little with WebGL / shaders.
                        </li>
                        <li>
                            <strong>Direction</strong>: Canvas 2D first, then shaders for
                            performance. Not WebGPU.
                        </li>
                        <li>
                            <strong>Goals (all four)</strong>: understand fundamentals, end with a
                            reusable library, reproduce a visual effect, progress in graphics/GPU
                            rendering.
                        </li>
                        <li>
                            <strong>Teaching format</strong>: short lessons, visual feedback in the
                            browser, interactive checks with immediate feedback. Avoid adding
                            Playwright/e2e tests.
                        </li>
                        <li>
                            <strong>Mission</strong>: see{' '}
                            <ClassroomLink to="notes/mission">Mission</ClassroomLink> (
                            <code>src/scenarios/classroom/notes/Mission.tsx</code>).
                        </li>
                        <li>
                            <strong>Progress</strong>: Leçon 01 (single particle, <code>dt</code>,
                            pure core/shell) completed. Leçon 02 delivered and completed: emitter
                            rate + <code>emitAccumulator</code>, <code>stepParticles</code>{' '}
                            population/removal, <code>Math.random</code> stays in the shell. Leçon
                            03 delivered: configurable <code>ParticleForces</code> (
                            <code>gravity</code>, <code>drag</code>), exponential damping{' '}
                            <code>Math.exp(-drag * dt)</code>, terminal velocity, rising ember
                            scenario scaffolded (user to implement core + scene).
                        </li>
                        <li>
                            <strong>Setup validated</strong>: one selectable exercise scenario per
                            lesson in <code>src/scenarios/exerciseNN/</code>, shared pure core in{' '}
                            <code>src/core/</code>, teaching pages as React components in{' '}
                            <code>src/scenarios/classroom/</code>. Lessons, references and notes are
                            in-app documents; exercises are selectable scenarios interleaved with
                            them. Completed lesson code stays archived in its exercise folder; new
                            lessons add a scaffold placeholder and the user does the practice in{' '}
                            <code>src/</code>.
                        </li>
                        <li>
                            <strong>Snapshots</strong>: lessons never import <code>src/core</code>.
                            Each lesson's demos read a frozen model snapshot in{' '}
                            <code>src/scenarios/classroom/snapshots/lessonNN.ts</code> that mirrors
                            the core state at the end of that lesson. When the core API evolves,
                            leave old snapshots untouched and add a new snapshot for the next
                            lesson.
                        </li>
                        <li>
                            <strong>Known fix noted</strong>: <code>stepParticles</code> in{' '}
                            <code>src/core/particle.ts</code> checked <code>isDead(particle)</code>{' '}
                            instead of <code>isDead(next)</code> (off-by-one lifetime); flagged in
                            lesson 03 practice.
                        </li>
                        <li>
                            <strong>Classroom access</strong>: the <code>classroom</code> scenario (
                            <code>Cours &amp; notes</code>) is an index of lesson pages (each paired
                            with its exercise), references and notes. Lesson/reference links
                            navigate inside the scenario; exercise links switch to the matching{' '}
                            <code>exerciseNN</code> scenario. Documents are plain TSX components;
                            styles live in the scoped <code>classroom.css</code> file.
                        </li>
                    </ul>
                </section>
            </main>
        </>
    );
}
