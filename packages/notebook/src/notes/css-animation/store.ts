import { create } from 'zustand';

interface BallPosition {
    x: number;
    y: number;
}

const DEFAULT_BALL_RADIUS = 25;
const DEFAULT_BALL_POSITION = { x: 50, y: 50 } satisfies BallPosition;

interface Store {
    ballPosition: BallPosition;
    ballRadius: number;
}

const store = create<Store>(() => ({
    ballPosition: DEFAULT_BALL_POSITION,
    ballRadius: DEFAULT_BALL_RADIUS,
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
