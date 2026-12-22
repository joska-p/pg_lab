import { create } from 'zustand';

interface BallSize {
    width: number;
    height: number;
}

interface BallPosition {
    x: number;
    y: number;
}

const DEFAULT_BALL_SIZE = { width: 24, height: 24 } satisfies BallSize;
const DEFAULT_BALL_POSITION = { x: 0, y: 0 } satisfies BallPosition;

interface Store {
    ballPosition: BallPosition;
    ballSize: BallSize;
}

const store = create<Store>(() => ({
    ballPosition: DEFAULT_BALL_POSITION,
    ballSize: DEFAULT_BALL_SIZE,
}));

export function useBallPosition(): BallPosition {
    return store((s) => s.ballPosition);
}

export function setBallPosition(ballPosition: BallPosition) {
    store.setState({ ballPosition });
}

export function useBallSize(): BallSize {
    return store((s) => s.ballSize);
}

export function setBallSize(ballSize: BallSize) {
    store.setState({ ballSize });
}
