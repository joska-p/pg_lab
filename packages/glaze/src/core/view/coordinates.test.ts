import { describe, expect, it } from 'vite-plus/test';

import {
    clientDeltaToSceneDelta,
    clientToCanvasPoint,
    clientToScenePoint,
    screenToScene,
} from './coordinates.ts';

describe('scene coordinates', () => {
    it('normalizes screen positions around the canvas center with an upward y axis', () => {
        const viewport = { width: 400, height: 200 };

        expect(screenToScene({ x: 200, y: 100 }, viewport)).toEqual({ x: 0, y: 0 });
        expect(screenToScene({ x: 300, y: 50 }, viewport)).toEqual({ x: 1, y: 0.5 });
        expect(screenToScene({ x: 0, y: 0 }, viewport)).toEqual({ x: -2, y: 1 });
    });

    it('maps an empty viewport to the scene origin', () => {
        expect(screenToScene({ x: 10, y: 20 }, { width: 0, height: 200 })).toEqual({
            x: 0,
            y: 0,
        });
    });

    it('converts client positions through the canvas rectangle', () => {
        const rect = { left: 10, top: 20, width: 400, height: 200 };

        expect(clientToCanvasPoint(110, 120, rect)).toEqual({ x: 100, y: 100 });
        expect(clientToScenePoint(210, 70, rect)).toEqual({ x: 0, y: 0.5 });
    });

    it('converts client deltas without applying the rectangle offset', () => {
        const rect = { width: 400, height: 200 };

        expect(clientDeltaToSceneDelta(50, -25, rect)).toEqual({ x: 0.5, y: 0.25 });
        expect(clientDeltaToSceneDelta(50, -25, { ...rect, height: 0 })).toBeNull();
    });
});
