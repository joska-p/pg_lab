// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { View } from '../../core/view/View.ts';
import { GlazeProvider } from '../../react/GlazeProvider.tsx';
import { Controls } from './Controls.tsx';

afterEach(cleanup);

describe('Fractal controls', () => {
    it('resets only the provider View', () => {
        const view = new View({ center: { x: -0.5, y: 0 }, zoom: 0.75 });

        view.setCenter(2, 3);
        view.zoomAt(2, { x: 0, y: 0 });
        render(
            <GlazeProvider view={view} pointer={null} clock={null}>
                <Controls />
            </GlazeProvider>,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Reset view' }));

        expect(view.center).toEqual({ x: -0.5, y: 0 });
        expect(view.zoom).toBe(0.75);
    });
});
