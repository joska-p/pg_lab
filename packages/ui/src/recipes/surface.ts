import * as stylex from '@stylexjs/stylex';

import { borderWidth, palette, radius as radiusScale } from '../tokens/const.stylex';
import { surface } from '../tokens/surface.stylex';
import { tintVars } from '../tokens/tint.stylex';
import type { ColorNames } from '../tokens/tint.stylex';
import { tint } from './tint';

// Ce que c'est : fond plein / voile / rien. Lit tintVars.color.
// Le texte suit le fond : `onColor` sur fond plein, foreground sinon.
export const backgrounds = stylex.create({
    none: {
        backgroundColor: 'transparent',
        color: surface.foreground,
    },
    solid: {
        backgroundColor: tintVars.color,
        color: tintVars.onColor,
    },
    soft: {
        backgroundColor: `color-mix(in oklab, color-mix(in oklab, ${tintVars.color} 25%, ${surface.background}) 60%, transparent)`,
        color: surface.foreground,
    },
});

export type Background = keyof typeof backgrounds;

// Bordure seule : le rayon est un axe à part (`corners`).
export const borders = stylex.create({
    none: {
        borderWidth: borderWidth.hairline,
        borderStyle: 'solid',
        borderColor: 'transparent',
    },
    subtle: {
        borderWidth: borderWidth.hairline,
        borderStyle: 'solid',
        borderColor: `color-mix(in oklab, ${tintVars.color} 38%, transparent)`,
    },
    strong: {
        borderWidth: borderWidth.hairline,
        borderStyle: 'solid',
        borderColor: `color-mix(in oklab, ${tintVars.color} 72%, transparent)`,
    },
});

export type Borders = keyof typeof borders;

export const corners = stylex.create({
    none: { borderRadius: radiusScale.none },
    sm: { borderRadius: radiusScale.sm },
    md: { borderRadius: radiusScale.md },
    lg: { borderRadius: radiusScale.lg },
    xl: { borderRadius: radiusScale.xl },
    full: { borderRadius: radiusScale.full },
});

export type Radius = keyof typeof corners;

export const elevations = stylex.create({
    flat: {
        boxShadow: 'none',
    },
    // Repos : glow néon très subtil. Hover/press sont boostés par
    // `interactions.glow` (3 temps : rest / hover / active), sans nouvelle prop.
    raised: {
        boxShadow: `
            0 1px 2px color-mix(in oklab, ${palette.dark0Hard} 18%, transparent),
            0 0 12px -2px color-mix(in oklab, ${tintVars.color} 18%, transparent)
        `,
    },
    sunken: {
        boxShadow: `
            inset 0 1px 2px color-mix(in oklab, ${palette.dark0Hard} 26%, transparent),
            inset 0 3px 8px color-mix(in oklab, ${tintVars.color} 20%, color-mix(in oklab, ${palette.dark0Hard} 30%, transparent))
        `,
    },
});

export type Elevation = keyof typeof elevations;

// Les 5 axes d'un style de surface, à étendre dans les props de chaque composant.
export interface SurfaceStyleProps {
    color?: ColorNames;
    background?: Background;
    border?: Borders;
    radius?: Radius;
    elevation?: Elevation;
}

/**
 * Concepts in, style out : écrit la teinte (couleur + texte associé via `tint[color]`), puis le
 * remplissage visuel (backgrounds/borders/corners/elevations lisent ces vars). Ne sait rien du
 * survol ou du disabled — voir interactionStyles() dans interactions.ts.
 */
export function surfaceStyle({
    color = 'neutral',
    background = 'soft',
    border = 'subtle',
    radius = 'md',
    elevation = 'flat',
}: SurfaceStyleProps = {}) {
    return [
        tint[color],
        backgrounds[background],
        borders[border],
        corners[radius],
        elevations[elevation],
    ];
}
