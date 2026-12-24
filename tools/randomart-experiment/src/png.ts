import { deflateSync } from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);

    for (let n = 0; n < 256; n++) {
        let c = n;

        for (let k = 0; k < 8; k++) {
            c = (c & 1) === 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }

        table[n] = c >>> 0;
    }

    return table;
})();

function crc32(buf: Uint8Array): number {
    let c = 0xffffffff;

    for (const byte of buf) {
        const tableEntry = CRC_TABLE[(c ^ byte) & 0xff];

        if (tableEntry === undefined) {
            throw new Error('CRC table index out of range');
        }

        c = tableEntry ^ (c >>> 8);
    }

    return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Buffer {
    const length = Buffer.alloc(4);

    length.writeUInt32BE(data.length, 0);

    const typeBuf = Buffer.from(type, 'ascii');
    const body = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.alloc(4);

    crcBuf.writeUInt32BE(crc32(body), 0);

    return Buffer.concat([length, body, crcBuf]);
}

/** Encode a tightly packed RGBA buffer (4 bytes per pixel) as a PNG buffer. */
export function encodePngRgba(width: number, height: number, rgba: Uint8Array): Buffer {
    const ihdr = Buffer.alloc(13);

    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // color type: RGBA
    ihdr[10] = 0; // compression
    ihdr[11] = 0; // filter
    ihdr[12] = 0; // interlace

    const stride = width * 4;
    const raw = Buffer.alloc(height * (1 + stride));

    for (let y = 0; y < height; y++) {
        const rowStart = y * (1 + stride);

        raw[rowStart] = 0; // filter type: None
        raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
    }

    const compressed = deflateSync(raw);

    return Buffer.concat([
        PNG_SIGNATURE,
        makeChunk('IHDR', ihdr),
        makeChunk('IDAT', compressed),
        makeChunk('IEND', Buffer.alloc(0)),
    ]);
}

function readTileChannel(tile: Uint8Array, offset: number): number {
    const value = tile[offset];

    if (value === undefined) {
        throw new Error(`RGB tile is missing channel at offset ${offset}`);
    }

    return value;
}

/** Encode a tightly packed RGB buffer (3 bytes per pixel) as an opaque PNG buffer. */
export function encodePngRgb(width: number, height: number, rgb: Uint8Array): Buffer {
    const pixelCount = width * height;
    const rgba = new Uint8Array(pixelCount * 4);

    for (let i = 0; i < pixelCount; i++) {
        const src = i * 3;
        const dst = i * 4;

        rgba[dst] = readTileChannel(rgb, src);
        rgba[dst + 1] = readTileChannel(rgb, src + 1);
        rgba[dst + 2] = readTileChannel(rgb, src + 2);
        rgba[dst + 3] = 255;
    }

    return encodePngRgba(width, height, rgba);
}

/** Compose a grid of RGB tiles (rows = grammars, cols = seeds) into a PNG contact sheet. */
export function buildContactSheet(
    rows: readonly (readonly Uint8Array[])[],
    tileSize: number,
    colGap = 2,
    rowGap = 6,
): Buffer {
    if (rows.length === 0) {
        return encodePngRgba(1, 1, new Uint8Array([16, 16, 20, 255]));
    }

    let maxCols = 0;

    for (const row of rows) {
        maxCols = Math.max(maxCols, row.length);
    }

    if (maxCols === 0) {
        return encodePngRgba(1, 1, new Uint8Array([16, 16, 20, 255]));
    }

    const width = maxCols * tileSize + (maxCols - 1) * colGap;
    const height = rows.length * tileSize + (rows.length - 1) * rowGap;
    const rgba = new Uint8Array(width * height * 4);

    // Dark neutral background (#121216)
    for (let i = 0; i < width * height; i++) {
        const offset = i * 4;

        rgba[offset] = 18;
        rgba[offset + 1] = 18;
        rgba[offset + 2] = 22;
        rgba[offset + 3] = 255;
    }

    for (const [rowIdx, row] of rows.entries()) {
        const destY0 = rowIdx * (tileSize + rowGap);

        for (const [colIdx, tileRgb] of row.entries()) {
            const destX0 = colIdx * (tileSize + colGap);

            for (let ty = 0; ty < tileSize; ty++) {
                for (let tx = 0; tx < tileSize; tx++) {
                    const srcOffset = (ty * tileSize + tx) * 3;
                    const destOffset = ((destY0 + ty) * width + (destX0 + tx)) * 4;

                    rgba[destOffset] = readTileChannel(tileRgb, srcOffset);
                    rgba[destOffset + 1] = readTileChannel(tileRgb, srcOffset + 1);
                    rgba[destOffset + 2] = readTileChannel(tileRgb, srcOffset + 2);
                    rgba[destOffset + 3] = 255;
                }
            }
        }
    }

    return encodePngRgba(width, height, rgba);
}
