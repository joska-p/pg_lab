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
        expect(listener).toHaveBeenCalledOnce();
        expect(uniforms.get('uTime')).toBe(2);

        unsubscribe();
        uniforms.set('uTime', 3);
        expect(listener).toHaveBeenCalledOnce();
    });
});

describe('Uniforms.set equality (C17)', () => {
    it('skips store and notify for an equal number', () => {
        const uniforms = new Uniforms({ uScale: 2 });
        const listener = vi.fn<() => void>();

        uniforms.onChange(listener);
        uniforms.set('uScale', 2);

        expect(listener).not.toHaveBeenCalled();
        expect(uniforms.get('uScale')).toBe(2);
    });

    it('counts NaN as changed with plain ===', () => {
        const uniforms = new Uniforms();
        const listener = vi.fn<() => void>();

        uniforms.onChange(listener);
        uniforms.set('uNaN', Number.NaN);
        uniforms.set('uNaN', Number.NaN);
        uniforms.set('uTupleNaN', [Number.NaN, 1]);
        uniforms.set('uTupleNaN', [Number.NaN, 1]);

        expect(listener).toHaveBeenCalledTimes(4);
    });

    it('compares tuples element-wise and keeps the old reference when equal', () => {
        const original = [1, 2, 3] as const;
        const equal = [1, 2, 3] as const;
        const uniforms = new Uniforms();
        const listener = vi.fn<() => void>();

        uniforms.set('uColor', original);
        uniforms.onChange(listener);
        uniforms.set('uColor', equal);

        expect(listener).not.toHaveBeenCalled();
        expect(uniforms.get('uColor')).toBe(original);
    });

    it('treats different tuple lengths as changed and stores the new reference', () => {
        const original = [1, 2] as const;
        const longer = [1, 2, 3] as const;
        const uniforms = new Uniforms({ uTuple: original });
        const listener = vi.fn<() => void>();

        uniforms.onChange(listener);
        uniforms.set('uTuple', longer);

        expect(listener).toHaveBeenCalledOnce();
        expect(uniforms.get('uTuple')).toBe(longer);
    });

    it('keeps notify: false on a changed value', () => {
        const uniforms = new Uniforms({ uTime: 1 });
        const listener = vi.fn<() => void>();

        uniforms.onChange(listener);
        uniforms.set('uTime', 2, { notify: false });

        expect(listener).not.toHaveBeenCalled();
        expect(uniforms.get('uTime')).toBe(2);
    });
});

describe('Uniforms listener contract', () => {
    it('runs every listener despite failures and throws AggregateError after the round', () => {
        const uniforms = new Uniforms();
        const calls: string[] = [];

        uniforms.onChange(() => {
            calls.push('a');
            throw new Error('a-boom');
        });
        uniforms.onChange(() => calls.push('b'));
        expect(() => uniforms.set('uX', 1)).toThrow(AggregateError);
        expect(calls).toEqual(['a', 'b']);
        expect(uniforms.get('uX')).toBe(1);
    });
});
