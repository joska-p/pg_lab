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
// Production iteration cap at the initial zoom.
const MAX_ITERATIONS = maxIterationsForZoom(INITIAL_ZOOM);

const MANDELCLAUDE_FRAGMENT = readFileSync(
    new URL('../src/experiments/mandelclaude-pertubation/fragment.glsl', import.meta.url),
    'utf8',
);
const DEBUG_FIELD_FRAGMENT = readFileSync(
    new URL('./fixtures/debugField.glsl', import.meta.url),
    'utf8',
);

interface OrbitUpload {
    readonly texels: readonly number[];
    readonly width: number;
    readonly height: number;
    readonly length: number;
}

interface FieldRenderArgs {
    readonly fragmentSource: string;
    readonly debugSource: string;
    readonly orbit: OrbitUpload;
    readonly targetWidth: number;
    readonly targetHeight: number;
    /** Decoy canvas size fed to uResolution: must not influence the field pass. */
    readonly canvasWidth: number;
    readonly canvasHeight: number;
    readonly viewZoom: number;
    readonly maxIterations: number;
}

interface FieldRenderResult {
    /** Raw RGBA32F field readback: smoothed count, pixel distance, 0, 1 per pixel. */
    readonly fieldPixels: readonly number[];
    /** Debug view readback as RGBA8 bytes. */
    readonly debugPixels: readonly number[];
    readonly glError: number;
}

/**
 * Browser-side GL plumbing (E4): renders the production field shader into an RGBA32F framebuffer
 * sized at the target (never the decoy canvas size), reads the raw floats back, then draws the
 * debug fixture shader reading that field texture onto a visible canvas. The target viewport and
 * uTargetResolution mirror `PipelineRuntime.bindTarget` and `resolutionOfTarget`; the orbit upload
 * mirrors `CompiledDataResource.upload` (RG32F, NEAREST, clamp-to-edge). Self-contained on purpose:
 * Playwright serializes this function into the page. Rendering is software SwiftShader (see
 * playwright.config.ts); in sandboxes where headless Chromium exposes no WebGL2, run headed under
 * Xvfb (`--headed`). The canvas-matched wiring itself is covered by the pipeline description test
 * and the glaze canvas-matched float contract tests; this harness proves the shader/format behavior
 * behind it, and its screenshot is of the debug fixture shader rendered here, not of the app
 * canvas.
 */
function renderFieldInBrowser(args: FieldRenderArgs): FieldRenderResult {
    const canvas = document.createElement('canvas');

    canvas.id = 'field-debug';
    canvas.width = args.targetWidth;
    canvas.height = args.targetHeight;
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
        throw new Error('EXT_color_buffer_float is unavailable; cannot render to RGBA32F.');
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
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, args.fragmentSource);
    const debugFragmentShader = compileShader(gl.FRAGMENT_SHADER, args.debugSource);

    function buildProgram(fragment: WebGLShader): WebGLProgram {
        const program = gl.createProgram();

        if (program === null) {
            throw new Error('createProgram failed.');
        }

        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const log = gl.getProgramInfoLog(program);

            throw new Error(`Program linking failed: ${log}`);
        }

        return program;
    }

    const fieldProgram = buildProgram(fragmentShader);
    const debugProgram = buildProgram(debugFragmentShader);

    const vertexArray = gl.createVertexArray();
    const vertexBuffer = gl.createBuffer();

    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const orbitTexture = gl.createTexture();

    gl.activeTexture(gl.TEXTURE0);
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

    const fieldTexture = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA32F,
        args.targetWidth,
        args.targetHeight,
        0,
        gl.RGBA,
        gl.FLOAT,
        null,
    );
    const framebuffer = gl.createFramebuffer();

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTexture, 0);

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('RGBA32F framebuffer is incomplete.');
    }

    gl.viewport(0, 0, args.targetWidth, args.targetHeight);
    gl.useProgram(fieldProgram);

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

    setSampler(fieldProgram, 'uRefOrbit', 0);
    setVec2(fieldProgram, 'uResolution', args.canvasWidth, args.canvasHeight);
    setVec2(fieldProgram, 'uTargetResolution', args.targetWidth, args.targetHeight);
    setVec2(fieldProgram, 'uViewCenter', 0, 0);
    setFloat(fieldProgram, 'uViewZoom', args.viewZoom);
    setInt(fieldProgram, 'uRefLength', args.orbit.length);
    setInt(fieldProgram, 'uMaxIterations', args.maxIterations);

    // Creating the field texture above rebased TEXTURE0 onto it; restore the orbit
    // texture on sampler unit 0 or the draw reads its own attachment (feedback loop).
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, orbitTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const fieldPixels = new Float32Array(args.targetWidth * args.targetHeight * 4);

    gl.readPixels(0, 0, args.targetWidth, args.targetHeight, gl.RGBA, gl.FLOAT, fieldPixels);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, args.targetWidth, args.targetHeight);
    gl.useProgram(debugProgram);
    setSampler(debugProgram, 'uField', 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const debugBytes = new Uint8Array(args.targetWidth * args.targetHeight * 4);

    gl.readPixels(0, 0, args.targetWidth, args.targetHeight, gl.RGBA, gl.UNSIGNED_BYTE, debugBytes);

    const glError = gl.getError();
    const result: FieldRenderResult = {
        fieldPixels: [...fieldPixels],
        debugPixels: [...debugBytes],
        glError,
    };

    gl.deleteTexture(orbitTexture);
    gl.deleteTexture(fieldTexture);
    gl.deleteFramebuffer(framebuffer);
    gl.deleteBuffer(vertexBuffer);
    gl.deleteVertexArray(vertexArray);
    gl.deleteProgram(fieldProgram);
    gl.deleteProgram(debugProgram);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    gl.deleteShader(debugFragmentShader);

    return result;
}

