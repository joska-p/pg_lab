// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { parseTheme, readStoredTheme, useTheme } from './useTheme';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    document.head.replaceChildren();
});

describe('parseTheme', () => {
    it('accepts the three known themes', () => {
        expect(parseTheme('system')).toBe('system');
        expect(parseTheme('light')).toBe('light');
        expect(parseTheme('dark')).toBe('dark');
    });

    it('rejects unknown, empty and missing values', () => {
        expect(parseTheme(null)).toBe('system');
        expect(parseTheme('')).toBe('system');
        expect(parseTheme('Dark')).toBe('system');
        expect(parseTheme('dark ')).toBe('system');
        expect(parseTheme('sepia')).toBe('system');
    });
});

describe('readStoredTheme', () => {
    it('reads the stored value', () => {
        vi.stubGlobal('localStorage', { getItem: () => 'dark' });

        expect(readStoredTheme()).toBe('dark');
    });

    it('falls back to system when storage access throws (private mode)', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => {
                throw new Error('storage is disabled');
            },
        });

        expect(readStoredTheme()).toBe('system');
    });
});

describe('useTheme', () => {
    beforeEach(() => {
        document.head.innerHTML = '<meta name="color-scheme" content="dark">';
    });

    it('writes the selected theme to the color-scheme meta', () => {
        const { result } = renderHook(() => useTheme());

        act(() => result.current[1]('light'));

        expect(document.querySelector('meta[name="color-scheme"]')).toHaveProperty(
            'content',
            'light',
        );
    });

    it('syncs the theme when another tab updates storage', () => {
        const { result } = renderHook(() => useTheme());

        localStorage.setItem('theme', 'light');

        act(() => {
            window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'light' }));
        });

        expect(result.current[0]).toBe('light');
        expect(document.querySelector('meta[name="color-scheme"]')).toHaveProperty(
            'content',
            'light',
        );
    });

    it('ignores storage events for other keys', () => {
        localStorage.setItem('theme', 'dark');
        const { result } = renderHook(() => useTheme());

        localStorage.setItem('theme', 'light');

        act(() => {
            window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: 'light' }));
        });

        expect(result.current[0]).toBe('dark');
        expect(document.querySelector('meta[name="color-scheme"]')).toHaveProperty(
            'content',
            'dark',
        );
    });
});
