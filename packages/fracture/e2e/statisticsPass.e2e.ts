import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';

import {
    computeReferenceOrbit,
    createAnchor,
    maxIterationsForZoom,
} from '../src/experiments/mandelclaude-pertubation/referenceOrbit.ts';
import type { ReferenceOrbit } from '../src/experiments/mandelclaude-pertubation/referenceOrbit.ts';

// Initial view of the mandelclaude-pertubation Experiment (its Experiment.tsx).
const INITIAL_ANCHOR_X = -0.5;
const INITIAL_ANCHOR_Y = 0;
const INITIAL_ZOOM = 0.75;
const MAX_ITERATIONS = maxIterationsForZoom(INITIAL_ZOOM);

// Must match BINS in pipeline.ts (the shaders derive the bin count from the
// cdf target resolution, so only the resource width carries the number).
const CDF_BINS = 256;
// Stated GPU-vs-CPU tolerance for CDF texels: RGBA16F round-to-nearest error
// is at most 2^-12 (~0.00024) for values in [0, 1], and the shaders accumulate
// exact integer counts in float32, so 1e-3 leaves headroom while staying well
// below the 1/256 (~0.0039) step an RGBA8 target would impose.
const CDF_TOLERANCE = 0.001;

function readShader(relativePath: string): string {
    return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const MANDELCLAUDE_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/fragment.glsl',
);
const RANGE_FRAGMENT = readShader('../src/experiments/mandelclaude-pertubation/range.glsl');
const RANGE_RESET_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/rangeReset.glsl',
);
const RANGE_SCATTER_VERTEX = readShader(
    '../src/experiments/mandelclaude-pertubation/rangeScatter.vert.glsl',
);
const RANGE_SCATTER_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/rangeScatter.frag.glsl',
);
const HISTOGRAM_VERTEX = readShader(
    '../src/experiments/mandelclaude-pertubation/histogram.vert.glsl',
);
const HISTOGRAM_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/histogram.frag.glsl',
);
const HISTOGRAM_RESET_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/histogramReset.glsl',
);
const CDF_FRAGMENT = readShader('../src/experiments/mandelclaude-pertubation/cdf.glsl');
const DEBUG_FIELD_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/debugField.glsl',
);
const DEBUG_STATS_FRAGMENT = readShader(
    '../src/experiments/mandelclaude-pertubation/debugStats.glsl',
);

interface OrbitUpload {
    readonly texels: readonly number[];
    readonly width: number;
    readonly height: number;
    readonly length: number;
}

interface StatisticsRenderArgs {
    readonly mandelbrotSource: string;
    readonly rangeSource: string;
    readonly rangeResetSource: string;
    readonly rangeScatterVertexSource: string;
    readonly rangeScatterFragmentSource: string;
    readonly histogramVertexSource: string;
    readonly histogramFragmentSource: string;
    readonly histogramResetSource: string;
    readonly cdfSource: string;
    readonly debugFieldSource: string;
    readonly debugStatsSource: string;
    readonly orbit: OrbitUpload;
    readonly fieldWidth: number;
    readonly fieldHeight: number;
    readonly viewZoom: number;
    readonly maxIterations: number;
    /** RGBA32F texels uploaded as the field instead of rendering the fractal. */
    readonly syntheticField: readonly number[] | null;
    /** [min, max] uploaded as the range texel instead of running the range pass. */
    readonly syntheticRange: readonly [number, number] | null;
    readonly bins: number;
}

interface StatisticsRenderResult {
    /** Raw RGBA32F field readback (the same field the statistics sampled). */
    readonly fieldPixels: readonly number[];
    /** Raw RGBA32F range readback: min, max, 0, 1. */
    readonly rangePixels: readonly number[];
    /** RGBA16F cdf readback as raw half-float bits, RGBA per bin. */
    readonly cdfHalfBits: readonly number[];
    /** Visible canvas readback after the debug field view and stats overlay. */
    readonly debugPixels: readonly number[];
    readonly glError: number;
}

/**
 * Browser-side GL plumbing (E4): renders the production mandelbrot shader into an RGBA32F field (or
 * uploads a synthetic field), runs the production range shader into a 1x1 RGBA32F target and the
 * production cdf shader into a BINS x 1 RGBA16F target, reads both statistics back, then draws the
 * production debug-field view and blends the production debug-stats overlay over it on a visible
 * canvas. Self-contained on purpose: Playwright serializes this function into the page. In
 * sandboxes where headless Chromium exposes no WebGL2, run headed under Xvfb (`--headed`). The
 * pipeline wiring itself is covered by pipeline.test; this harness proves the shader/format
 * behaviour behind it, and its screenshot is of the production debug shaders rendered here, not of
 * the app canvas.
 */
