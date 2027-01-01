import type { NoiseForceConfig } from '../../core/noise';
import { sampleNoiseForce } from '../../core/noise';
import type { Viewport } from '../../core/types';

const GRID_SPACING = 56;

export interface FieldOverlay {
    draw: (
        elapsedSeconds: number,
        viewport: Viewport,
        dpr: number,
        config: NoiseForceConfig,
        visible: boolean,
    ) => void;
}

export function createFieldOverlay(canvas: HTMLCanvasElement): FieldOverlay {
    const context = canvas.getContext('2d');

    if (context === null) {
        throw new Error("Can't load overlay 2d context");
    }

    let wasVisible = false;

    const clear = (viewport: Viewport, dpr: number) => {
        if (!wasVisible) {
            return;
        }

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, viewport.width, viewport.height);
        wasVisible = false;
    };

    const drawField = (
        viewport: Viewport,
        dpr: number,
        elapsedSeconds: number,
        config: NoiseForceConfig,
    ) => {
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, viewport.width, viewport.height);

        if (config.strength === 0) {
            return;
        }

        const maxLength = GRID_SPACING * 0.46;

        context.lineWidth = 1;
        context.lineCap = 'round';

        for (let y = GRID_SPACING * 0.5; y < viewport.height; y += GRID_SPACING) {
            for (let x = GRID_SPACING * 0.5; x < viewport.width; x += GRID_SPACING) {
                const force = sampleNoiseForce(x, y, elapsedSeconds, config);
                const magnitude = Math.hypot(force.x, force.y);
                const normalized = Math.min(1, magnitude / Math.abs(config.strength));
                const angle = Math.atan2(force.y, force.x);
                const length = maxLength * (0.25 + normalized * 0.75);
                const dx = Math.cos(angle) * length;
                const dy = Math.sin(angle) * length;
                const endX = x + dx * 0.5;
                const endY = y + dy * 0.5;
                const headLength = Math.max(3, length * 0.32);
                const alpha = 0.1 + normalized * 0.45;

                context.strokeStyle = `rgba(150, 205, 255, ${alpha.toFixed(3)})`;
                context.beginPath();
                context.moveTo(x - dx * 0.5, y - dy * 0.5);
                context.lineTo(endX, endY);
                context.moveTo(endX, endY);
                context.lineTo(
                    endX - Math.cos(angle - 0.55) * headLength,
                    endY - Math.sin(angle - 0.55) * headLength,
                );
                context.moveTo(endX, endY);
                context.lineTo(
                    endX - Math.cos(angle + 0.55) * headLength,
                    endY - Math.sin(angle + 0.55) * headLength,
                );
                context.stroke();
            }
        }
    };

    return {
        draw(elapsedSeconds, viewport, dpr, config, visible) {
            const pixelWidth = Math.round(viewport.width * dpr);
            const pixelHeight = Math.round(viewport.height * dpr);

            if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
                canvas.width = pixelWidth;
                canvas.height = pixelHeight;
                wasVisible = false;
            }

            if (!visible) {
                clear(viewport, dpr);

                return;
            }

            drawField(viewport, dpr, elapsedSeconds, config);
            wasVisible = true;
        },
    };
}
