import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';

import {
    computeReferenceOrbit,
    createAnchor,
    maxIterationsForZoom,
    offsetAnchor,
} from '../src/experiments/mandelclaude-pertubation/referenceOrbit.ts';
import type { ReferenceOrbit } from '../src/experiments/mandelclaude-pertubation/referenceOrbit.ts';

// Initial view of the mandelclaude-pertubation Experiment (its Experiment.tsx).
const INITIAL_ANCHOR_X = -0.5;
const INITIAL_ANCHOR_Y = 0;
const INITIAL_ZOOM = 0.75;
const MAX_ITERATIONS = maxIterationsForZoom(INITIAL_ZOOM);

// One zoom step (x16), re-anchored near the cardioid boundary so the zoomed
// view keeps both interior and exterior pixels. The Scene re-anchors through
// this same offsetAnchor call when the view center drifts.
const ZOOM_FACTOR = 16;
const ZOOM_ANCHOR_OFFSET_X = -0.245;
const ZOOM_ANCHOR_OFFSET_Y = 0.06;

// Must match BINS in pipeline.ts (the shaders derive the bin count from the
// cdf target resolution, so only the resource width carries the number).
const CDF_BIN_COUNT = 256;

// Must match the visual identity constants in colorize.glsl.
const PALETTE_CYCLES = 3;
const EDGE_WIDTH_PX = 1.5;
const GLOW = 0.6;

// Byte tolerance for the GPU-vs-CPU colorize comparison. The CDF is stored in
// RGBA16F, so the sampled h differs from the CPU double reference by at most
// ~1e-3 (the tolerance measured in statisticsPass.e2e); the palette slope is
// bounded by b * 2pi * CYCLES ~ 9.4, i.e. ~2.4 bytes, plus float32 rounding.
const COLOR_TOLERANCE_BYTES = 4;

// The colorize interior color vec3(0.04, 0.05, 0.08) as bytes.
const INTERIOR_BYTES = [10, 13, 20] as const;

