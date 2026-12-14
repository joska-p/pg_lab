import { describe, expect, it } from 'vite-plus/test';

import { COLOR_SPACE_IDS } from './colors';
import type { ColorSpaceId } from './colors';
import { compile } from './emit';
import { generate } from './generate';
import { lower } from './lower';
import { SEEDS, seedOf, SIZE_GRAMMARS } from './testing/fixtures';
import { createNode, usesTime } from './tree';
import type { Expression } from './tree';

interface Sample {
    readonly label: string;
    readonly space: ColorSpaceId;
    readonly expression: Expression;
}

function drawSamples(): readonly Sample[] {
    const samples: Sample[] = [];

    for (const grammar of SIZE_GRAMMARS) {
        for (const space of COLOR_SPACE_IDS) {
            for (const seed of SEEDS) {
                samples.push({
                    label: `${grammar.minDepth}/${grammar.maxDepth}/${grammar.maxNodes}/${space}/seed ${seed}`,
                    space,
                    expression: generate(grammar, seedOf(seed)),
                });
            }
        }
    }

    return samples;
}

function assertCondition(condition: boolean, message: string): void {
    if (!condition) {
        throw new Error(message);
    }
}

describe('compile', () => {
    it('emits a Shadertoy shader for every size, space and seed', () => {
        for (const { label, space, expression } of drawSamples()) {
            const compiled = compile(expression, { space });
            const { source } = compiled;
            const animated = usesTime(expression);

            assertCondition(
                source.includes('void mainImage(out vec4 fragColor, in vec2 fragCoord)'),
                `[${label}] missing mainImage`,
            );
            assertCondition(
                source.includes('vec2 v_p = fragCoord / iResolution.xy * 2.0 - 1.0;'),
                `[${label}] missing v_p`,
            );
            assertCondition(source.includes(`ra_${space}(vec3(`), `[${label}] missing ra_${space}`);
            assertCondition(source.includes('fragColor = vec4('), `[${label}] missing fragColor`);
            assertCondition(!/^#version/mu.test(source), `[${label}] unexpected #version`);
            assertCondition(!/\buniform\s/u.test(source), `[${label}] unexpected uniform`);
            assertCondition(!source.includes('out vec4 o_color'), `[${label}] unexpected o_color`);
            assertCondition(!source.includes('void main()'), `[${label}] unexpected void main()`);
            assertCondition(
                !/undefined|NaN|Infinity/u.test(source),
                `[${label}] invalid numeric/undefined token`,
            );

            expect(compiled.stats.sourceLength).toBe(source.length);
            expect(compiled.stats.vertices).toBeGreaterThan(0);
            expect(compiled.animated).toBe(animated);

            const hasPhaseDef = source.includes('float ra_phase()');
            const hasPhaseInit = source.includes('float u_phase = ra_phase();');
            const hasPhaseCall = source.includes('ra_phase(');
            const hasTime = source.includes('iTime');
            const hasPhaseVar = source.includes('u_phase');

            expect(hasPhaseDef).toBe(animated);
            expect(hasPhaseInit).toBe(animated);
            expect(hasTime).toBe(animated);
            expect(hasPhaseCall).toBe(animated);
            expect(hasPhaseVar).toBe(animated);
        }
    });

    it('omits the time hook for a static expression', () => {
        const constant = createNode('const', [], { value: 0.5 });
        const compiled = compile({ r: constant, g: constant, b: constant }, { space: 'srgb' });

        expect(compiled.animated).toBe(false);
        expect(compiled.source).not.toContain('ra_phase');
        expect(compiled.source).not.toContain('iTime');
    });

    describe('stats coherence', () => {
        it('vertices + contexts equals the lowered DAG step count (features.dagNodes)', () => {
            for (const grammar of SIZE_GRAMMARS) {
                for (const space of COLOR_SPACE_IDS) {
                    for (const seed of SEEDS) {
                        const expression = generate(grammar, seedOf(seed));
                        const compiled = compile(expression, { space });
                        const { steps } = lower(expression);

                        // features.dagNodes (in randomart-taste) counts steps.length = vertices + contexts.
                        expect(
                            compiled.stats.vertices + compiled.stats.contexts,
                            `${grammar.minDepth}/${space}/seed ${seed}`,
                        ).toBe(steps.length);
                    }
                }
            }
        });
    });
});
