import { expect, test } from '@playwright/test';

import { captureScreenshot } from './harness';

/**
 * E4 (#32/W4): real display-throttling timing observed in a real browser. The default scenario
 * starts paused, so resume its clock and sample the rendered `Fps` readout: it must reach a
 * positive windowed rate, and displayed changes must stay throttled (default `updateIntervalMs` is
 * 250 ms; samples are polled every 100 ms, hence the 200 ms tolerance). Hidden-tab RAF throttling
 * itself remains bounded claim 4 in validation.md.
 */
test('real Fps readout reaches a positive rate with throttled display changes', async ({
    page,
}) => {
    await page.goto('/');
    await page.waitForSelector('canvas');
    await page.getByRole('button', { name: /Reprendre|Resume/ }).click();

    const readFpsText = () =>
        page.evaluate(() => document.body.textContent.match(/- fps|\d+ fps/)?.[0] ?? null);

    const changes: { at: number; text: string }[] = [];
    const deadline = Date.now() + 15_000;
    let lastText: string | null = null;
    while (Date.now() < deadline) {
        const text = await readFpsText();
        if (text !== null && text !== lastText) {
            changes.push({ at: Date.now(), text });
            lastText = text;
        }
        const positive = changes.some(
            (change) => /^\d+ fps$/.test(change.text) && change.text !== '0 fps',
        );
        if (positive && changes.length >= 2) {
            break;
        }
        await page.waitForTimeout(100);
    }

    expect(changes.length).toBeGreaterThanOrEqual(2);
    expect(changes[0]?.text).toMatch(/^(-|\d+) fps$/);
    expect(changes.some((change) => /^\d+ fps$/.test(change.text) && change.text !== '0 fps')).toBe(
        true,
    );
    for (let index = 1; index < changes.length; index += 1) {
        const interval = (changes[index]?.at ?? 0) - (changes[index - 1]?.at ?? 0);
        expect(interval).toBeGreaterThanOrEqual(200);
    }

    await captureScreenshot(page, 'fps-throttling.png');
});
