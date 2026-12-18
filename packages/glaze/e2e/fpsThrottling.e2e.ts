import { expect, test } from '@playwright/test';

import { captureScreenshot } from './harness';

function isPositiveFps(text: string): boolean {
    return /^\d+ fps$/u.test(text) && text !== '0 fps';
}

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
    await page.getByRole('button', { name: /Reprendre|Resume/u }).click();

    const readFpsText = () =>
        page.evaluate(() => /- fps|\d+ fps/u.exec(document.body.textContent)?.[0] ?? null);

    const changes: { at: number; text: string }[] = [];
    const deadline = Date.now() + 15_000;
    let lastText: string | null = null;

    while (Date.now() < deadline) {
        const text = await readFpsText();

        if (text !== null && text !== lastText) {
            changes.push({ at: Date.now(), text });
            lastText = text;
        }

        const positive = changes.some((change) => isPositiveFps(change.text));

        if (positive && changes.length >= 2) {
            break;
        }

        await page.waitForTimeout(100);
    }

    expect(changes.length).toBeGreaterThanOrEqual(2);
    expect(changes[0]?.text).toMatch(/^(?<fps>-|\d+) fps$/u);
    expect(changes.some((change) => isPositiveFps(change.text))).toBe(true);

    for (let index = 1; index < changes.length; index += 1) {
        const previous = changes[index - 1];
        const current = changes[index];

        if (previous === undefined || current === undefined) {
            throw new Error('Fps samples changed during assertion.');
        }

        expect(current.at - previous.at).toBeGreaterThanOrEqual(200);
    }

    await captureScreenshot(page, 'fps-throttling.png');
});
