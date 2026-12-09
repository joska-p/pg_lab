import { radius } from '@repo/ui/tokens/const.stylex';
import * as stylex from '@stylexjs/stylex';

import { useCompareSlider } from './useCompareSlider';

interface CompareSliderProps {
    source: ImageData;
    result: ImageData;
}

const styles = stylex.create({
    container: {
        position: 'relative',
        marginInline: 'auto',
        overflow: 'hidden',
        borderRadius: radius.lg,
        userSelect: 'none',
        outline: {
            default: 'none',
            [stylex.when.descendant(':focus-visible')]: '2px solid currentColor',
        },
        outlineOffset: '2px',
    },
    canvas: {
        width: '100%',
        height: '100%',
    },
    input: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        margin: 0,
        opacity: 0,
        cursor: 'ew-resize',
    },
});

function CompareSlider({ source, result }: CompareSliderProps) {
    const { canvasRef, width, height, sliderPos, handleSliderChange } = useCompareSlider({
        source,
        result,
    });

    return (
        <div
            {...stylex.props(styles.container)}
            style={{
                width: '100%',
                maxWidth: width,
                aspectRatio: `${String(width)} / ${String(height)}`,
            }}
        >
            <canvas ref={canvasRef} {...stylex.props(styles.canvas)} />
            <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                aria-label="Image comparison position"
                aria-valuetext={`${String(Math.round(sliderPos))}%`}
                onChange={handleSliderChange}
                {...stylex.props(styles.input, stylex.defaultMarker())}
            />
        </div>
    );
}

export { CompareSlider };
