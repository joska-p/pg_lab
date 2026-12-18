/** Shared assertions for the single `aria-live="polite"` error live region. */

export function liveRegionCount(): number {
    return document.querySelectorAll('[aria-live="polite"].visually-hidden').length;
}

export function liveRegionText(): string {
    const region = document.querySelector<HTMLElement>('[aria-live="polite"].visually-hidden');

    return region?.textContent ?? '';
}