/** Node-side entry point: serializes {@linkcode renderFieldInBrowser} (and its args) into the page. */
function renderField(page: Page, args: FieldRenderArgs): Promise<FieldRenderResult> {
    return page.evaluate(renderFieldInBrowser, args);
}

function serializeOrbit(orbit: ReferenceOrbit): OrbitUpload {
    return {
        texels: [...orbit.data],
        width: orbit.width,
        height: orbit.height,
        length: orbit.length,
    };
}

interface FieldStats {
    readonly interiorCount: number;
    readonly sentinelCount: number;
    readonly interiorDistanceZeroCount: number;
    readonly maxCount: number;
    readonly maxDistancePx: number;
    readonly hasFractionalCount: boolean;
    readonly nonFiniteCount: number;
    readonly unitAlphaCount: number;
}

function computeFieldStats(pixels: readonly number[]): FieldStats {
    let interiorCount = 0;
    let sentinelCount = 0;
    let interiorDistanceZeroCount = 0;
    let maxCount = Number.NEGATIVE_INFINITY;
    let maxDistancePx = Number.NEGATIVE_INFINITY;
    let hasFractionalCount = false;
    let nonFiniteCount = 0;
    let unitAlphaCount = 0;

    for (let pixel = 0; pixel * 4 < pixels.length; pixel += 1) {
        const count = pixels[4 * pixel];
        const distancePx = pixels[4 * pixel + 1];
        const alpha = pixels[4 * pixel + 3];

        if (count === undefined || distancePx === undefined || alpha === undefined) {
            continue;
        }

        if (!Number.isFinite(count) || !Number.isFinite(distancePx)) {
            nonFiniteCount += 1;
        }

        if (alpha === 1) {
            unitAlphaCount += 1;
        }

        if (count < 0) {
            interiorCount += 1;

            if (count === -1) {
                sentinelCount += 1;
            }

            if (distancePx === 0) {
                interiorDistanceZeroCount += 1;
            }
        } else {
            maxCount = Math.max(maxCount, count);
            maxDistancePx = Math.max(maxDistancePx, distancePx);

            if (Math.abs(count - Math.round(count)) > 1e-4) {
                hasFractionalCount = true;
            }
        }
    }

    return {
        interiorCount,
        sentinelCount,
        interiorDistanceZeroCount,
        maxCount,
        maxDistancePx,
        hasFractionalCount,
        nonFiniteCount,
        unitAlphaCount,
    };
}

