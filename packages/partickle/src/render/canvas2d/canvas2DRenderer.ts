import type { Rgb } from '../../core/color';
import { hexToRgb, lerp, paletteIndex, rgbToCss, sampleGradient } from '../../core/color';
import type { ParticleLifecycle } from '../../core/particle';
import { appearanceFraction } from '../../core/particle';
import type { PresetDefinition } from '../../core/preset';
import { resolveLifecycle } from '../../core/preset';
import { trailFade } from '../trailFade';
import type { ParticleRenderer } from '../types';

const SPRITE_SIZE = 64;
const SPRITE_STEPS = 16;

function createRadialSprite(color: Rgb, size = SPRITE_SIZE): ImageBitmap {
    const offscreen = new OffscreenCanvas(size, size);
    const ctx = offscreen.getContext('2d');

    if (ctx === null) {
        throw new Error("Can't load offscreen 2d context");
    }

    const half = size * 0.5;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

    gradient.addColorStop(0, rgbToCss(color, 1));
    gradient.addColorStop(0.35, rgbToCss(color, 0.55));
    gradient.addColorStop(0.75, rgbToCss(color, 0.12));
    gradient.addColorStop(1, rgbToCss(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    return offscreen.transferToImageBitmap();
}

function createSpritePalette(stops: readonly Rgb[], steps = SPRITE_STEPS): ImageBitmap[] {
    return Array.from({ length: steps }, (_, i) => {
        const t = steps <= 1 ? 0 : i / (steps - 1);

        return createRadialSprite(sampleGradient(stops, t));
    });
}

export function createCanvas2DRenderer(canvas: HTMLCanvasElement): ParticleRenderer {
    const context = canvas.getContext('2d');

    if (context === null) {
        throw new Error("Can't load 2d canvas context");
    }

    let width = 0;
    let height = 0;
    let palette: ImageBitmap[] = [];
    let preset: PresetDefinition | null = null;
    let lifecycle: ParticleLifecycle = 'timed';
    let firstFrame = true;

    const clearPalette = () => {
        for (const sprite of palette) {
            sprite.close();
        }

        palette = [];
    };

    return {
        resize(cssWidth, cssHeight, dpr) {
            width = cssWidth;
            height = cssHeight;
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            firstFrame = true;
        },
        setPreset(nextPreset) {
            clearPalette();
            preset = nextPreset;
            lifecycle = resolveLifecycle(nextPreset);
            palette = createSpritePalette(nextPreset.stops);
        },
        draw(particles, dt, trail) {
            if (preset === null) {
                return;
            }

            const fade = trailFade(dt, trail);
            const background = hexToRgb(preset.background);

            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = 1;
            context.fillStyle = rgbToCss(background, firstFrame ? 1 : 1 - fade);
            context.fillRect(0, 0, width, height);
            firstFrame = false;
            context.globalCompositeOperation = preset.blendMode;

            for (const particle of particles) {
                const t = appearanceFraction(particle, lifecycle);
                const alpha = Math.sin(t * Math.PI) * preset.peakAlpha;
                const radius = lerp(preset.startRadius, preset.endRadius, t);
                const sprite = palette[paletteIndex(t, palette.length)];

                if (sprite === undefined) {
                    continue;
                }

                context.globalAlpha = alpha;
                context.drawImage(
                    sprite,
                    particle.x - radius,
                    particle.y - radius,
                    radius * 2,
                    radius * 2,
                );
            }

            context.globalAlpha = 1;
            context.globalCompositeOperation = 'source-over';
        },
        dispose() {
            clearPalette();
            preset = null;
        },
    };
}