function renderStatisticsInBrowser(args: StatisticsRenderArgs): StatisticsRenderResult {
    const canvas = document.createElement('canvas');
    canvas.id = 'statistics-debug';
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
    const debugFieldShader = compileShader(gl.FRAGMENT_SHADER, args.debugFieldSource);
    const debugStatsShader = compileShader(gl.FRAGMENT_SHADER, args.debugStatsSource);

    function buildProgram(fragment: WebGLShader, vertex: WebGLShader = vertexShader): WebGLProgram {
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
    const mandelbrotProgram = buildProgram(mandelbrotShader);
    const rangeProgram = buildProgram(rangeShader);
    const rangeResetProgram = buildProgram(rangeResetShader);
    const rangeScatterProgram = buildProgram(rangeScatterFragment, rangeScatterVertex);
    const histogramProgram = buildProgram(histogramFragment, histogramVertex);
    const histogramResetProgram = buildProgram(histogramResetShader);
    const cdfProgram = buildProgram(cdfShader);
    const debugFieldProgram = buildProgram(debugFieldShader);
    const debugStatsProgram = buildProgram(debugStatsShader);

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
        data: Float32Array | null,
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
            data,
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

    function readbackTexture<TBuffer extends Float32Array | Uint16Array>(
        target: WebGLTexture,
        width: number,
        height: number,
        type: number,
        buffer: TBuffer,
    ): TBuffer {
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
        gl.readPixels(0, 0, width, height, gl.RGBA, type, buffer);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(framebuffer);
        return buffer;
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
    const fieldPixels = readbackTexture(
        fieldTexture,
        args.fieldWidth,
        args.fieldHeight,
        gl.FLOAT,
        new Float32Array(args.fieldWidth * args.fieldHeight * 4),
    );

    // Range: reset [min, -max] to the MIN identity, scatter every field texel,
    // then convert the reduction to the public [min, max] texel.
    const rangeAccumulationTexture = createFloatTexture(gl.RGBA32F, 1, 1, gl.FLOAT, null);
    const rangeTexture = createFloatTexture(
        gl.RGBA32F,
        1,
        1,
        gl.FLOAT,
        args.syntheticRange === null
            ? null
            : new Float32Array([args.syntheticRange[0], args.syntheticRange[1], 0, 1]),
    );
    if (args.syntheticRange === null) {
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
    }
    const rangePixels = readbackTexture(rangeTexture, 1, 1, gl.FLOAT, new Float32Array(4));

    // Histogram: one additive point per exterior field texel, followed by the
    // production prefix-sum CDF into the required RGBA16F resource.
    const histogramTexture = createFloatTexture(gl.RGBA32F, args.bins, 1, gl.FLOAT, null);
    renderToTexture(
        histogramResetProgram,
        histogramTexture,
        args.bins,
        1,
        'RGBA32F histogram reset',
    );
    gl.useProgram(histogramProgram);
    setSampler(histogramProgram, 'uField', 0);
    setSampler(histogramProgram, 'uRange', 1);
    setVec2(histogramProgram, 'uTargetResolution', args.bins, 1);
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
        args.bins,
        1,
        'RGBA32F histogram',
        args.fieldWidth * args.fieldHeight,
    );
    gl.disable(gl.BLEND);

    const cdfTexture = createFloatTexture(gl.RGBA16F, args.bins, 1, gl.HALF_FLOAT, null);
    gl.useProgram(cdfProgram);
    setSampler(cdfProgram, 'uHistogram', 0);
    setSampler(cdfProgram, 'uRange', 1);
    setVec2(cdfProgram, 'uTargetResolution', args.bins, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, histogramTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rangeTexture);
    renderToTexture(cdfProgram, cdfTexture, args.bins, 1, 'RGBA16F cdf');
    const cdfHalfBits = readbackTexture(
        cdfTexture,
        args.bins,
        1,
        gl.HALF_FLOAT,
        new Uint16Array(args.bins * 4),
    );

    // Debug views on the visible canvas: field, then stats overlay.
    gl.viewport(0, 0, args.fieldWidth, args.fieldHeight);
    gl.useProgram(debugFieldProgram);
    setSampler(debugFieldProgram, 'uField', 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(debugStatsProgram);
    setSampler(debugStatsProgram, 'uRange', 0);
    setSampler(debugStatsProgram, 'uCdf', 1);
    setVec2(debugStatsProgram, 'uTargetResolution', args.fieldWidth, args.fieldHeight);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rangeTexture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, cdfTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);

    const debugBytes = new Uint8Array(args.fieldWidth * args.fieldHeight * 4);
    gl.readPixels(0, 0, args.fieldWidth, args.fieldHeight, gl.RGBA, gl.UNSIGNED_BYTE, debugBytes);

    const glError = gl.getError();
    const result: StatisticsRenderResult = {
        fieldPixels: [...fieldPixels],
        rangePixels: [...rangePixels],
        cdfHalfBits: [...cdfHalfBits],
        debugPixels: [...debugBytes],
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
    gl.deleteProgram(debugFieldProgram);
    gl.deleteProgram(debugStatsProgram);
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
    gl.deleteShader(debugFieldShader);
    gl.deleteShader(debugStatsShader);
    return result;
}

/** Node-side entry point: serializes {@linkcode renderStatisticsInBrowser} into the page. */
function renderStatistics(page: Page, args: StatisticsRenderArgs): Promise<StatisticsRenderResult> {
    return page.evaluate(renderStatisticsInBrowser, args);
}

function serializeOrbit(orbit: ReferenceOrbit): OrbitUpload {
    return {
        texels: [...orbit.data],
        width: orbit.width,
        height: orbit.height,
        length: orbit.length,
    };
}

/** IEEE 754 binary16 → float64 (the cdf readback conversion). */
function decodeHalfFloat(bits: number): number {
    const sign = (bits >> 15) & 1 ? -1 : 1;
    const exponent = (bits >> 10) & 0x1f;
    const fraction = bits & 0x3ff;
    if (exponent === 0) {
        return sign * (fraction / 1024) * 2 ** -14;
    }
    if (exponent === 0x1f) {
        return fraction === 0 ? sign * Number.POSITIVE_INFINITY : Number.NaN;
    }
    return sign * (1 + fraction / 1024) * 2 ** (exponent - 15);
}

function decodeCdfRedChannel(halfBits: readonly number[]): number[] {
    const values: number[] = [];
    for (let bin = 0; bin < CDF_BINS; bin += 1) {
        const bits = halfBits[4 * bin];
        values.push(bits === undefined ? Number.NaN : decodeHalfFloat(bits));
    }
    return values;
}

interface CpuStatistics {
    readonly range: readonly [number, number];
    readonly cdf: readonly number[];
    readonly exteriorCount: number;
}

/**
 * Independent CPU reference over every texel of the GPU-readback field. It deliberately computes
 * each CDF bin by counting values below its upper threshold, not by reproducing the GPU's scatter
 * and prefix-sum algorithm. Interior sentinels are excluded from both extrema and normalization.
 */
function computeCpuStatistics(
    fieldPixels: readonly number[],
    width: number,
    height: number,
): CpuStatistics {
    const sampled: number[] = [];
    for (let pixel = 0; pixel < width * height; pixel += 1) {
        const count = fieldPixels[4 * pixel];
        if (count !== undefined && count >= 0) {
            sampled.push(count);
        }
    }

    let mn = Number.POSITIVE_INFINITY;
    let mx = Number.NEGATIVE_INFINITY;
    for (const s of sampled) {
        mn = Math.min(mn, s);
        mx = Math.max(mx, s);
    }
    if (sampled.length === 0) {
        mn = 0;
        mx = 1;
    }

    const span = mx - mn;
    const cdf: number[] = [];
    for (let bin = 0; bin < CDF_BINS; bin += 1) {
        if (!(span > 0) || !Number.isFinite(mn) || !Number.isFinite(mx) || sampled.length === 0) {
            cdf.push(0);
            continue;
        }
        const threshold = mn + ((bin + 1) / CDF_BINS) * span;
        let below = 0;
        for (const s of sampled) {
            if (s <= threshold) {
                below += 1;
            }
        }
        cdf.push(below / sampled.length);
    }

    return { range: [mn, mx], cdf, exteriorCount: sampled.length };
}

function maxAbsDifference(left: readonly number[], right: readonly number[]): number {
    let maxDiff = 0;
    for (const [index, value] of left.entries()) {
        const other = right[index];
        if (other === undefined) {
            throw new Error(`CDF lengths differ at bin ${index}.`);
        }
        maxDiff = Math.max(maxDiff, Math.abs(value - other));
    }
    return maxDiff;
}

function isMonotonicNonDecreasing(values: readonly number[]): boolean {
    for (let index = 1; index < values.length; index += 1) {
        const previous = values[index - 1];
        const current = values[index];
        if (previous === undefined || current === undefined || current < previous) {
            return false;
        }
    }
    return true;
}

function buildStatisticsRenderArgs(overrides: {
    fieldWidth: number;
    fieldHeight: number;
    syntheticField: readonly number[] | null;
    syntheticRange: readonly [number, number] | null;
}): StatisticsRenderArgs {
    const orbit = computeReferenceOrbit(
        createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
        INITIAL_ZOOM,
        MAX_ITERATIONS,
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
        debugFieldSource: DEBUG_FIELD_FRAGMENT,
        debugStatsSource: DEBUG_STATS_FRAGMENT,
        orbit: serializeOrbit(orbit),
        viewZoom: INITIAL_ZOOM,
        maxIterations: MAX_ITERATIONS,
        bins: CDF_BINS,
        ...overrides,
    };
}

/** 64x64 field (identity sampling): 1/4 interior, then 2.0 / 5.5 / 100.0 bands. */
function buildMixedSyntheticField(): number[] {
    const size = 64;
    const pixels: number[] = [];
    for (let pixel = 0; pixel < size * size; pixel += 1) {
        // First quarter is interior; the exterior quarters split 1:2:1.
        const exteriorIndex = pixel - (size * size) / 4;
        let count: number;
        if (exteriorIndex < 0) {
            count = -1;
        } else if (exteriorIndex < 768) {
            count = 2;
        } else if (exteriorIndex < 768 + 1536) {
            count = 5.5;
        } else {
            count = 100;
        }
        pixels.push(count, 0, 0, 1);
    }
    return pixels;
}

function buildUniformSyntheticField(count: number): number[] {
    const pixels: number[] = [];
    for (let pixel = 0; pixel < 64 * 64; pixel += 1) {
        pixels.push(count, 0, 0, 1);
    }
    return pixels;
}

test.describe('statistics passes: range and CDF (#62)', () => {
    test('synthetic field: real exterior min/max and CDF, interior excluded', async ({ page }) => {
        await page.goto('/');

        const field = buildMixedSyntheticField();
        const result = await renderStatistics(
            page,
            buildStatisticsRenderArgs({
                fieldWidth: 64,
                fieldHeight: 64,
                syntheticField: field,
                syntheticRange: null,
            }),
        );

        expect(result.glError, 'statistics render: unexpected GL error').toBe(0);
        // Hand-computed from the synthetic bands: exterior counts are
        // 768 x 2.0, 1536 x 5.5, 768 x 100.0 (3072 exterior, 1024 interior).
        // Including the interior would give min -1 and a 4096 denominator.
        expect(result.rangePixels[0]).toBe(2);
        expect(result.rangePixels[1]).toBe(100);

        const cdf = decodeCdfRedChannel(result.cdfHalfBits);
        expect(cdf).toHaveLength(CDF_BINS);
        // Span 98: bin 0 threshold 2.38 covers only the 2.0 band (768/3072);
        // the 5.5 band is covered from bin 9 (threshold 5.83); the 100.0
        // band only at the last bin (threshold exactly 100).
        expect(cdf[0]).toBeCloseTo(0.25, 3);
        expect(cdf[8]).toBeCloseTo(0.25, 3);
        expect(cdf[9]).toBeCloseTo(0.75, 3);
        expect(cdf[CDF_BINS - 2]).toBeCloseTo(0.75, 3);
        expect(cdf[CDF_BINS - 1]).toBeCloseTo(1, 3);
        expect(isMonotonicNonDecreasing(cdf), 'cdf not monotonic').toBe(true);
        for (const value of cdf) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
        }

        const cpu = computeCpuStatistics(field, 64, 64);
        expect(cpu.exteriorCount).toBe(3072);
        expect(maxAbsDifference(cdf, cpu.cdf)).toBeLessThanOrEqual(CDF_TOLERANCE);
        console.log(
            `[#62 synthetic] range=[2,100] cdf[0]=${cdf[0]?.toFixed(3)} ` +
                `cdf[9]=${cdf[9]?.toFixed(3)} cdf[last]=${cdf[CDF_BINS - 1]?.toFixed(3)}`,
        );
    });

    test('all-interior field: range falls back to [0, 1] and the CDF is finite zeros', async ({
        page,
    }) => {
        await page.goto('/');

        const result = await renderStatistics(
            page,
            buildStatisticsRenderArgs({
                fieldWidth: 64,
                fieldHeight: 64,
                syntheticField: buildUniformSyntheticField(-1),
                syntheticRange: null,
            }),
        );

        expect(result.glError, 'statistics render: unexpected GL error').toBe(0);
        expect(result.rangePixels[0]).toBe(0);
        expect(result.rangePixels[1]).toBe(1);
        const cdf = decodeCdfRedChannel(result.cdfHalfBits);
        for (const value of cdf) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBe(0);
        }
    });

    test('uniform exterior field: range stays degenerate and the CDF is finite zeros', async ({
        page,
    }) => {
        await page.goto('/');

        const result = await renderStatistics(
            page,
            buildStatisticsRenderArgs({
                fieldWidth: 64,
                fieldHeight: 64,
                syntheticField: buildUniformSyntheticField(42),
                syntheticRange: null,
            }),
        );

        expect(result.glError, 'statistics render: unexpected GL error').toBe(0);
        // The real min and max are both 42. The degenerate-span guard produces
        // finite zeros rather than expanding the range or dividing by zero.
        expect(result.rangePixels[0]).toBe(42);
        expect(result.rangePixels[1]).toBe(42);
        const cdf = decodeCdfRedChannel(result.cdfHalfBits);
        for (const value of cdf) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBe(0);
        }
        expect(isMonotonicNonDecreasing(cdf)).toBe(true);
    });

    test('degenerate range texels yield a finite zero CDF from the cdf shader', async ({
        page,
    }) => {
        await page.goto('/');

        for (const degenerateRange of [
            [3, 3],
            [5, 2],
            [Number.NaN, Number.NaN],
            [Number.NEGATIVE_INFINITY, 5],
            [0, Number.POSITIVE_INFINITY],
        ] as const) {
            const result = await renderStatistics(
                page,
                buildStatisticsRenderArgs({
                    fieldWidth: 64,
                    fieldHeight: 64,
                    syntheticField: buildUniformSyntheticField(3),
                    syntheticRange: degenerateRange,
                }),
            );

            expect(result.glError, 'statistics render: unexpected GL error').toBe(0);
            // Proves each degenerate texel survived transport and upload
            // (Object.is equates NaN with NaN, so this covers every case).
            expect(result.rangePixels[0]).toBe(degenerateRange[0]);
            expect(result.rangePixels[1]).toBe(degenerateRange[1]);
            const cdf = decodeCdfRedChannel(result.cdfHalfBits);
            for (const value of cdf) {
                expect(
                    Number.isFinite(value),
                    `range [${degenerateRange.join(', ')}]: non-finite cdf`,
                ).toBe(true);
                expect(value).toBe(0);
            }
        }
    });

    test('real fractal field: GPU range and CDF match the CPU reference from the same field', async ({
        page,
    }) => {
        await page.goto('/');

        const size = 128;
        const result = await renderStatistics(
            page,
            buildStatisticsRenderArgs({
                fieldWidth: size,
                fieldHeight: size,
                syntheticField: null,
                syntheticRange: null,
            }),
        );

        expect(result.glError, 'statistics render: unexpected GL error').toBe(0);
        expect(result.fieldPixels).toHaveLength(size * size * 4);

        const cpu = computeCpuStatistics(result.fieldPixels, size, size);
        const gpuMin = result.rangePixels[0];
        const gpuMax = result.rangePixels[1];
        if (gpuMin === undefined || gpuMax === undefined) {
            throw new Error('Range readback is missing its min or max channel.');
        }
        console.log(
            `[#62 fractal] sampledExterior=${cpu.exteriorCount} ` +
                `gpuRange=[${gpuMin}, ${gpuMax}] cpuRange=[${cpu.range[0]}, ${cpu.range[1]}]`,
        );

        // The full-field exterior min/max is reproduced exactly: both sides
        // select from the same float32 readback values. An RGBA8 range would
        // collapse to [1, 1]; counts above 1 must survive.
        expect(gpuMin).toBe(cpu.range[0]);
        expect(gpuMax).toBe(cpu.range[1]);
        expect(gpuMax).toBeGreaterThan(1);
        expect(cpu.exteriorCount).toBeGreaterThan(0);

        const cdf = decodeCdfRedChannel(result.cdfHalfBits);
        const maxDiff = maxAbsDifference(cdf, cpu.cdf);
        console.log(
            `[#62 fractal] cdfMaxDiff=${maxDiff.toFixed(6)} tolerance=${CDF_TOLERANCE} ` +
                `cdf[0]=${cdf[0]?.toFixed(4)} cdf[last]=${cdf[CDF_BINS - 1]?.toFixed(4)} ` +
                `monotonic=${isMonotonicNonDecreasing(cdf)}`,
        );
        expect(maxDiff, 'gpu cdf vs cpu cdf').toBeLessThanOrEqual(CDF_TOLERANCE);
        expect(isMonotonicNonDecreasing(cdf), 'cdf not monotonic').toBe(true);
        for (const value of cdf) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
        }
        // Every exterior count is <= the last bin's threshold (the max).
        expect(cdf[CDF_BINS - 1]).toBeCloseTo(1, 3);
    });

    test('debug view overlays the CDF curve and range bars over the fractal', async ({
        page,
    }, testInfo: TestInfo) => {
        await page.goto('/');

        const size = 128;
        const result = await renderStatistics(
            page,
            buildStatisticsRenderArgs({
                fieldWidth: size,
                fieldHeight: size,
                syntheticField: null,
                syntheticRange: null,
            }),
        );

        expect(result.glError, 'debug render: unexpected GL error').toBe(0);
        expect(result.debugPixels).toHaveLength(size * size * 4);

        const distinctColors = new Set<number>();
        let cdfFillCount = 0;
        let maxBarCount = 0;
        let minBarCount = 0;
        let darkInteriorCount = 0;
        let bandPixelCount = 0;
        const bandRows = Math.floor(size * 0.3);
        for (let pixel = 0; pixel < size * size; pixel += 1) {
            const r = result.debugPixels[4 * pixel];
            const g = result.debugPixels[4 * pixel + 1];
            const b = result.debugPixels[4 * pixel + 2];
            const a = result.debugPixels[4 * pixel + 3];
            if (r === undefined || g === undefined || b === undefined || a === undefined) {
                continue;
            }
            distinctColors.add((r << 24) | (g << 16) | (b << 8) | a);
            // readPixels rows start at the canvas bottom: the stats band. Its
            // right half carries the range bars: the max bar spans the full
            // half-width, the min bar spans min/max of it (~1% here, so a
            // single pixel column is the expected fill).
            if (pixel < bandRows * size) {
                bandPixelCount += 1;
                const inRightHalf = pixel % size >= size / 2;
                if (inRightHalf) {
                    // The max bar colour vec3(0.95, 0.55, 0.15) as bytes.
                    if (Math.abs(r - 242) <= 2 && Math.abs(g - 140) <= 2 && Math.abs(b - 38) <= 2) {
                        maxBarCount += 1;
                    }
                    // The min bar fill colour vec3(0.35, 0.85, 0.45) as bytes.
                    if (Math.abs(r - 89) <= 2 && Math.abs(g - 217) <= 2 && Math.abs(b - 115) <= 2) {
                        minBarCount += 1;
                    }
                } else if (
                    Math.abs(r - 38) <= 2 &&
                    Math.abs(g - 191) <= 2 &&
                    Math.abs(b - 217) <= 2
                ) {
                    // The CDF fill colour vec3(0.15, 0.75, 0.85) as bytes.
                    cdfFillCount += 1;
                }
            } else if (Math.abs(r - 5) <= 1 && Math.abs(g - 8) <= 1 && Math.abs(b - 26) <= 1) {
                // The debug-field interior colour vec4(0.02, 0.03, 0.10) above the band.
                darkInteriorCount += 1;
            }
        }
        console.log(
            `[#62 debug] distinctColors=${distinctColors.size} ` +
                `cdfFill=${cdfFillCount}/${bandPixelCount} maxBar=${maxBarCount} minBar=${minBarCount} ` +
                `darkInteriorAboveBand=${darkInteriorCount}`,
        );

        expect(distinctColors.size, 'debug view is uniform').toBeGreaterThan(20);
        expect(cdfFillCount, 'cdf curve fill missing from the stats band').toBeGreaterThan(0);
        expect(maxBarCount, 'range max bar missing from the stats band').toBeGreaterThan(0);
        expect(minBarCount, 'range min bar missing from the stats band').toBeGreaterThan(0);
        expect(darkInteriorCount, 'field interior missing above the stats band').toBeGreaterThan(0);

        const screenshotPath = testInfo.outputPath('debug-statistics.png');
        await page.locator('#statistics-debug').screenshot({ path: screenshotPath });
        await testInfo.attach('debug-statistics', {
            path: screenshotPath,
            contentType: 'image/png',
        });
    });
});
