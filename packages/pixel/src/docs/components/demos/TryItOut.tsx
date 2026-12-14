import { Slider } from '@repo/ui/components/Slider';
import { surfaceStyle } from '@repo/ui/recipes/surface';
import { space, typography } from '@repo/ui/tokens/const.stylex';
import { colors } from '@repo/ui/tokens/tint.stylex';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useState } from 'react';

import { processImageInWorker } from '../../../worker/process-image-in-worker';
import type { ManipInfo } from '../../data/pipeline-docs-data';
import { imageDataToUrl } from '../../imageLoader';

const styles = stylex.create({
    root: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['4'],
    },
    sliderBlock: {
        display: 'flex',
        flexDirection: 'column',
        gap: space['3'],
    },
    errorBox: {
        borderRadius: '0.375rem',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: `color-mix(in oklab, ${colors.error} 30%, transparent)`,
        backgroundColor: `color-mix(in oklab, ${colors.error} 10%, transparent)`,
        padding: '0.75rem',
        fontSize: typography.fontSizeXs,
        color: colors.error,
    },
    resultRow: {
        display: 'flex',
        alignItems: 'center',
        gap: space['4'],
    },
    imageWrapper: {
        width: '5rem',
        flexShrink: 0,
    },
    image: {
        width: '100%',
        borderRadius: '0.25rem',
        borderWidth: '1px',
        borderStyle: 'solid' as const,
        borderColor: `color-mix(in oklab, ${colors.neutral} 25%, transparent)`,
    },
    dimensions: {
        opacity: 0.6,
        fontSize: typography.fontSizeXs,
    },
});

interface TryItOutProps {
    sourceData: ImageData | null;
    manip: ManipInfo;
    paramValues: Record<string, number>;
    onParamChange: (id: string, key: string, value: number) => void;
}

function TryItOut({ sourceData, manip, paramValues, onParamChange }: TryItOutProps) {
    const [result, setResult] = useState<ImageData | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        if (!sourceData) {
            return;
        }

        let cancelled = false;

        const options: Record<string, number> = {};

        if (manip.params) {
            for (const p of manip.params) {
                options[p.key] = paramValues[`${manip.id}:${p.key}`] ?? p.default;
            }
        }

        async function run(data: ImageData) {
            try {
                const snapshots = await processImageInWorker({
                    sourceImageData: data,
                    steps: [{ id: manip.id, options }],
                });

                if (!cancelled && snapshots[0]) {
                    setResult(snapshots[0]);
                }
            } catch (error) {
                if (!cancelled) {
                    setErrorMessage(String(error));
                }
            }
        }

        void run(sourceData);

        return () => {
            cancelled = true;
        };
    }, [sourceData, manip.id, manip.params, paramValues, manip]);

    return (
        <div {...stylex.props(styles.root)}>
            {manip.params && manip.params.length > 0 && (
                <div {...stylex.props(styles.sliderBlock)}>
                    {manip.params.map((param) => {
                        const value: number =
                            paramValues[`${manip.id}:${param.key}`] ?? param.default;

                        return (
                            <Slider
                                key={param.key}
                                label={`${manip.id}-${param.key}`}
                                min={param.min}
                                max={param.max}
                                step={param.step}
                                value={value}
                                onValueChange={(v) => {
                                    onParamChange(manip.id, param.key, v);
                                }}
                            />
                        );
                    })}
                </div>
            )}

            {errorMessage && <div {...stylex.props(styles.errorBox)}>{errorMessage}</div>}

            {result && (
                <div {...stylex.props(styles.resultRow)}>
                    <div {...stylex.props(styles.imageWrapper)}>
                        <img
                            src={imageDataToUrl(result) ?? ''}
                            alt={`${manip.label} result`}
                            style={{ imageRendering: 'pixelated' }}
                            {...stylex.props(
                                styles.image,
                                surfaceStyle({
                                    background: 'none',
                                    border: 'subtle',
                                }),
                            )}
                        />
                    </div>
                    <div {...stylex.props(styles.dimensions)}>
                        {result.width}×{result.height}
                    </div>
                </div>
            )}
        </div>
    );
}

export { TryItOut };
