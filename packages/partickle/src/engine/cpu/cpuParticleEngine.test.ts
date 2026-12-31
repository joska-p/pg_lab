import { describe, expect, it } from 'vite-plus/test';

import type { PresetDefinition } from '../../core/preset';
import type { ParticleRenderer } from '../../render/types';
import { createCpuParticleEngine } from './cpuParticleEngine';

const renderer: ParticleRenderer = {
    resize() {},
    setPreset() {},
    draw() {},
    dispose() {},
};

const preset: PresetDefinition = {
    id: 'test',
    label: 'Test',
    emitRate: 10,
    capacity: 3,
    lifecycle: 'persistent',
    forces: { gravity: 0, drag: 0, wind: 0 },
    emitter: {
        angle: 0,
        spread: 0,
        speed: { min: 0, max: 0 },
        lifetime: { min: 1, max: 1 },
        originSpreadX: 0,
    },
    originY: 0.5,
    stops: [{ r: 255, g: 255, b: 255 }],
    startRadius: 4,
    endRadius: 4,
    peakAlpha: 1,
    blendMode: 'source-over',
    background: '#000000',
};

describe('cpu particle engine', () => {
    it('exposes capacity feedback in stats', () => {
        const engine = createCpuParticleEngine(renderer, () => 0.5);

        engine.setPreset(preset);
        engine.advance(1, { width: 200, height: 100 });

        expect(engine.getStats()).toEqual({ particles: 3, capacity: 3 });
    });

    it('emits a burst once the preset is set and leaves continuous emission unchanged', () => {
        const engine = createCpuParticleEngine(renderer, () => 0.5);

        engine.burst({ x: 10, y: 10 }, 2);
        expect(engine.getStats()).toEqual({ particles: 0, capacity: null });

        engine.setPreset({ ...preset, emitRate: 0, capacity: 4 });
        engine.burst({ x: 10, y: 10 }, 2);

        expect(engine.getStats()).toEqual({ particles: 2, capacity: 4 });

        engine.advance(1, { width: 200, height: 100 });

        expect(engine.getStats()).toEqual({ particles: 2, capacity: 4 });
    });
});
