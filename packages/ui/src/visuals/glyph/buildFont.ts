/**
 * Génère public/fonts/glyphes.otf à partir de generateGlyph.ts. Lancer : npx tsx
 * scripts/buildFont.ts [graine]
 */
/* oxlint-disable import/default, import/no-named-as-default-member */
import { mkdirSync, writeFileSync } from 'node:fs';

import opentype from 'opentype.js';

import { mulberry32, toSeed } from '../core/rng';
import { buildGlyphPath, buildTwinkleDot } from './generateGlyph';

/* ------------------------------- Réglages ------------------------------- */

const SEED = process.argv[2] ?? '42';
const STROKE = 3.2; // épaisseur du trait, sur un dessin de 48 (l'original : 1.1)
const WITH_DOTS = true; // garder les petits points (fixes dans une police)
const SIDE = 100; // approche de chaque côté, en unités de police
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,;:!?\'"-()&@#+=/';
// Les minuscules et accents réutilisent le glyphe de la majuscule
const ACCENTS: Record<string, string> = {
    A: 'ÀÂÄàâä',
    C: 'Çç',
    E: 'ÉÈÊËéèêë',
    I: 'ÎÏîï',
    O: 'ÔÖôö',
    U: 'ÙÛÜùûü',
    "'": '’',
    '"': '«»“”',
};

const BOX = 48; // taille du glyphe dans generateGlyph.ts
const U = 1000; // taille de ce carré en unités de police
const BASE = 0.84; // la ligne de base : le bas des runes les plus longues
const R = (STROKE / BOX) * U * 0.5;
const ADVANCE = Math.round(0.6 * U + 2 * R + 2 * SIDE);

/* ------------------------------- Géométrie ------------------------------ */

interface Pt {
    x: number;
    y: number;
}

/** Coordonnées du dessin (0..48, y vers le bas) vers la police (y vers le haut). */
const toFont = (x: number, y: number): Pt => ({
    x: (x / BOX - 0.2) * U + R + SIDE,
    y: (BASE - y / BOX) * U + R,
});

/** Lit les commandes M, L, Q, Z des runes et renvoie une liste de segments. */
function segments(d: string): [Pt, Pt][] {
    const out: [Pt, Pt][] = [];
    let start: Pt = { x: 0, y: 0 };
    let cur = start;

    const line = (to: Pt) => {
        out.push([cur, to]);
        cur = to;
    };

    for (const match of d.matchAll(/(?<cmd>[MLQZ])(?<args>[^MLQZ]*)/gu)) {
        const cmd = match.groups?.['cmd'];
        const args = match.groups?.['args'] ?? '';
        const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = (args.match(/-?\d*\.?\d+/gu) ?? []).map(Number);

        if (cmd === 'M') {
            cur = toFont(x1, y1);
            start = cur;
        } else if (cmd === 'L') {
            line(toFont(x1, y1));
        } else if (cmd === 'Z') {
            line(start);
        } else {
            // Courbe de Bézier découpée en 12 petits segments
            const a = cur;
            const c = toFont(x1, y1);
            const b = toFont(x2, y2);

            for (let i = 1; i <= 12; i++) {
                const t = i / 12;
                const m = 1 - t;

                line({
                    x: m * m * a.x + 2 * m * t * c.x + t * t * b.x,
                    y: m * m * a.y + 2 * m * t * c.y + t * t * b.y,
                });
            }
        }
    }

    return out;
}

/**
 * Une police ne connaît que des surfaces pleines : chaque segment devient une "gélule" (trait à
 * bouts ronds). Toutes tournent dans le même sens, donc les chevauchements fusionnent à
 * l'affichage.
 */
function capsule(path: opentype.Path, a: Pt, b: Pt, r: number): void {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const pts: Pt[] = [];

    const cap = (c: Pt, from: number) => {
        for (let i = 0; i <= 8; i++) {
            const t = from + (Math.PI * i) / 8;

            pts.push({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) });
        }
    };

    cap(b, angle - Math.PI / 2);
    cap(a, angle + Math.PI / 2);

    pts.forEach((p, i) => {
        path[i ? 'lineTo' : 'moveTo'](Math.round(p.x), Math.round(p.y));
    });
    path.close();
}

/* -------------------------------- Glyphes ------------------------------- */

const seen = new Set<string>();

/** Un dessin par caractère, avec une combinaison de runes jamais utilisée ailleurs. */
function drawChar(char: string): opentype.Path {
    for (let attempt = 0; attempt < 1000; attempt++) {
        const rand = mulberry32(toSeed(`${SEED}:${char}:${String(attempt)}`));
        const { d } = buildGlyphPath(rand, 0, 0);
        const signature = [...new Set(d.split(/(?=M)/u))].toSorted().join('');

        if (seen.has(signature)) {
            continue;
        }

        seen.add(signature);

        const path = new opentype.Path();

        for (const [a, b] of segments(d)) {
            capsule(path, a, b, R);
        }

        if (WITH_DOTS && rand() > 0.72) {
            const dot = buildTwinkleDot(rand, 0, 0);
            const c = toFont(dot.cx, dot.cy);

            capsule(path, c, c, (dot.r / BOX) * U);
        }

        return path;
    }

    throw new Error(`Pas de glyphe unique pour "${char}"`);
}

const empty = (name: string, unicode?: number) =>
    new opentype.Glyph({ name, unicode, advanceWidth: ADVANCE, path: new opentype.Path() });

const glyphs = [empty('.notdef'), empty('space', 32)];

for (const char of CHARS) {
    const codes = new Set<number>();

    for (const c of `${char}${char.toLowerCase()}${ACCENTS[char] ?? ''}`) {
        codes.add(c.codePointAt(0) ?? 0);
    }

    const [code = 0, ...others] = codes;
    const glyph = new opentype.Glyph({
        name: `uni${code.toString(16).padStart(4, '0')}`,
        unicode: code,
        advanceWidth: ADVANCE,
        path: drawChar(char),
    });

    for (const other of others) {
        glyph.addUnicode(other);
    }

    glyphs.push(glyph);
}

const font = new opentype.Font({
    familyName: 'Glyphes',
    styleName: 'Regular',
    unitsPerEm: 1000,
    ascender: 850,
    descender: -200,
    glyphs,
});

mkdirSync('public/fonts', { recursive: true });
writeFileSync('public/fonts/glyphes.otf', Buffer.from(font.toArrayBuffer()));
console.log(`public/fonts/glyphes.otf : ${String(glyphs.length)} glyphes (graine ${SEED})`);