function loadShader(relativePath: string): string {
    return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const MANDELCLAUDE_FRAGMENT = loadShader(
    '../src/experiments/mandelclaude-pertubation/fragment.glsl',
);
const RANGE_FRAGMENT = loadShader('../src/experiments/mandelclaude-pertubation/range.glsl');
const RANGE_RESET_FRAGMENT = loadShader(
    '../src/experiments/mandelclaude-pertubation/rangeReset.glsl',
);
const RANGE_SCATTER_VERTEX = loadShader(
    '../src/experiments/mandelclaude-pertubation/rangeScatter.vert.glsl',
);
const RANGE_SCATTER_FRAGMENT = loadShader(
    '../src/experiments/mandelclaude-pertubation/rangeScatter.frag.glsl',
);
const HISTOGRAM_VERTEX = loadShader(
    '../src/experiments/mandelclaude-pertubation/histogram.vert.glsl',
);
const HISTOGRAM_FRAGMENT = loadShader(
    '../src/experiments/mandelclaude-pertubation/histogram.frag.glsl',
);
const HISTOGRAM_RESET_FRAGMENT = loadShader(
    '../src/experiments/mandelclaude-pertubation/histogramReset.glsl',
);
const CDF_FRAGMENT = loadShader('../src/experiments/mandelclaude-pertubation/cdf.glsl');
const COLORIZE_FRAGMENT = loadShader('../src/experiments/mandelclaude-pertubation/colorize.glsl');

interface OrbitUpload {
    readonly texels: readonly number[];
    readonly width: number;
    readonly height: number;
    readonly length: number;
}

interface ColorizeRenderArgs {
    readonly mandelbrotSource: string;
    readonly rangeSource: string;
    readonly rangeResetSource: string;
    readonly rangeScatterVertexSource: string;
    readonly rangeScatterFragmentSource: string;
    readonly histogramVertexSource: string;
    readonly histogramFragmentSource: string;
    readonly histogramResetSource: string;
    readonly cdfSource: string;
    readonly colorizeSource: string;
    readonly orbit: OrbitUpload;
    readonly fieldWidth: number;
    readonly fieldHeight: number;
    readonly viewZoom: number;
    readonly maxIterations: number;
    /** RGBA32F texels uploaded as the field instead of rendering the fractal. */
    readonly syntheticField: readonly number[] | null;
    readonly binCount: number;
}

interface ColorizeRenderResult {
    /** Raw RGBA32F field readback (the same field the colorize pass sampled). */
    readonly fieldPixels: readonly number[];
    /** Visible canvas readback after the colorize pass, as RGBA8 bytes. */
    readonly colorPixels: readonly number[];
    readonly glError: number;
}

/**
 * Browser-side GL plumbing (E4): renders the production mandelbrot shader into an RGBA32F field (or
 * uploads a synthetic field), runs the production range, histogram, and cdf shaders, then draws the
 * production colorize shader on a visible canvas and reads both the field floats and the final
 * bytes back. The target viewport and uTargetResolution mirror `PipelineRuntime.bindTarget` and
 * `resolutionOfTarget`; the orbit upload mirrors `CompiledDataResource.upload` (RG32F, NEAREST,
 * clamp-to-edge). Self-contained on purpose: Playwright serializes this function into the page.
 * Rendering is software SwiftShader (see playwright.config.ts); in sandboxes where headless
 * Chromium exposes no WebGL2, run headed under Xvfb (`--headed`). The pipeline wiring itself is
 * covered by pipeline.test; this harness proves the final image behind it, and its screenshot is of
 * the production colorize shader rendered here, not of the app canvas.
 */
function renderColorizeInBrowser(args: ColorizeRenderArgs): ColorizeRenderResult {
    const canvas = document.createElement('canvas');

    canvas.id = 'colorize-view';
    canvas.width = args.fieldWidth;
    canvas.height = args.fieldHeight;
    canvas.style.width = '512px';
    canvas.style.imageRendering = 'pixelated';
    document.body.style.margin = '0';
    document.body.append(canvas);
    const context = canvas.getContext('webgl2', { preserveDrawingBuffer: true });

    if (context === null) {
        throw new Error('WebGL2 is unavailable in the browser harness.');
    }

    const gl: WebGL2RenderingContext = context;

    if (gl.getExtension('EXT_color_buffer_float') === null) {
        throw new Error('EXT_color_buffer_float is unavailable; cannot render to float targets.');
    }

    function compileShader(type: number, source: string): WebGLShader {
        const shader = gl.createShader(type);

        if (shader === null) {
            throw new Error('createShader failed.');
        }

        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            const log = gl.getShaderInfoLog(shader);

            gl.deleteShader(shader);
            throw new Error(`Shader compilation failed: ${log}`);
        }

        return shader;
    }

    const vertexSource =
        '#version 300 es\nlayout(location = 0) in vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }';
    const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSource);
    const mandelbrotShader = compileShader(gl.FRAGMENT_SHADER, args.mandelbrotSource);
    const rangeShader = compileShader(gl.FRAGMENT_SHADER, args.rangeSource);
    const rangeResetShader = compileShader(gl.FRAGMENT_SHADER, args.rangeResetSource);
    const rangeScatterVertex = compileShader(gl.VERTEX_SHADER, args.rangeScatterVertexSource);
    const rangeScatterFragment = compileShader(gl.FRAGMENT_SHADER, args.rangeScatterFragmentSource);
    const histogramVertex = compileShader(gl.VERTEX_SHADER, args.histogramVertexSource);
    const histogramFragment = compileShader(gl.FRAGMENT_SHADER, args.histogramFragmentSource);
    const histogramResetShader = compileShader(gl.FRAGMENT_SHADER, args.histogramResetSource);
    const cdfShader = compileShader(gl.FRAGMENT_SHADER, args.cdfSource);
    const colorizeShader = compileShader(gl.FRAGMENT_SHADER, args.colorizeSource);

    function createProgram(
        fragment: WebGLShader,
        vertex: WebGLShader = vertexShader,
    ): WebGLProgram {
        const program = gl.createProgram();

        if (program === null) {
            throw new Error('createProgram failed.');
        }

        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const log = gl.getProgramInfoLog(program);

            throw new Error(`Program linking failed: ${log}`);
        }

        return program;
    }

    const mandelbrotProgram = createProgram(mandelbrotShader);
    const rangeProgram = createProgram(rangeShader);
    const rangeResetProgram = createProgram(rangeResetShader);
    const rangeScatterProgram = createProgram(rangeScatterFragment, rangeScatterVertex);
    const histogramProgram = createProgram(histogramFragment, histogramVertex);
    const histogramResetProgram = createProgram(histogramResetShader);
    const cdfProgram = createProgram(cdfShader);
    const colorizeProgram = createProgram(colorizeShader);

    const vertexArray = gl.createVertexArray();
    const vertexBuffer = gl.createBuffer();

    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    function createFloatTexture(
        internalFormat: number,
        width: number,
        height: number,
        uploadType: number,
        texels: Float32Array | null,
    ): WebGLTexture {
        const texture = gl.createTexture();

        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            internalFormat,
            width,
            height,
            0,
            gl.RGBA,
            uploadType,
            texels,
        );

        return texture;
    }

    function renderToTexture(
        program: WebGLProgram,
        target: WebGLTexture,
        width: number,
        height: number,
        formatName: string,
    ): void {
        const framebuffer = gl.createFramebuffer();

        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);

        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            gl.deleteFramebuffer(framebuffer);
            throw new Error(`${formatName} framebuffer is incomplete.`);
        }

        gl.viewport(0, 0, width, height);
        gl.useProgram(program);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(framebuffer);
    }

    function renderPointsToTexture(
        program: WebGLProgram,
        target: WebGLTexture,
        width: number,
        height: number,
        formatName: string,
        count: number,
    ): void {
        const framebuffer = gl.createFramebuffer();

        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);

        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            gl.deleteFramebuffer(framebuffer);
            throw new Error(`${formatName} framebuffer is incomplete.`);
        }

        gl.viewport(0, 0, width, height);
        gl.useProgram(program);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(framebuffer);
    }

    function readbackField(target: WebGLTexture, width: number, height: number): Float32Array {
        const framebuffer = gl.createFramebuffer();

        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
        const pixels = new Float32Array(width * height * 4);

        gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pixels);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(framebuffer);

        return pixels;
    }

    function setSampler(program: WebGLProgram, name: string, unit: number): void {
        const location = gl.getUniformLocation(program, name);

        if (location !== null) {
            gl.uniform1i(location, unit);
        }
    }

    function setVec2(program: WebGLProgram, name: string, x: number, y: number): void {
        const location = gl.getUniformLocation(program, name);

        if (location !== null) {
            gl.uniform2f(location, x, y);
        }
    }

    function setFloat(program: WebGLProgram, name: string, value: number): void {
        const location = gl.getUniformLocation(program, name);

        if (location !== null) {
            gl.uniform1f(location, value);
        }
    }

    function setInt(program: WebGLProgram, name: string, value: number): void {
        const location = gl.getUniformLocation(program, name);

        if (location !== null) {
            gl.uniform1i(location, value);
        }
    }

    // Field: rendered by the production mandelbrot shader, or uploaded.
    // RG upload for the orbit, matching CompiledDataResource.upload.
    const orbitTexture = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, orbitTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RG32F,
        args.orbit.width,
        args.orbit.height,
        0,
        gl.RG,
        gl.FLOAT,
        new Float32Array(args.orbit.texels),
    );

    const fieldTexture = createFloatTexture(
        gl.RGBA32F,
        args.fieldWidth,
        args.fieldHeight,
        gl.FLOAT,
        args.syntheticField === null ? null : new Float32Array(args.syntheticField),
    );

    if (args.syntheticField === null) {
        gl.useProgram(mandelbrotProgram);
        setSampler(mandelbrotProgram, 'uRefOrbit', 0);
        setVec2(mandelbrotProgram, 'uTargetResolution', args.fieldWidth, args.fieldHeight);
        setVec2(mandelbrotProgram, 'uViewCenter', 0, 0);
        setFloat(mandelbrotProgram, 'uViewZoom', args.viewZoom);
        setInt(mandelbrotProgram, 'uRefLength', args.orbit.length);
        setInt(mandelbrotProgram, 'uMaxIterations', args.maxIterations);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, orbitTexture);
        renderToTexture(
            mandelbrotProgram,
            fieldTexture,
            args.fieldWidth,
            args.fieldHeight,
            'RGBA32F field',
        );
    }

    const fieldPixels = readbackField(fieldTexture, args.fieldWidth, args.fieldHeight);

    // Range: reset [min, -max] to the MIN identity, scatter every field texel,
    // then convert the reduction to the public [min, max] texel.
    const rangeAccumulationTexture = createFloatTexture(gl.RGBA32F, 1, 1, gl.FLOAT, null);
    const rangeTexture = createFloatTexture(gl.RGBA32F, 1, 1, gl.FLOAT, null);

    renderToTexture(rangeResetProgram, rangeAccumulationTexture, 1, 1, 'RGBA32F range reset');

    gl.useProgram(rangeScatterProgram);
    setSampler(rangeScatterProgram, 'uField', 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MIN);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);
    renderPointsToTexture(
        rangeScatterProgram,
        rangeAccumulationTexture,
        1,
        1,
        'RGBA32F range accumulation',
        args.fieldWidth * args.fieldHeight,
    );
    gl.disable(gl.BLEND);

    gl.useProgram(rangeProgram);
    setSampler(rangeProgram, 'uRangeAccumulation', 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rangeAccumulationTexture);
    renderToTexture(rangeProgram, rangeTexture, 1, 1, 'RGBA32F range');

    // Histogram: one additive point per exterior field texel, followed by the
    // production prefix-sum CDF into the RGBA16F resource.
    const histogramTexture = createFloatTexture(gl.RGBA32F, args.binCount, 1, gl.FLOAT, null);

    renderToTexture(
        histogramResetProgram,
        histogramTexture,
        args.binCount,
        1,
        'RGBA32F histogram reset',
    );
    gl.useProgram(histogramProgram);
    setSampler(histogramProgram, 'uField', 0);
    setSampler(histogramProgram, 'uRange', 1);
    setVec2(histogramProgram, 'uTargetResolution', args.binCount, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rangeTexture);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);
    renderPointsToTexture(
        histogramProgram,
        histogramTexture,
        args.binCount,
        1,
        'RGBA32F histogram',
        args.fieldWidth * args.fieldHeight,
    );
    gl.disable(gl.BLEND);

    const cdfTexture = createFloatTexture(gl.RGBA16F, args.binCount, 1, gl.HALF_FLOAT, null);

    gl.useProgram(cdfProgram);
    setSampler(cdfProgram, 'uHistogram', 0);
    setSampler(cdfProgram, 'uRange', 1);
    setVec2(cdfProgram, 'uTargetResolution', args.binCount, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, histogramTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rangeTexture);
    renderToTexture(cdfProgram, cdfTexture, args.binCount, 1, 'RGBA16F cdf');

    // Final image: the production colorize pass on the visible canvas.
    gl.viewport(0, 0, args.fieldWidth, args.fieldHeight);
    gl.useProgram(colorizeProgram);
    setSampler(colorizeProgram, 'uField', 0);
    setSampler(colorizeProgram, 'uRange', 1);
    setSampler(colorizeProgram, 'uCdf', 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rangeTexture);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, cdfTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const colorBytes = new Uint8Array(args.fieldWidth * args.fieldHeight * 4);

    gl.readPixels(0, 0, args.fieldWidth, args.fieldHeight, gl.RGBA, gl.UNSIGNED_BYTE, colorBytes);

    const glError = gl.getError();
    const result: ColorizeRenderResult = {
        fieldPixels: [...fieldPixels],
        colorPixels: [...colorBytes],
        glError,
    };

    gl.deleteTexture(orbitTexture);
    gl.deleteTexture(fieldTexture);
    gl.deleteTexture(rangeAccumulationTexture);
    gl.deleteTexture(rangeTexture);
    gl.deleteTexture(histogramTexture);
    gl.deleteTexture(cdfTexture);
    gl.deleteBuffer(vertexBuffer);
    gl.deleteVertexArray(vertexArray);
    gl.deleteProgram(mandelbrotProgram);
    gl.deleteProgram(rangeProgram);
    gl.deleteProgram(rangeResetProgram);
    gl.deleteProgram(rangeScatterProgram);
    gl.deleteProgram(histogramProgram);
    gl.deleteProgram(histogramResetProgram);
    gl.deleteProgram(cdfProgram);
    gl.deleteProgram(colorizeProgram);
    gl.deleteShader(vertexShader);
    gl.deleteShader(mandelbrotShader);
    gl.deleteShader(rangeShader);
    gl.deleteShader(rangeResetShader);
    gl.deleteShader(rangeScatterVertex);
    gl.deleteShader(rangeScatterFragment);
    gl.deleteShader(histogramVertex);
    gl.deleteShader(histogramFragment);
    gl.deleteShader(histogramResetShader);
    gl.deleteShader(cdfShader);
    gl.deleteShader(colorizeShader);

    return result;
}

