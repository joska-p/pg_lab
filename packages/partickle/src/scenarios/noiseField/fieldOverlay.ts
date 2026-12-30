import type { NoiseForceConfig } from '../../core/noise';
import { sampleNoiseForce } from '../../core/noise';

const GRID_SPACING = 56;

export function drawFieldOverlay(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    dpr: number,
    time: number,
    config: NoiseForceConfig,
): void {
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

    if (config.strength <= 0) {
        return;
    }

    const maxLength = GRID_SPACING * 0.46;

    context.lineWidth = 1;
    context.lineCap = 'round';

    for (let y = GRID_SPACING * 0.5; y < height; y += GRID_SPACING) {
        for (let x = GRID_SPACING * 0.5; x < width; x += GRID_SPACING) {
            const force = sampleNoiseForce(x, y, time, config);
            const magnitude = Math.hypot(force.x, force.y);
            const normalized = Math.min(1, magnitude / config.strength);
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
}
