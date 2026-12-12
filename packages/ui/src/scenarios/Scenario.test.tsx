// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { ErrorAnnouncerProvider } from '../components/ErrorAnnouncerProvider';
import { Experiment, Scenario } from './Scenario';

function renderScenario() {
    return render(
        <ErrorAnnouncerProvider>
            <Scenario />
        </ErrorAnnouncerProvider>,
    );
}

beforeEach(() => {
    window.history.replaceState(null, '', '/');
});

afterEach(() => {
    cleanup();
    window.history.replaceState(null, '', '/');
});

describe('Scenario', () => {
    it('defaults to tokens when no scenario query param is set', async () => {
        renderScenario();

        expect(await screen.findByRole('heading', { name: /gruvbox palette/i })).toBeDefined();
        const select = screen.getByRole<HTMLSelectElement>('combobox', { name: /scenario/i });
        expect(select.value).toBe('tokens');
    });

    it('falls back to tokens when the scenario query param is unknown', async () => {
        window.history.replaceState(null, '', '/?scenario=nonexistent');
        renderScenario();

        expect(await screen.findByRole('heading', { name: /gruvbox palette/i })).toBeDefined();
        const select = screen.getByRole<HTMLSelectElement>('combobox', { name: /scenario/i });
        expect(select.value).toBe('tokens');
    });

    it('opens the scenario requested in the URL query param', async () => {
        window.history.replaceState(null, '', '/?scenario=surfaces');
        renderScenario();

        expect(await screen.findByRole('heading', { name: /surface studio/i })).toBeDefined();
        const select = screen.getByRole<HTMLSelectElement>('combobox', { name: /scenario/i });
        expect(select.value).toBe('surfaces');
    });

    it('switches scenarios and updates the URL query param', async () => {
        renderScenario();
        const select = await screen.findByRole<HTMLSelectElement>('combobox', {
            name: /scenario/i,
        });

        fireEvent.change(select, { target: { value: 'components' } });
        expect(await screen.findByRole('region', { name: 'Components' })).toBeDefined();
        expect(new URLSearchParams(window.location.search).get('scenario')).toBe('components');

        const nextSelect = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Scenario' });
        fireEvent.change(nextSelect, { target: { value: 'visuals' } });
        expect(await screen.findByRole('region', { name: 'Visuals' })).toBeDefined();
        expect(new URLSearchParams(window.location.search).get('scenario')).toBe('visuals');
    });
});

describe('Experiment', () => {
    it('ignores URL query params and keeps scenario state local', async () => {
        window.history.replaceState(null, '', '/?scenario=surfaces');
        render(
            <ErrorAnnouncerProvider>
                <Experiment />
            </ErrorAnnouncerProvider>,
        );

        expect(await screen.findByRole('heading', { name: /gruvbox palette/i })).toBeDefined();
        const select = screen.getByRole<HTMLSelectElement>('combobox', { name: /scenario/i });
        expect(select.value).toBe('tokens');

        fireEvent.change(select, { target: { value: 'components' } });
        expect(await screen.findByRole('region', { name: 'Components' })).toBeDefined();
        expect(new URLSearchParams(window.location.search).get('scenario')).toBe('surfaces');
    });
});