/** Node-side entry point: serializes {@linkcode renderColorizeInBrowser} into the page. */
function renderColorize(page: Page, args: ColorizeRenderArgs): Promise<ColorizeRenderResult> {
    return page.evaluate(renderColorizeInBrowser, args);
}

function serializeOrbit(orbit: ReferenceOrbit): OrbitUpload {
    return {
        texels: [...orbit.data],
        width: orbit.width,
        height: orbit.height,
        length: orbit.length,
    };
}

interface CpuStatistics {
    readonly range: readonly [number, number];
    readonly cdf: readonly number[];
    readonly exteriorCount: number;
}

/**
 * Independent CPU reference over every texel of the GPU-readback field, using the same
 * threshold-counting method as statisticsPass.e2e: each CDF bin counts values below its upper
 * threshold, and interior sentinels are excluded from both extrema and normalization.
 */
function computeCpuStatistics(
    fieldPixels: readonly number[],
    width: number,
    height: number,
): CpuStatistics {
    const exteriorCounts: number[] = [];

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        const count = fieldPixels[4 * pixel];

        if (count !== undefined && count >= 0) {
            exteriorCounts.push(count);
        }
    }

    let minCount = Number.POSITIVE_INFINITY;
    let maxCount = Number.NEGATIVE_INFINITY;

    for (const count of exteriorCounts) {
        minCount = Math.min(minCount, count);
        maxCount = Math.max(maxCount, count);
    }

    if (exteriorCounts.length === 0) {
        minCount = 0;
        maxCount = 1;
    }

    const span = maxCount - minCount;
    const cdf: number[] = [];

    for (let bin = 0; bin < CDF_BIN_COUNT; bin += 1) {
        if (
            !(span > 0) ||
            !Number.isFinite(minCount) ||
            !Number.isFinite(maxCount) ||
            exteriorCounts.length === 0
        ) {
            cdf.push(0);
            continue;
        }

        const threshold = minCount + ((bin + 1) / CDF_BIN_COUNT) * span;
        let below = 0;

        for (const count of exteriorCounts) {
            if (count <= threshold) {
                below += 1;
            }
        }

        cdf.push(below / exteriorCounts.length);
    }

    return { range: [minCount, maxCount], cdf, exteriorCount: exteriorCounts.length };
}

