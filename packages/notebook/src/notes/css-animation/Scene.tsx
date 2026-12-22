import { useBallPosition, useBallSize } from './store';

import styles from './style.module.css';

type BallCSSProperties = React.CSSProperties & {
    '--ball-width': string;
    '--ball-height': string;
    '--ball-x': string;
    '--ball-y': string;
};

export function Scene() {
    const ballSize = useBallSize();
    const ballPosition = useBallPosition();

    const ballStyle: BallCSSProperties = {
        '--ball-width': `${ballSize.width}px`,
        '--ball-height': `${ballSize.height}px`,
        '--ball-x': `${ballPosition.x}px`,
        '--ball-y': `${ballPosition.y}px`,
    };

    return (
        <article className={styles['article']}>
            <h2 className={styles['title']}>Css animation</h2>
            <div className={styles['canvas']}>
                <div className={styles['ball']} style={ballStyle} />
            </div>
        </article>
    );
}
