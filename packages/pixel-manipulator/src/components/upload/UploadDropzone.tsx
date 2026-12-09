import { palette, radius, space, typography } from '@repo/ui/tokens/const.stylex';
import * as stylex from '@stylexjs/stylex';

import { UploadIcon } from './UploadIcon';

interface UploadDropzoneProps {
    isDragging: boolean;
    onDragEnter: (e: React.DragEvent) => void;
    onDragLeave: (e: React.DragEvent) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
    inputRef: React.RefObject<HTMLInputElement | null>;
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const border = `light-dark(${palette.light2}, ${palette.dark2})`;
const primary = `light-dark(${palette.brightBlue}, ${palette.fadedBlue})`;

const styles = stylex.create({
    button: {
        display: 'block',
        width: '100%',
        cursor: 'pointer',
        borderRadius: radius.lg,
        border: `2px dashed ${border}`,
        paddingBlock: space['6'],
        paddingInline: space['4'],
        backgroundColor: 'transparent',
        color: 'inherit',
        fontFamily: 'inherit',
        textAlign: 'center',
        transitionProperty: 'border-color, background-color',
        transitionDuration: '200ms',
    },
    buttonDragging: {
        borderColor: primary,
        backgroundColor: `color-mix(in srgb, ${primary} 10%, transparent)`,
    },
    text: {
        display: 'block',
        fontSize: typography.fontSizeSm,
        fontWeight: typography.fontWeightMedium,
    },
    textDragging: {
        color: primary,
    },
    helper: {
        display: 'block',
        marginTop: space['1'],
        fontSize: typography.fontSizeXs,
        opacity: 0.6,
    },
});

function UploadDropzone({
    isDragging,
    onDragEnter,
    onDragLeave,
    onDragOver,
    onDrop,
    inputRef,
    onFileChange,
}: UploadDropzoneProps) {
    return (
        <>
            <input ref={inputRef} type="file" accept="image/*" onChange={onFileChange} hidden />
            <button
                type="button"
                {...stylex.props(styles.button, isDragging ? styles.buttonDragging : null)}
                onClick={() => {
                    inputRef.current?.click();
                }}
                onDragEnter={onDragEnter}
                onDragLeave={onDragLeave}
                onDragOver={onDragOver}
                onDrop={onDrop}
            >
                <UploadIcon />
                <span {...stylex.props(styles.text, isDragging ? styles.textDragging : null)}>
                    {isDragging ? 'Drop to upload' : 'Drop image here or click to browse'}
                </span>
                <span {...stylex.props(styles.helper)}>PNG, JPG, WebP — max 50MB</span>
            </button>
        </>
    );
}

export { UploadDropzone };
