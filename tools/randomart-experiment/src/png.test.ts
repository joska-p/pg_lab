import { inflateSync } from 'node:zlib';

import { describe, expect, it } from 'vite-plus/test';

import { buildContactSheet, encodePngRgba } from './png.ts';

describe('encodePngRgba', () => {
    it('produces a valid PNG with IHDR, IDAT, and IEND chunks that round-trips pixel bytes', () => {
        const width = 2;
        const height = 2;
        const rgba = new Uint8Array([
            255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255,
        ]);
        const png = encodePngRgba(width, height, rgba);

        // PNG signature
        expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

        // IHDR chunk at offset 8
        const ihdrLen = png.readUInt32BE(8);

        expect(ihdrLen).toBe(13);
        expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR');
        expect(png.readUInt32BE(16)).toBe(width);
        expect(png.readUInt32BE(20)).toBe(height);
        expect(png[24]).toBe(8); // bit depth
        expect(png[25]).toBe(6); // RGBA

        // IDAT chunk follows IHDR (8 + 4 + 4 + 13 + 4 = 33)
        const idatLen = png.readUInt32BE(33);

        expect(png.subarray(37, 41).toString('ascii')).toBe('IDAT');

        const compressed = png.subarray(41, 41 + idatLen);
        const rawScanlines = inflateSync(compressed);

        // Each row has 1 filter byte (0) + width * 4 bytes
        expect(rawScanlines).toHaveLength(height * (1 + width * 4));
        expect(rawScanlines[0]).toBe(0);
        expect([...rawScanlines.subarray(1, 9)]).toEqual([...rgba.subarray(0, 8)]);
        expect(rawScanlines[9]).toBe(0);
        expect([...rawScanlines.subarray(10, 18)]).toEqual([...rgba.subarray(8, 16)]);

        // IEND chunk at end
        const iendOffset = 41 + idatLen + 4;

        expect(png.readUInt32BE(iendOffset)).toBe(0);
        expect(png.subarray(iendOffset + 4, iendOffset + 8).toString('ascii')).toBe('IEND');
    });

    it('composes a contact sheet grid with expected dimensions', () => {
        const tile = new Uint8Array(4 * 4 * 3).fill(128);
        const sheet = buildContactSheet(
            [
                [tile, tile],
                [tile, tile],
            ],
            4,
            2,
            4,
        );

        // Width: 2 * 4 + 1 * 2 = 10; Height: 2 * 4 + 1 * 4 = 12
        expect(sheet.readUInt32BE(16)).toBe(10);
        expect(sheet.readUInt32BE(20)).toBe(12);
    });
});
