import { useBallPosition, useBallRadius } from './store';

import styles from './style.module.css';

type BallCSSProperties = React.CSSProperties & {
    '--ball-radius': string;
    '--ball-x': string;
    '--ball-y': string;
};

export function Scene() {
    const ballRadius = useBallRadius();
    const ballPosition = useBallPosition();

    const ballStyle: BallCSSProperties = {
        '--ball-radius': `${ballRadius}%`,
        '--ball-x': `${ballPosition.x - ballRadius}%`,
        '--ball-y': `${ballPosition.y - ballRadius}%`,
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
