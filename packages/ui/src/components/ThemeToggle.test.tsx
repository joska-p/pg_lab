// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { ThemeToggle } from './ThemeToggle';

afterEach(() => {
    cleanup();
    localStorage.clear();
});

describe('ThemeToggle', () => {
    it('toggles between dark and light, defaulting to system', () => {
        render(<ThemeToggle />);

        // No stored theme → system default. Offers to switch to dark.
        expect(localStorage.getItem('theme')).toBeNull();
        const button = screen.getByRole('button', { name: 'Switch to dark theme' });

        fireEvent.click(button);
        expect(localStorage.getItem('theme')).toBe('light');
        expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBe(button);

        fireEvent.click(button);
        expect(localStorage.getItem('theme')).toBe('dark');
        expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeDefined();

        fireEvent.click(button);
        expect(localStorage.getItem('theme')).toBe('light');
        expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeDefined();
    });

    it('respects a stored dark theme', () => {
        localStorage.setItem('theme', 'dark');
        render(<ThemeToggle />);

        expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeDefined();
    });

    it('respects a stored light theme', () => {
        localStorage.setItem('theme', 'light');
        render(<ThemeToggle />);

        expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeDefined();
    });
});
