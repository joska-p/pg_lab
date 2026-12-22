import { useBallPosition, useBallRadius, useHorizontalSpeed, useRebondSpeed } from './store';

import styles from './style.module.css';

type BallCSSProperties = React.CSSProperties & {
    '--ball-radius': string;
    '--ball-x': string;
    '--ball-y': string;
    '--speed-x': string;
    '--speed-y': string;
};

export function Scene() {
    const ballRadius = useBallRadius();
    const ballPosition = useBallPosition();
    const rebondSpeed = useRebondSpeed();
    const horizontalSpeed = useHorizontalSpeed();

    const ballStyle: BallCSSProperties = {
        '--ball-radius': `${ballRadius}px`,
        '--ball-x': `${ballPosition.x - ballRadius}%`,
        '--ball-y': `${ballPosition.y - ballRadius}%`,
        '--speed-y': `${rebondSpeed}s`,
        '--speed-x': `${horizontalSpeed}s`,
    };

    return (
        <article className={styles['article']}>
            <div className={styles['canvas']} style={ballStyle}>
                <div className={styles['ball']} />
                <div className={styles['shadow']} />
            </div>
        </article>
    );
}
