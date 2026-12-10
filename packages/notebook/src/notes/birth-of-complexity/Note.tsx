import { ControlPanel } from '@repo/ui/components/ControlPanel';
import { ErrorBoundary } from '@repo/ui/components/ErrorBoundary';
import { ExperimentLayout } from '@repo/ui/components/ExperimentLayout';

import type { NoteProps } from '../types';
import { Commands } from './commands';

export function Note({ selector }: NoteProps) {
    return (
        <ExperimentLayout
            panel={
                <ErrorBoundary showStack={import.meta.env.DEV}>
                    <ControlPanel>
                        {selector}
                        <Commands />
                    </ControlPanel>
                </ErrorBoundary>
            }
        >
            <ErrorBoundary showStack={import.meta.env.DEV}>
                <article>
                    <h1>The Birth of Complexity</h1>
                    <p>Simple arithmetic rules.</p>

                    <p>This is an invitation to a walk.</p>
                    <p>At every crossroads we will ask a simple question:</p>
                    <blockquote>
                        <p>What if ?</p>
                    </blockquote>
                    <p>
                        It is this question, asked again and again, that builds the whole
                        architecture of numbers.
                    </p>
                    <p>From the ground up, step by step.</p>

                    <h2>
                        Step 01 — The Natural Numbers <span>N</span>
                    </h2>

                    <p>We must begin somewhere.</p>
                    <blockquote>
                        <p>What if something exists ?</p>
                    </blockquote>
                    <p>Call it "1". Then we add a single rule:</p>
                    <pre>
                        <code>If a number exists, its successor also exists.</code>
                    </pre>
                    <blockquote>
                        <p>1 + 1 = something</p>
                    </blockquote>
                    <p>The mechanism is as simple as it is tireless.</p>
                    <p>From one brick and one generative rule, an infinite set unfolds.</p>
                    <p>1 + 2 + 3 + ... infinity = N</p>
                    <p>Then, multiplication is not a new invention.</p>
                    <pre>
                        <code>It is just a compact notation for repeated addition.</code>
                    </pre>
                    <p>1 + 1 = 1 x 2</p>

                    <h2>
                        Step 02 — Zero and the Negatives <span>Z</span>
                    </h2>

                    <blockquote>
                        <p>What if we undo the addition ?</p>
                    </blockquote>
                    <pre>
                        <code>If we can add, we must be able to reverse the operation.</code>
                    </pre>
                    <p>We invent subtraction. And for a while, everything holds.</p>
                    <p>Then someone dares to write:</p>
                    <blockquote>
                        <p>1 - 1 = something</p>
                    </blockquote>
                    <p>Silence.</p>
                    <blockquote>
                        <p>The result should exist.</p>
                    </blockquote>
                    <pre>
                        <code>The answer lives nowhere in our universe.</code>
                    </pre>
                    <p>We have only one option: enlarge it.</p>
                    <p>
                        We invent a new symbol for the void: "0"
                        <br />
                        And a new direction for the negatives: "-1".
                    </p>
                    <p>
                        We give the <strong>negative numbers</strong> somewhere to live. The
                        integers.
                    </p>

                    <h2>
                        Step 03 — The Rational Numbers <span>Q</span>
                    </h2>

                    <blockquote>
                        <p>What if we undo a multiplication ?</p>
                    </blockquote>
                    <p>
                        The same reasoning repeats. If we can multiply, we must be able to invert
                        the operation.
                    </p>
                    <p>
                        We invent division. And once again at the beginning, everything works
                        perfectly.
                    </p>
                    <blockquote>
                        <p>But what if it doesn't divide cleanly ?</p>
                    </blockquote>
                    <blockquote>
                        <p>1 / 2 = something</p>
                    </blockquote>
                    <pre>
                        <code>
                            The space between the integers is empty. There are no positions between
                            one and two.
                        </code>
                    </pre>
                    <p>We invent new symbols to describe the pieces.</p>
                    <p>a/b, where a, b ∈ Z and b ≠ 0.</p>
                    <p>These new numbers need a home.</p>
                    <blockquote>
                        <p>The number line becomes dense in Q.</p>
                    </blockquote>

                    <h2>
                        Step 04 — The Real Numbers <span>R</span>
                    </h2>

                    <p>From multiplication, we derive exponentiation.</p>
                    <p>3 × 3 × 3 = 3³</p>
                    <pre>
                        <code>It is just a fancy notation.</code>
                    </pre>
                    <blockquote>
                        <p>What if we undo the exponentiation ?</p>
                    </blockquote>
                    <p>We build a tool for it: the square root.</p>
                    <p>√a = b means that b² = a</p>
                    <p>For a while it was fine. Then a crack appeared in the geometry.</p>
                    <blockquote>
                        <p>What if we undo the square of 2 ?</p>
                    </blockquote>
                    <blockquote>
                        <p>√2 = something</p>
                    </blockquote>
                    <pre>
                        <code>
                            We checked every fraction. No two integers can be divided to produce
                            this ratio. It cannot be written.
                        </code>
                    </pre>
                    <p>The Real Numbers R are born to fill the infinite gaps.</p>
                    <p>√2, π, e, 3.33333333... are real numbers</p>

                    <h2>
                        Step 05 — The Imaginary Unit <span>i</span>
                    </h2>

                    <p>
                        We have noticed that when you square a real number, the result is always
                        positive. Even if you square a negative number, the result is still
                        positive.
                    </p>
                    <p>It enforces one absolute law of our reality:</p>
                    <p>Every real square is ≥ 0.</p>
                    <blockquote>
                        <p>What if we allow a square to be a negative number ?</p>
                    </blockquote>
                    <pre>
                        <code>The equation x² + 1 = 0 has no real solution.</code>
                    </pre>
                    <p>
                        Mathematicians chose to act rather than retreat. They postulated the
                        existence of a number i such that:
                    </p>
                    <blockquote>
                        <p>i² = −1</p>
                    </blockquote>
                    <p>
                        Not a trick. Not a shorthand for something else. A legitimate new entity
                        born from a necessity.
                    </p>

                    <h2>
                        Step 06 — The Complex Plane <span>C</span>
                    </h2>

                    <blockquote>
                        <p>Where is i ?</p>
                    </blockquote>
                    <p>
                        i is not in the real world. It does not lie anywhere on our line. We need to
                        be creative.
                    </p>
                    <p>We create a new dimension.</p>
                    <pre>
                        <code>We visualize it as an axis perpendicular to the real axis.</code>
                    </pre>
                    <p>
                        And now with those two axes, the real number line extends into a plane. This
                        is where the complex numbers live: C
                    </p>
                    <p>Every complex number takes the form:</p>
                    <blockquote>
                        <p>z = a + ib where a, b ∈ R</p>
                    </blockquote>
                    <p>
                        where "a" is the real part and "b" is the imaginary part. The line has
                        become a plane.
                    </p>

                    <h2>
                        Epilogue — Euler's Formula <span>e^(iπ) = −1</span>
                    </h2>

                    <blockquote>
                        <p>What if we bring them all together ?</p>
                    </blockquote>
                    <p>Five symbols. Five different origins. One equation.</p>
                    <p>
                        They come from different centuries, different problems, and different
                        branches of mathematics.
                    </p>
                    <p>They have no obvious reason to meet.</p>
                    <pre>
                        <code>And yet.</code>
                    </pre>

                    <figure>
                        <p>e^(iπ) + 1 = 0</p>
                        <figcaption>Euler's Identity</figcaption>
                    </figure>

                    <blockquote>
                        <p>The walk has no end.</p>
                    </blockquote>
                </article>
            </ErrorBoundary>
        </ExperimentLayout>
    );
}