/** Independent CPU port of the colorize shader's palette (same 6.28318 literal). */
function palette(t: number): [number, number, number] {
    return [
        0.5 + 0.5 * Math.cos(6.28318 * (t + 0.85)),
        0.45 + 0.45 * Math.cos(6.28318 * (t + 0.1)),
        0.5 + 0.4 * Math.cos(6.28318 * (0.8 * t + 0.25)),
    ];
}

/** Independent CPU port of the colorize shader's CDF sampling, degenerate guard included. */
function cpuCdfAt(s: number, stats: CpuStatistics): number {
    const [mn, mx] = stats.range;
    const span = mx - mn;

    if (!(span > 0) || !Number.isFinite(span)) {
        return 0;
    }

    const at = (index: number): number => {
        if (index < 0) {
            return 0;
        }

        const value = stats.cdf[Math.min(index, CDF_BIN_COUNT - 1)];

        if (value === undefined) {
            throw new Error(`CDF bin ${index} is missing.`);
        }

        return value;
    };

    const u = Math.min(1, Math.max(0, (s - mn) / span));
    const x = u * CDF_BIN_COUNT - 1;
    const i = Math.floor(x);
    const lower = at(i);

    return lower + (at(i + 1) - lower) * (x - i);
}

function toByte(value: number): number {
    return Math.round(255 * Math.min(1, Math.max(0, value)));
}

