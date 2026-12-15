// @vitest-environment jsdom

import { ErrorAnnouncerProvider } from '@repo/ui/components/ErrorAnnouncerProvider';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createMockWebGl2, installAnimationFrames, installCanvas } from '../tests/webgl2Mock.ts';
import { Scenario } from './Scenario.tsx';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('scenario root', () => {
    it('shows a localized loading fallback before passing the selector to the scenario', async () => {
        vi.stubGlobal('devicePixelRatio', 1);
        installAnimationFrames();
        installCanvas(createMockWebGl2().gl);

        render(
            <ErrorAnnouncerProvider>
                <Scenario />
            </ErrorAnnouncerProvider>,
        );

        expect(screen.getByText('Loading scenario…')).toBeTruthy();
        await expect(screen.findByText('Choose a scenario')).resolves.toBeTruthy();
    });
});
