import type { HTMLAttributes } from 'react';

import './glyphes.modules.css';

type Props = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & { children: string };

/** Affiche un texte en glyphes ; les lecteurs d'écran lisent le texte d'origine. */
export function GlyphText({ children, className = '', ...rest }: Props) {
    return (
        <span {...rest} className={`glyph-text ${className}`}>
            <span aria-hidden="true">{children}</span>
            <span className="glyph-text__sr">{children}</span>
        </span>
    );
}
