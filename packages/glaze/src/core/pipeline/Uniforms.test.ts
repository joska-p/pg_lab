import { describe, expect, it, vi } from 'vite-plus/test';

import { Uniforms } from './Uniforms.ts';

describe('Uniforms', () => {
    it('exposes initial values, updates and iteration through its public interface', () => {
        const uniforms = new Uniforms({ uScale: 2, uColor: [1, 0.5, 0.25] });

        expect(uniforms.get('uScale')).toBe(2);
        expect(uniforms.get('uMissing')).toBeUndefined();
        expect([...uniforms.entries()]).toEqual([
            ['uScale', 2],
            ['uColor', [1, 0.5, 0.25]],
        ]);

        uniforms.set('uScale', 3);
        uniforms.set('uOffset', [4, 5]);
        expect(uniforms.get('uScale')).toBe(3);
        expect(uniforms.get('uOffset')).toEqual([4, 5]);
    });

    it('notifies on updates unless explicitly silenced', () => {
        const uniforms = new Uniforms();
        const listener = vi.fn<() => void>();
        const unsubscribe = uniforms.onChange(listener);

        uniforms.set('uTime', 1);
        uniforms.set('uTime', 2, { notify: false });
        expect(listener).toHaveBeenCalledTimes(1);
        expect(uniforms.get('uTime')).toBe(2);

        unsubscribe();
        uniforms.set('uTime', 3);
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
