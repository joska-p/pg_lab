import { palette, space } from '@repo/ui/tokens/const.stylex';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef } from 'react';

import { Output } from './Output';

const overlayBg = `light-dark(${palette.light0Hard}, ${palette.dark0})`;

const styles = stylex.create({
    dialog: {
        maxWidth: '90vw',
        maxHeight: '90vh',
        padding: 0,
        borderWidth: 0,
        backgroundColor: {
            default: 'transparent',
            '::backdrop': `color-mix(in srgb, ${overlayBg} 80%, transparent)`,
        },
        color: 'inherit',
        overflow: {
            default: 'visible',
            '::backdrop': 'hidden',
        },
        overscrollBehavior: {
            default: 'contain',
            '::backdrop': 'contain',
        },
    },
    content: {
        position: 'relative',
        maxWidth: '90vw',
        maxHeight: '90vh',
    },
    closeButton: {
        position: 'absolute',
        top: '-12px',
        right: '-12px',
        width: space['8'],
        height: space['8'],
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '9999px',
        boxShadow: '0 4px 8px rgba(0, 0, 0, 0.2)',
    },
});

interface ImageLightboxProps {
    imageData: ImageData;
    onClose: () => void;
}

function ImageLightbox({ imageData, onClose }: ImageLightboxProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        dialog.showModal();

        return () => {
            dialog.close();
        };
    }, []);

    const handleClose = () => {
        if (dialogRef.current?.open === false) {
            onClose();
        }
    };

    return (
        <dialog
            ref={dialogRef}
            aria-label="Image preview"
            closedby="any"
            onClose={handleClose}
            {...stylex.props(styles.dialog)}
        >
            <div {...stylex.props(styles.content)}>
                <button
                    type="button"
                    autoFocus
                    {...stylex.props(styles.closeButton)}
                    onClick={() => {
                        dialogRef.current?.close();
                    }}
                    aria-label="Close"
                >
                    ✕
                </button>
                <Output imageData={imageData} />
            </div>
        </dialog>
    );
}

export { ImageLightbox };
