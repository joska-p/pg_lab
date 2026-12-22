import { create } from 'zustand';

interface BallPosition {
    x: number;
    y: number;
}

const DEFAULT_BALL_RADIUS = 25;
const DEFAULT_BALL_POSITION = { x: 50, y: 50 } satisfies BallPosition;
const DEFAULT_REBOND_SPEED = 1;
const DEFAULT_HORIZONTAL_SPEED = 9;

interface Store {
    ballPosition: BallPosition;
    ballRadius: number;
    rebondSpeed: number;
    horizontalSpeed: number;
}

const store = create<Store>(() => ({
    ballPosition: DEFAULT_BALL_POSITION,
    ballRadius: DEFAULT_BALL_RADIUS,
    rebondSpeed: DEFAULT_REBOND_SPEED,
    horizontalSpeed: DEFAULT_HORIZONTAL_SPEED,
}));

export function useBallPosition(): BallPosition {
    return store((s) => s.ballPosition);
}

export function setBallPosition(ballPosition: BallPosition) {
    store.setState({ ballPosition });
}

export function useBallRadius(): number {
    return store((s) => s.ballRadius);
}

export function setBallRadius(ballRadius: number) {
    store.setState({ ballRadius });
}

export function useRebondSpeed(): number {
    return store((s) => s.rebondSpeed);
}

export function setRebondSpeed(rebondSpeed: number) {
    store.setState({ rebondSpeed });
}

export function useHorizontalSpeed(): number {
    return store((s) => s.horizontalSpeed);
}

export function setHorizontalSpeed(horizontalSpeed: number) {
    store.setState({ horizontalSpeed });
}