/** Independent CPU port of the full colorize shader for one field texel. */
function expectedColorizeBytes(
    count: number,
    distPx: number,
    stats: CpuStatistics,
): [number, number, number] {
    if (count < 0) {
        return [INTERIOR_BYTES[0], INTERIOR_BYTES[1], INTERIOR_BYTES[2]];
    }

    const h = cpuCdfAt(count, stats);
    const baseColor = palette(h * PALETTE_CYCLES);
    const glowPalette = palette(h * PALETTE_CYCLES + 0.15);
    const edge = Math.sqrt(Math.min(1, Math.max(0, distPx / EDGE_WIDTH_PX)));
    const glowScale = GLOW * Math.exp(-distPx / 30) * 0.35;

    return [
        toByte(baseColor[0] * edge + glowScale * glowPalette[0]),
        toByte(baseColor[1] * edge + glowScale * glowPalette[1]),
        toByte(baseColor[2] * edge + glowScale * glowPalette[2]),
    ];
}

interface ColorComparison {
    readonly mismatchCount: number;
    readonly maxChannelDiffBytes: number;
}

/** Compares every canvas byte against the independent CPU colorize reference. */
function compareWithCpuReference(
    result: ColorizeRenderResult,
    width: number,
    height: number,
): ColorComparison {
    const stats = computeCpuStatistics(result.fieldPixels, width, height);
    let mismatchCount = 0;
    let maxChannelDiffBytes = 0;

    for (let pixel = 0; pixel < width * height; pixel += 1) {
        const count = result.fieldPixels[4 * pixel];
        const distPx = result.fieldPixels[4 * pixel + 1];

        if (count === undefined || distPx === undefined) {
            throw new Error(`Field texel ${pixel} is missing.`);
        }

        const expected = expectedColorizeBytes(count, distPx, stats);

        for (const [channel, want] of expected.entries()) {
            const actual = result.colorPixels[4 * pixel + channel];

            if (actual === undefined) {
                throw new Error(`Color byte is missing at pixel ${pixel}.`);
            }

            const diffBytes = Math.abs(actual - want);

            maxChannelDiffBytes = Math.max(maxChannelDiffBytes, diffBytes);

            if (diffBytes > COLOR_TOLERANCE_BYTES) {
                mismatchCount += 1;
            }
        }
    }

    return { mismatchCount, maxChannelDiffBytes };
}