function computeInteriorMask(pixels: readonly number[]): boolean[] {
    const mask: boolean[] = [];

    for (let pixel = 0; pixel * 4 < pixels.length; pixel += 1) {
        const count = pixels[4 * pixel];

        mask.push(count !== undefined && count < 0);
    }

    return mask;
}

function maskAgreement(leftMask: readonly boolean[], rightMask: readonly boolean[]): number {
    if (leftMask.length !== rightMask.length) {
        throw new Error(`Mask lengths differ: ${leftMask.length} vs ${rightMask.length} texels.`);
    }

    let same = 0;

    for (const [index, value] of leftMask.entries()) {
        if (value === rightMask[index]) {
            same += 1;
        }
    }

    return same / leftMask.length;
}

function fractionTrue(mask: readonly boolean[]): number {
    return mask.filter(Boolean).length / mask.length;
}

/** Independent double-precision escape mask, mirroring the shader's scene mapping. */
function computeCpuInteriorMask(width: number, height: number): boolean[] {
    const halfScale = Math.min(width, height) / 2;
    const mask: boolean[] = [];

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const sceneX = (x + 0.5 - width / 2) / halfScale;
            const sceneY = (y + 0.5 - height / 2) / halfScale;
            const cx = INITIAL_ANCHOR_X + sceneX / INITIAL_ZOOM;
            const cy = INITIAL_ANCHOR_Y + sceneY / INITIAL_ZOOM;
            let zx = 0;
            let zy = 0;
            let escaped = false;

            for (let iteration = 0; iteration < 5000; iteration += 1) {
                const nextX = zx * zx - zy * zy + cx;
                const nextY = 2 * zx * zy + cy;

                zx = nextX;
                zy = nextY;

                if (zx * zx + zy * zy > 4) {
                    escaped = true;
                    break;
                }
            }

            mask.push(!escaped);
        }
    }

    return mask;
}

function buildFieldRenderArgs(
    targetWidth: number,
    targetHeight: number,
    orbit: ReferenceOrbit,
): FieldRenderArgs {
    return {
        fragmentSource: MANDELCLAUDE_FRAGMENT,
        debugSource: DEBUG_FIELD_FRAGMENT,
        orbit: serializeOrbit(orbit),
        targetWidth,
        targetHeight,
        // Deliberately unlike every target below: proves the projection follows
        // the target resolution, not the canvas resolution.
        canvasWidth: 800,
        canvasHeight: 600,
        viewZoom: INITIAL_ZOOM,
        maxIterations: MAX_ITERATIONS,
    };
}

