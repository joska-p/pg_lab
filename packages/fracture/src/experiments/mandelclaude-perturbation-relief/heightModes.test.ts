import { describe, expect, it } from 'vite-plus/test';

import { DEFAULT_HEIGHT_MODE_ID, getHeightModeIndex, heightModeOptions } from './heightModes.ts';

describe('height modes', () => {
    it('maps each live mode to a distinct shader branch index', () => {
        expect(heightModeOptions).toEqual([
            { value: 'distance', label: 'Distance au bord' },
            { value: 'iteration', label: 'Itérations lissées' },
        ]);
        expect(getHeightModeIndex('distance')).toBe(0);
        expect(getHeightModeIndex('iteration')).toBe(1);
        expect(getHeightModeIndex(DEFAULT_HEIGHT_MODE_ID)).toBe(0);
    });
});