/** Reads one RGBA8 pixel, throwing on a truncated readback. */
function rgbaBytesAt(pixels: readonly number[], pixel: number): [number, number, number, number] {
    const r = pixels[4 * pixel];
    const g = pixels[4 * pixel + 1];
    const b = pixels[4 * pixel + 2];
    const a = pixels[4 * pixel + 3];

    if (r === undefined || g === undefined || b === undefined || a === undefined) {
        throw new Error(`Color pixel ${pixel} is incomplete.`);
    }

    return [r, g, b, a];
}

function buildColorizeRenderArgs(overrides: {
    fieldWidth: number;
    fieldHeight: number;
    syntheticField: readonly number[] | null;
    viewZoom?: number;
    maxIterations?: number;
    orbit?: ReferenceOrbit;
}): ColorizeRenderArgs {
    const viewZoom = overrides.viewZoom ?? INITIAL_ZOOM;
    const maxIterations = overrides.maxIterations ?? MAX_ITERATIONS;
    const orbit =
        overrides.orbit ??
        computeReferenceOrbit(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            viewZoom,
            maxIterations,
        );

    return {
        mandelbrotSource: MANDELCLAUDE_FRAGMENT,
        rangeSource: RANGE_FRAGMENT,
        rangeResetSource: RANGE_RESET_FRAGMENT,
        rangeScatterVertexSource: RANGE_SCATTER_VERTEX,
        rangeScatterFragmentSource: RANGE_SCATTER_FRAGMENT,
        histogramVertexSource: HISTOGRAM_VERTEX,
        histogramFragmentSource: HISTOGRAM_FRAGMENT,
        histogramResetSource: HISTOGRAM_RESET_FRAGMENT,
        cdfSource: CDF_FRAGMENT,
        colorizeSource: COLORIZE_FRAGMENT,
        orbit: serializeOrbit(orbit),
        fieldWidth: overrides.fieldWidth,
        fieldHeight: overrides.fieldHeight,
        viewZoom,
        maxIterations,
        syntheticField: overrides.syntheticField,
        binCount: CDF_BIN_COUNT,
    };
}

