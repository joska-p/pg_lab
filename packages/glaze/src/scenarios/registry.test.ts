import { describe, expect, it } from 'vite-plus/test';

import { DEFAULT_SCENARIO_ENTRY, getScenarioEntry, scenarioOptions } from './registry.ts';

describe('scenario registry', () => {
    it('falls back to Conway for an unknown id', () => {
        expect(getScenarioEntry('missing')).toBe(DEFAULT_SCENARIO_ENTRY);
    });

    it('projects every scenario as an option without exposing its component', () => {
        expect(scenarioOptions).toEqual([
            { value: 'conway', label: 'conway' },
            { value: 'fractal', label: 'fractal' },
            { value: 'shadertoy', label: 'shadertoy' },
            { value: 'speedlab', label: 'speed lab' },
            { value: 'post-process', label: 'post process' },
        ]);
    });
});
