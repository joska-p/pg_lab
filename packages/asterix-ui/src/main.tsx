import { Theme, defineTheme } from '@astryxdesign/core/theme';
import { StrictMode } from 'react';

import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { createRoot } from 'react-dom/client';

import { App } from './App.tsx';
import { themes, defaultThemeSlug } from './astryx-themes';

/**
 * Gruvbox theme for PG_LAB — a personal creative coding laboratory. Dark preferred, built on top of
 * the stone theme from the generated module.
 */
const gruvboxTheme = defineTheme({
    name: 'gruvbox',
    extends: themes[defaultThemeSlug],
    tokens: {
        // ── Neutral / background (gruvbox hard → soft ramp) ──────────────
        '--color-background-body': 'light-dark(#fbf1c7, #282828)',
        '--color-background-surface': 'light-dark(#ebdbb2, #32302f)',
        '--color-background-card': 'light-dark(#d5c4a1, #3c3836)',
        '--color-background-popover': 'light-dark(#bdae93, #45403d)',
        '--color-background-muted': 'light-dark(#a8998433, #45403d40)',

        // ── Text ─────────────────────────────────────────────────────────
        '--color-text-primary': 'light-dark(#3c3836, #ebdbb2)',
        '--color-text-secondary': 'light-dark(#7c6f64, #a89984)',
        '--color-text-disabled': 'light-dark(#a89984, #665c54)',
        '--color-text-accent': 'light-dark(#fe8019, #fabd2f)',

        // ── Accent (gruvbox bright orange → yellow) ──────────────────────
        '--color-accent': 'light-dark(#fe8019, #fabd2f)',
        '--color-accent-muted': 'light-dark(#fe801940, #fabd2f40)',
        '--color-on-accent': 'light-dark(#282828, #282828)',

        // ── Icon ─────────────────────────────────────────────────────────
        '--color-icon-accent': 'light-dark(#fe8019, #fabd2f)',
        '--color-icon-primary': 'light-dark(#3c3836, #ebdbb2)',
        '--color-icon-secondary': 'light-dark(#7c6f64, #a89984)',

        // ── Border ───────────────────────────────────────────────────────
        '--color-border': 'light-dark(#a8998433, #45403d)',
        '--color-border-emphasized': 'light-dark(#7c6f64, #bdae93)',

        // ── Shadow / elevation ───────────────────────────────────────────
        '--shadow-low': '0px 1px 1px rgba(60, 56, 54, 0.15), 0px 2px 8px rgba(60, 56, 54, 0.15)',
        '--shadow-med': '0px 1px 2px rgba(60, 56, 54, 0.2), 0px 4px 16px rgba(60, 56, 54, 0.2)',
        '--shadow-high': '0px 2px 4px rgba(60, 56, 54, 0.25), 0px 8px 32px rgba(60, 56, 54, 0.3)',

        // ── Neon active effects (glow on active/selected states) ─────────
        '--shadow-inset-hover': 'inset 0px 0px 0px 2px rgba(250, 189, 47, 0.35)',
        '--shadow-inset-selected': 'inset 0px 0px 0px 2px rgba(254, 128, 25, 0.6)',
    },
});

export function requireRoot(id = 'root'): HTMLElement {
    const element = document.getElementById(id);

    if (!element) {
        throw new Error(`Missing #${id} element`);
    }

    return element;
}

createRoot(requireRoot()).render(
    <StrictMode>
        <Theme theme={gruvboxTheme}>
            <App />
        </Theme>
    </StrictMode>,
);