function buildUniformSyntheticField(count: number, distPx: number): number[] {
    const pixels: number[] = [];

    for (let pixel = 0; pixel < 64 * 64; pixel += 1) {
        pixels.push(count, distPx, 0, 1);
    }

    return pixels;
}

/** Shared real-fractal assertions: CPU reference match, dark interior, non-uniform canvas. */
async function expectColorizedFractal(
    page: Page,
    testInfo: TestInfo,
    result: ColorizeRenderResult,
    size: number,
    label: string,
    screenshotName: string,
): Promise<void> {
    expect(result.glError, `${label}: unexpected GL error`).toBe(0);
    expect(result.colorPixels).toHaveLength(size * size * 4);

    const stats = computeCpuStatistics(result.fieldPixels, size, size);
    const comparison = compareWithCpuReference(result, size, size);
    const distinctColors = new Set<number>();
    let interiorCount = 0;
    let darkInteriorCount = 0;

    for (let pixel = 0; pixel < size * size; pixel += 1) {
        const [r, g, b, a] = rgbaBytesAt(result.colorPixels, pixel);
        const count = result.fieldPixels[4 * pixel];

        distinctColors.add((r << 24) | (g << 16) | (b << 8) | a);

        if (count !== undefined && count < 0) {
            interiorCount += 1;

            if (
                Math.abs(r - INTERIOR_BYTES[0]) <= 1 &&
                Math.abs(g - INTERIOR_BYTES[1]) <= 1 &&
                Math.abs(b - INTERIOR_BYTES[2]) <= 1
            ) {
                darkInteriorCount += 1;
            }
        }
    }

    console.log(
        `[#63 ${label}] range=[${stats.range[0]}, ${stats.range[1]}] ` +
            `exterior=${stats.exteriorCount} maxChannelDiffBytes=${comparison.maxChannelDiffBytes} ` +
            `distinctColors=${distinctColors.size} interior=${(interiorCount / (size * size)).toFixed(4)}`,
    );

    // Every pixel matches the independent CPU colorize reference: the palette
    // follows the CDF (histogram coloring) and the distance channel shades the
    // edges. A uniform fill would diverge from the reference on band pixels.
    expect(comparison.mismatchCount, `${label}: colorize differs from CPU reference`).toBe(0);
    expect(distinctColors.size, `${label}: canvas is a uniform fill`).toBeGreaterThan(100);
    const interiorFraction = interiorCount / (size * size);

    expect(interiorFraction, `${label}: degenerate interior fraction`).toBeGreaterThan(0.05);
    expect(interiorFraction, `${label}: degenerate interior fraction`).toBeLessThan(0.95);
    expect(darkInteriorCount, `${label}: interior is not the dark interior color`).toBe(
        interiorCount,
    );

    const screenshotPath = testInfo.outputPath(screenshotName);

    await page.locator('#colorize-view').screenshot({ path: screenshotPath });
    await testInfo.attach(screenshotName, { path: screenshotPath, contentType: 'image/png' });
}

