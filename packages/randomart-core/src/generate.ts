import { RandomArtError } from './errors';
import { createMinimumSizer, vocabulary, weightOf } from './grammar';
import type { Grammar } from './grammar';
import { getOp } from './ops';
import type { OpName } from './ops';
import { createRng } from './rng';
import type { Rng } from './rng';
import type { Seed } from './seed';
import { createExpression, createNode } from './tree';
import type { Expression, Node } from './tree';

/**
 * Bumped whenever a change to generation would make an existing `(grammar, seed)` produce a
 * different expression. Persisted seeds must be replayed with the version they were created with.
 */
export const GENERATOR_VERSION = 3;

const PARAM_DECIMALS = 3;
const PARAM_SCALE = 10 ** PARAM_DECIMALS;

/**
 * Minimum depth at which logic operators (`gt`, `select`) may be chosen. Depth 1 is the channel
 * root, and a logic root forces a binary channel (`gt` only ever returns ±1), which collapses the
 * whole image to a handful of flat colors. Raise this to push logic deeper, or set it to 1 to allow
 * it everywhere.
 */
const LOGIC_MIN_DEPTH = 2;

interface SizedNode {
    readonly node: Node;
    readonly size: number;
}

interface Trunk {
    readonly nodes: readonly [Node, Node, Node];
    readonly size: number;
}

interface GenState {
    readonly grammar: Grammar;
    readonly vocabulary: readonly OpName[];
    readonly rng: Rng;
    readonly minDepth: number;
    readonly maxDepth: number;
    readonly minimumSize: (depth: number) => number;
}

function roundToPrecision(value: number): number {
    const rounded = Math.round(value * PARAM_SCALE) / PARAM_SCALE;

    return rounded === 0 ? 0 : rounded;
}

function clampToRange(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function drawContinuous(rng: Rng, min: number, max: number): number {
    return clampToRange(roundToPrecision(min + rng.next() * (max - min)), min, max);
}

/**
 * Picks a value that sits on the step grid between `min` and `max`. Only whole steps are offered,
 * so a range that is not a whole number of steps never rounds to a partial level.
 *
 * A tiny offset makes sure the last level can still be reached, because floating-point math can
 * make an exact ratio fall just below the next whole number (for example `(0.3 - 0.1) / 0.1` comes
 * out just under 2).
 */
export function drawStepped(rng: Rng, min: number, max: number, step: number): number {
    const levelCount = Math.floor((max - min) / step + 1e-9) + 1;

    if (levelCount <= 1) {
        return min;
    }

    return clampToRange(roundToPrecision(min + rng.int(levelCount) * step), min, max);
}

function drawParams(state: GenState, name: OpName): Record<string, number> {
    const spec = getOp(name).params;
    const params: Record<string, number> = {};

    if (spec === undefined) {
        return params;
    }

    for (const [paramName, range] of Object.entries(spec)) {
        params[paramName] =
            range.step === undefined
                ? drawContinuous(state.rng, range.min, range.max)
                : drawStepped(state.rng, range.min, range.max, range.step);
    }

    return params;
}

function drawOperator(state: GenState, depth: number, budget: number): OpName {
    const candidates: OpName[] = [];

    for (const name of state.vocabulary) {
        const { arity } = getOp(name);

        if (arity === 0) {
            if (depth >= state.minDepth) {
                candidates.push(name);
            }

            continue;
        }

        const needed = 1 + arity * state.minimumSize(depth + 1);

        if (depth < state.maxDepth && needed <= budget) {
            candidates.push(name);
        }
    }

    if (candidates.length === 0) {
        throw new RandomArtError(`No operator available at depth ${depth} within budget ${budget}`);
    }

    // The top of each color channel stays continuous: a `gt` operator at the top only returns 1
    // or -1, which would flatten the whole image to a few flat colors. Above `LOGIC_MIN_DEPTH`
    // logic operators are left out; if none remain, the fallback keeps even small grammars
    // working instead of failing.
    const allowed =
        depth < LOGIC_MIN_DEPTH
            ? candidates.filter((name) => getOp(name).family !== 'logic')
            : candidates;
    const pool = allowed.length > 0 ? allowed : candidates;

    return state.rng.weighted(pool, (name) => weightOf(state.grammar, name));
}

function buildChildren<T extends { readonly size: number }>(
    state: GenState,
    depth: number,
    budget: number,
    arity: number,
    build: (budget: number) => T,
): T[] {
    const minimum = state.minimumSize(depth + 1);
    let remaining = budget - 1 - arity * minimum;
    const children: T[] = [];

    for (let index = 0; index < arity; index++) {
        const share = Math.floor(remaining / Math.max(1, arity - index));
        const child = build(minimum + share);

        children.push(child);
        remaining -= child.size - minimum;
    }

    return children;
}

function generateNode(state: GenState, depth: number, budget: number): SizedNode {
    const name = drawOperator(state, depth, budget);
    const params = drawParams(state, name);
    const { arity } = getOp(name);
    const children =
        arity === 0
            ? []
            : buildChildren(state, depth, budget, arity, (childBudget) =>
                  generateNode(state, depth + 1, childBudget),
              );

    return {
        node: createNode(
            name,
            children.map((child) => child.node),
            params,
        ),
        size: 1 + children.reduce((total, child) => total + child.size, 0),
    };
}

function generateTrunk(state: GenState, depth: number, budget: number): Trunk {
    if (depth > state.grammar.shareDepth) {
        const r = generateNode(state, depth, budget);
        const g = generateNode(state, depth, budget);
        const b = generateNode(state, depth, budget);

        return {
            nodes: [r.node, g.node, b.node],
            size: Math.max(r.size, g.size, b.size),
        };
    }

    const name = drawOperator(state, depth, budget);
    const params = drawParams(state, name);
    const { arity } = getOp(name);
    const children =
        arity === 0
            ? []
            : buildChildren(state, depth, budget, arity, (childBudget) =>
                  generateTrunk(state, depth + 1, childBudget),
              );

    const channel = (index: 0 | 1 | 2): Node =>
        createNode(
            name,
            children.map((child) => child.nodes[index]),
            params,
        );

    return {
        nodes: [channel(0), channel(1), channel(2)],
        size: 1 + children.reduce((total, child) => total + child.size, 0),
    };
}

/**
 * Synthesize one expression from a grammar and a seed. The generator grows a three-channel trunk:
 * down to `shareDepth` the channels pick the same operator, below it they diverge.
 */
export function generate(grammar: Grammar, seed: Seed): Expression {
    const vocab = vocabulary(grammar);
    const state: GenState = {
        grammar,
        vocabulary: vocab,
        rng: createRng(seed),
        minDepth: grammar.minDepth,
        maxDepth: grammar.maxDepth,
        minimumSize: createMinimumSizer(vocab, grammar.minDepth),
    };

    const trunk = generateTrunk(state, 1, grammar.maxNodes);

    return createExpression(trunk.nodes[0], trunk.nodes[1], trunk.nodes[2]);
}
