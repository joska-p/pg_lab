export interface Rgb {
    readonly r: number;
    readonly g: number;
    readonly b: number;
}

export function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

export function lerpRgb(from: Rgb, to: Rgb, t: number): Rgb {
    const k = clamp01(t);

    return {
        r: Math.round(lerp(from.r, to.r, k)),
        g: Math.round(lerp(from.g, to.g, k)),
        b: Math.round(lerp(from.b, to.b, k)),
    };
}

const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export function sampleGradient(stops: readonly Rgb[], t: number): Rgb {
    const first = stops[0];

    if (first === undefined) {
        return WHITE;
    }

    if (stops.length === 1) {
        return first;
    }

    const scaled = clamp01(t) * (stops.length - 1);
    const index = Math.min(Math.floor(scaled), stops.length - 2);
    const from = stops[index] ?? first;
    const to = stops[index + 1] ?? from;

    return lerpRgb(from, to, scaled - index);
}

export function rgbToCss(color: Rgb, alpha = 1): string {
    return `rgba(${color.r}, ${color.g}, ${color.b}, ${clamp01(alpha)})`;
}

export function cssToRgb(css: string): Rgb {
    const match =
        /^\s*rgba?\(\s*(?<r>[\d.]+)\s*,\s*(?<g>[\d.]+)\s*,\s*(?<b>[\d.]+)\s*(?:,\s*[\d.eE+-]+\s*)?\)\s*$/iu.exec(
            css,
        );

    if (!match?.groups) {
        throw new Error(`Couleur CSS invalide : ${css}`);
    }

    const { r, g, b } = match.groups;

    return { r: Number(r), g: Number(g), b: Number(b) };
}

export function hexToRgb(hex: string): Rgb {
    const normalized = hex.trim().replace(/^#/u, '');
    const expanded =
        normalized.length === 3
            ? normalized
                  .split('')
                  .map((char) => char + char)
                  .join('')
            : normalized;

    if (!/^[0-9a-f]{6}$/iu.test(expanded)) {
        throw new Error(`Couleur hex invalide : ${hex}`);
    }

    const value = Number.parseInt(expanded, 16);

    return {
        r: (value >> 16) & 0xff,
        g: (value >> 8) & 0xff,
        b: value & 0xff,
    };
}

export function paletteIndex(t: number, size: number): number {
    if (size <= 1) {
        return 0;
    }

    return Math.min(size - 1, Math.floor(clamp01(t) * size));
}