test.describe('colorize pass: histogram coloring and edge shading (#63)', () => {
    test('initial view: recognizable fractal, dark interior, no uniform fill', async ({
        page,
    }, testInfo: TestInfo) => {
        await page.goto('/');

        const size = 128;
        const result = await renderColorize(
            page,
            buildColorizeRenderArgs({
                fieldWidth: size,
                fieldHeight: size,
                syntheticField: null,
            }),
        );

        await expectColorizedFractal(
            page,
            testInfo,
            result,
            size,
            'initial',
            'colorize-initial.png',
        );
    });

    test('after a zoom step with a re-anchored orbit: same final image contract', async ({
        page,
    }, testInfo: TestInfo) => {
        await page.goto('/');

        const size = 128;
        const zoom = INITIAL_ZOOM * ZOOM_FACTOR;
        const maxIterations = maxIterationsForZoom(zoom);
        const anchor = offsetAnchor(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            ZOOM_ANCHOR_OFFSET_X,
            ZOOM_ANCHOR_OFFSET_Y,
        );
        const orbit = computeReferenceOrbit(anchor, zoom, maxIterations);
        const result = await renderColorize(
            page,
            buildColorizeRenderArgs({
                fieldWidth: size,
                fieldHeight: size,
                syntheticField: null,
                viewZoom: zoom,
                maxIterations,
                orbit,
            }),
        );

        await expectColorizedFractal(page, testInfo, result, size, 'zoom', 'colorize-zoom.png');
    });

    test('uniform exterior field: degenerate range yields a finite uniform color', async ({
        page,
    }) => {
        await page.goto('/');

        const result = await renderColorize(
            page,
            buildColorizeRenderArgs({
                fieldWidth: 64,
                fieldHeight: 64,
                syntheticField: buildUniformSyntheticField(42, 10),
            }),
        );

        expect(result.glError, 'uniform exterior: unexpected GL error').toBe(0);
        // Range [42, 42] has a zero span: without the guard the normalization
        // would produce NaN colors instead of the palette at h = 0.
        const comparison = compareWithCpuReference(result, 64, 64);

        expect(comparison.mismatchCount, 'degenerate range colors diverge').toBe(0);
        const distinctColors = new Set<number>();

        for (let pixel = 0; pixel < 64 * 64; pixel += 1) {
            const [r, g, b, a] = rgbaBytesAt(result.colorPixels, pixel);

            distinctColors.add((r << 24) | (g << 16) | (b << 8) | a);
        }

        expect(distinctColors.size, 'uniform field should give one uniform color').toBe(1);
    });

    test('all-interior field: every pixel takes the dark interior color', async ({ page }) => {
        await page.goto('/');

        const result = await renderColorize(
            page,
            buildColorizeRenderArgs({
                fieldWidth: 64,
                fieldHeight: 64,
                syntheticField: buildUniformSyntheticField(-1, 0),
            }),
        );

        expect(result.glError, 'all-interior: unexpected GL error').toBe(0);

        for (let pixel = 0; pixel < 64 * 64; pixel += 1) {
            const [r, g, b] = rgbaBytesAt(result.colorPixels, pixel);

            expect(
                Math.abs(r - INTERIOR_BYTES[0]) <= 1 &&
                    Math.abs(g - INTERIOR_BYTES[1]) <= 1 &&
                    Math.abs(b - INTERIOR_BYTES[2]) <= 1,
                `pixel ${pixel} is not the dark interior color: [${r}, ${g}, ${b}]`,
            ).toBe(true);
        }
    });
});