test.describe('field pass: RGBA32F count and distance (#61)', () => {
    test('preserves counts and distances above 1 and the -1 interior sentinel', async ({
        page,
    }) => {
        await page.goto('/');

        const size = 128;
        const orbit = computeReferenceOrbit(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            MAX_ITERATIONS,
        );
        const result = await renderField(page, buildFieldRenderArgs(size, size, orbit));

        expect(result.glError, 'field render: unexpected GL error').toBe(0);
        expect(result.fieldPixels).toHaveLength(size * size * 4);

        const stats = computeFieldStats(result.fieldPixels);
        const mask = computeInteriorMask(result.fieldPixels);
        const cpuMask = computeCpuInteriorMask(size, size);
        const agreementCpu = maskAgreement(mask, cpuMask);

        console.log(
            `[#61 field] size=${size} maxIterations=${MAX_ITERATIONS} ` +
                `interior=${(stats.interiorCount / (size * size)).toFixed(4)} ` +
                `sentinel=${stats.sentinelCount}/${stats.interiorCount} ` +
                `maxCount=${stats.maxCount.toFixed(2)} maxDistancePx=${stats.maxDistancePx.toFixed(2)} ` +
                `fractionalCounts=${stats.hasFractionalCount} agreementCpu=${agreementCpu.toFixed(4)}`,
        );

        const interiorFraction = fractionTrue(mask);

        expect(interiorFraction, 'degenerate interior fraction').toBeGreaterThan(0.05);
        expect(interiorFraction, 'degenerate interior fraction').toBeLessThan(0.95);
        // Every interior pixel carries the exact -1 sentinel (a clamped byte
        // target would read 0 here) and a zero distance channel.
        expect(stats.sentinelCount).toBe(stats.interiorCount);
        expect(stats.interiorDistanceZeroCount).toBe(stats.interiorCount);
        // Counts above 1 and pixel distances above 1 survive: an RGBA8 target
        // would clamp both to 1.
        expect(stats.maxCount).toBeGreaterThan(1);
        expect(stats.maxDistancePx).toBeGreaterThan(1);
        expect(stats.hasFractionalCount, 'counts quantized to bytes').toBe(true);
        expect(stats.nonFiniteCount).toBe(0);
        expect(stats.unitAlphaCount).toBe(size * size);
        // Recognizable fractal: the interior matches an independent CPU escape mask.
        expect(agreementCpu, 'field interior vs CPU interior').toBeGreaterThan(0.99);
    });

    test('follows the target size, not the canvas size, when they differ', async ({ page }) => {
        await page.goto('/');

        const width = 96;
        const height = 64;
        const orbit = computeReferenceOrbit(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            MAX_ITERATIONS,
        );
        const result = await renderField(page, buildFieldRenderArgs(width, height, orbit));

        expect(result.glError, 'field render: unexpected GL error').toBe(0);
        const mask = computeInteriorMask(result.fieldPixels);
        const agreementCpu = maskAgreement(mask, computeCpuInteriorMask(width, height));

        console.log(
            `[#61 target] ${width}x${height} vs canvas decoy 800x600 agreementCpu=${agreementCpu.toFixed(4)}`,
        );

        expect(mask).toHaveLength(width * height);
        const interiorFraction = fractionTrue(mask);

        expect(interiorFraction, 'degenerate interior fraction').toBeGreaterThan(0.05);
        expect(interiorFraction, 'degenerate interior fraction').toBeLessThan(0.95);
        // With the canvas decoy driving the projection the mask would be
        // scaled/shifted away from this target-sized CPU mask.
        expect(agreementCpu, 'target-sized interior vs CPU interior').toBeGreaterThan(0.99);
    });

    test('debug view draws a recognizable, non-uniform fractal', async ({
        page,
    }, testInfo: TestInfo) => {
        await page.goto('/');

        const size = 128;
        const orbit = computeReferenceOrbit(
            createAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            MAX_ITERATIONS,
        );
        const result = await renderField(page, buildFieldRenderArgs(size, size, orbit));

        expect(result.glError, 'debug render: unexpected GL error').toBe(0);
        expect(result.debugPixels).toHaveLength(size * size * 4);

        const distinctColors = new Set<number>();
        let darkInteriorCount = 0;

        for (let pixel = 0; pixel < size * size; pixel += 1) {
            const r = result.debugPixels[4 * pixel];
            const g = result.debugPixels[4 * pixel + 1];
            const b = result.debugPixels[4 * pixel + 2];
            const a = result.debugPixels[4 * pixel + 3];

            if (r === undefined || g === undefined || b === undefined || a === undefined) {
                continue;
            }

            distinctColors.add((r << 24) | (g << 16) | (b << 8) | a);

            // The debug interior colour vec4(0.02, 0.03, 0.10, 1.0) as bytes.
            if (Math.abs(r - 5) <= 1 && Math.abs(g - 8) <= 1 && Math.abs(b - 26) <= 1) {
                darkInteriorCount += 1;
            }
        }

        console.log(
            `[#61 debug] size=${size} distinctColors=${distinctColors.size} ` +
                `darkInterior=${(darkInteriorCount / (size * size)).toFixed(4)}`,
        );

        expect(distinctColors.size, 'debug view is uniform').toBeGreaterThan(20);
        const darkFraction = darkInteriorCount / (size * size);

        expect(darkFraction, 'debug interior degenerate').toBeGreaterThan(0.05);
        expect(darkFraction, 'debug interior degenerate').toBeLessThan(0.95);

        const screenshotPath = testInfo.outputPath('debug-field.png');

        await page.locator('#field-debug').screenshot({ path: screenshotPath });
        await testInfo.attach('debug-field', { path: screenshotPath, contentType: 'image/png' });
    });
});
