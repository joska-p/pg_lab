export interface Point {
    readonly x: number;
    readonly y: number;
}

export interface ForceField {
    readonly vortex: number;
    readonly flow: number;
    readonly pointer: number;
    readonly radius: number;
    readonly scale: number;
    readonly speed: number;
}

export const NO_FORCE_FIELD: ForceField = {
    vortex: 0,
    flow: 0,
    pointer: 0,
    radius: 220,
    scale: 0.008,
    speed: 1.4,
};

export interface ForceFieldContext {
    readonly time: number;
    readonly pointer: Point | null;
    readonly center: Point;
}

export function sampleForceField(
    field: ForceField,
    x: number,
    y: number,
    context: ForceFieldContext,
): Point {
    let fx = 0;
    let fy = 0;

    if (field.vortex !== 0) {
        const dx = x - context.center.x;
        const dy = y - context.center.y;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / Math.max(field.radius, 1));
        const factor = (field.vortex * falloff * falloff) / Math.max(distance, 1);

        fx += -dy * factor;
        fy += dx * factor;
    }

    if (field.flow !== 0) {
        const a = x * field.scale + context.time * field.speed;
        const b = y * field.scale + context.time * field.speed * 0.7;

        fx += -field.flow * Math.sin(a) * Math.sin(b);
        fy += -field.flow * Math.cos(a) * Math.cos(b);
    }

    if (field.pointer !== 0 && context.pointer !== null) {
        const dx = context.pointer.x - x;
        const dy = context.pointer.y - y;
        const distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / Math.max(field.radius, 1));
        const factor = (field.pointer * falloff * falloff) / Math.max(distance, 1);

        fx += dx * factor;
        fy += dy * factor;
    }

    return { x: fx, y: fy };
}
