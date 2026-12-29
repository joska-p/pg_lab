export function trailFade(dt: number, persistence: number): number {
    return persistence > 0 ? Math.exp(-dt / persistence) : 0;
}
