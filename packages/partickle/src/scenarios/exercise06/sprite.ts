import type { Rgb } from '../../core/color';
import { rgbToCss, sampleGradient } from '../../core/color';

export function createRadialSprite(color: Rgb, size = 64): ImageBitmap {
    const offscreen = new OffscreenCanvas(size, size);

    const ctx = offscreen.getContext('2d');

    if (ctx === null) {
        throw new Error("Can't load canvas context");
    }

    const half = size * 0.5;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

    gradient.addColorStop(0, rgbToCss(color, 1));
    gradient.addColorStop(0.35, rgbToCss(color, 0.55));
    gradient.addColorStop(0.75, rgbToCss(color, 0.12));
    gradient.addColorStop(1, rgbToCss(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    const sprite = offscreen.transferToImageBitmap();

    return sprite;
}

export function createSpritePalette(stops: readonly Rgb[], steps = 16): ImageBitmap[] {
    return Array.from({ length: steps }, (_, i) => {
        const t = steps <= 1 ? 0 : i / (steps - 1);

        return createRadialSprite(sampleGradient(stops, t));
    });
}
