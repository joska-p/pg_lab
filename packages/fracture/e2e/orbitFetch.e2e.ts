import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
    computeReferenceOrbit as computeMandelbrootOrbit,
    createAnchor as createMandelbrootAnchor,
} from '../src/experiments/mandelbroot-pertubation/referenceOrbit.ts';
import {
    computeReferenceOrbit as computeMandelclaudeOrbit,
    createAnchor as createMandelclaudeAnchor,
} from '../src/experiments/mandelclaude-pertubation/referenceOrbit.ts';
import type { ReferenceOrbit } from '../src/experiments/mandelclaude-pertubation/referenceOrbit.ts';

// Initial view shared by both perturbation Experiments (their Experiment.tsx).
const INITIAL_ANCHOR_X = -0.5;
const INITIAL_ANCHOR_Y = 0;
const INITIAL_ZOOM = 0.75;
const FETCH_MAX_ITERATIONS = 160;

const MANDELCLAUDE_FRAGMENT = readFileSync(
    new URL('../src/experiments/mandelclaude-pertubation/fragment.glsl', import.meta.url),
    'utf8',
);
const MANDELBROT_FRAGMENT = readFileSync(
    new URL('../src/experiments/mandelbroot-pertubation/fragment.glsl', import.meta.url),
    'utf8',
);

interface OrbitUpload {
    readonly texels: readonly number[];
    readonly width: number;
    readonly height: number;
    readonly length: number;
}

interface RenderArgs {
    readonly fragmentSource: string;
    readonly orbit: OrbitUpload;
    readonly targetWidth: number;
    readonly targetHeight: number;
    readonly viewZoom: number;
    readonly maxIterations: number;
}

interface RenderResult {
    readonly pixels: readonly number[];
    readonly error: number;
}

/**
 * Browser-side GL plumbing (E4): uploads the orbit as an RG32F texture, renders the given
 * production fragment shader into an RGBA32F framebuffer and reads the pixels back as floats.
 * Self-contained on purpose: Playwright serializes this function into the page. The upload mirrors
 * `CompiledDataResource.upload` (RG32F, NEAREST, clamp-to-edge) used by the production
 * `uploadResource` path. Rendering is software SwiftShader (see playwright.config.ts); in sandboxes
 * where headless Chromium exposes no WebGL2, run headed under Xvfb (`--headed`).
 */
function renderInBrowser(args: RenderArgs): RenderResult {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');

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

    const vertexShader = compileShader(
        gl.VERTEX_SHADER,
        '#version 300 es\nlayout(location = 0) in vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }',
    );
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, args.fragmentSource);
    const program = gl.createProgram();

    if (program === null) {
        throw new Error('createProgram failed.');
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program);

        throw new Error(`Program linking failed: ${log}`);
    }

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

    const targetTexture = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, targetTexture);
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
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, targetTexture, 0);

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('RGBA32F framebuffer is incomplete.');
    }

    gl.viewport(0, 0, args.targetWidth, args.targetHeight);
    gl.useProgram(program);

    function setUniforms(): void {
        const sampler = gl.getUniformLocation(program, 'uRefOrbit');

        if (sampler !== null) {
            gl.uniform1i(sampler, 0);
        }

        const resolution = gl.getUniformLocation(program, 'uResolution');

        if (resolution !== null) {
            gl.uniform2f(resolution, args.targetWidth, args.targetHeight);
        }

        const targetResolution = gl.getUniformLocation(program, 'uTargetResolution');

        if (targetResolution !== null) {
            gl.uniform2f(targetResolution, args.targetWidth, args.targetHeight);
        }

        const viewCenter = gl.getUniformLocation(program, 'uViewCenter');

        if (viewCenter !== null) {
            gl.uniform2f(viewCenter, 0, 0);
        }

        const viewZoom = gl.getUniformLocation(program, 'uViewZoom');

        if (viewZoom !== null) {
            gl.uniform1f(viewZoom, args.viewZoom);
        }

        const refLength = gl.getUniformLocation(program, 'uRefLength');

        if (refLength !== null) {
            gl.uniform1i(refLength, args.orbit.length);
        }

        const maxIterations = gl.getUniformLocation(program, 'uMaxIterations');

        if (maxIterations !== null) {
            gl.uniform1i(maxIterations, args.maxIterations);
        }
    }

    setUniforms();

    // Creating the target texture above rebased TEXTURE0 onto it; restore the orbit
    // texture on sampler unit 0 or the draw reads its own attachment (feedback loop).
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, orbitTexture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pixels = new Float32Array(args.targetWidth * args.targetHeight * 4);

    gl.readPixels(0, 0, args.targetWidth, args.targetHeight, gl.RGBA, gl.FLOAT, pixels);
    const error = gl.getError();
    const result: RenderResult = { pixels: [...pixels], error };

    gl.deleteTexture(orbitTexture);
    gl.deleteTexture(targetTexture);
    gl.deleteFramebuffer(framebuffer);
    gl.deleteBuffer(vertexBuffer);
    gl.deleteVertexArray(vertexArray);
    gl.deleteProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    return result;
}

/** Node-side entry point: serializes {@linkcode renderInBrowser} (and its args) into the page. */
function renderShader(page: Page, args: RenderArgs): Promise<RenderResult> {
    return page.evaluate(renderInBrowser, args);
}

/**
 * Test main appended to the exact production shader source: the production `main` is renamed (dead
 * code) and each fragment dumps `ref(n)` for its own index, so the fetch under test is the
 * production indexing code, not a copy of it. The canvas is `length` x 1: fragment x is n.
 */
function buildOrbitFetchShader(productionSource: string): string {
    const renamed = productionSource.replace('void main()', 'void productionMainUnused()');

    if (renamed === productionSource) {
        throw new Error('Production shader has no `void main()` to rename for the fetch dump.');
    }

    return `${renamed}\nvoid main() {\n    fragColor = vec4(ref(int(gl_FragCoord.x)), 7.0, 1.0);\n}\n`;
}

function serializeOrbit(orbit: ReferenceOrbit): OrbitUpload {
    return {
        texels: [...orbit.data],
        width: orbit.width,
        height: orbit.height,
        length: orbit.length,
    };
}

/** Packs the same CPU sequence into rows of the given width, zero-padded past `length`. */
function repackOrbit(orbit: ReferenceOrbit, width: number): OrbitUpload {
    const height = Math.max(1, Math.ceil(orbit.length / width));
    const texels = new Float32Array(width * height * 2);

    texels.set(orbit.data.subarray(0, orbit.length * 2));

    return { texels: [...texels], width, height, length: orbit.length };
}

interface FetchCase {
    readonly label: string;
    readonly fragmentSource: string;
    readonly upload: OrbitUpload;
}

function maskAgreement(a: readonly boolean[], b: readonly boolean[]): number {
    let same = 0;

    for (const [index, value] of a.entries()) {
        if (value === b[index]) {
            same += 1;
        }
    }

    return same / a.length;
}

function fractionTrue(mask: readonly boolean[]): number {
    return mask.filter(Boolean).length / mask.length;
}

/** Independent double-precision escape mask, mirroring the shaders' scene mapping. */
function cpuInteriorMask(size: number): boolean[] {
    const halfScale = size / 2;
    const mask: boolean[] = [];

    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            const sceneX = (x + 0.5 - size / 2) / halfScale;
            const sceneY = (y + 0.5 - size / 2) / halfScale;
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

test.describe('reference-orbit fetch through the production shader (#60)', () => {
    test('fetches every valid orbit index at production and repacked widths', async ({ page }) => {
        await page.goto('/');

        const orbitMandelclaude = computeMandelclaudeOrbit(
            createMandelclaudeAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            FETCH_MAX_ITERATIONS,
        );
        const orbitMandelbroot = computeMandelbrootOrbit(
            createMandelbrootAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            FETCH_MAX_ITERATIONS,
        );

        const cases: FetchCase[] = [
            {
                label: `mandelclaude production width ${orbitMandelclaude.width} (multi-row)`,
                fragmentSource: buildOrbitFetchShader(MANDELCLAUDE_FRAGMENT),
                upload: serializeOrbit(orbitMandelclaude),
            },
            {
                label: 'mandelclaude repacked width 2048 (single row)',
                fragmentSource: buildOrbitFetchShader(MANDELCLAUDE_FRAGMENT),
                upload: repackOrbit(orbitMandelclaude, 2048),
            },
            {
                label: 'mandelclaude repacked width 3 (many rows)',
                fragmentSource: buildOrbitFetchShader(MANDELCLAUDE_FRAGMENT),
                upload: repackOrbit(orbitMandelclaude, 3),
            },
            {
                label: `mandelbroot production width ${orbitMandelbroot.width}`,
                fragmentSource: buildOrbitFetchShader(MANDELBROT_FRAGMENT),
                upload: serializeOrbit(orbitMandelbroot),
            },
            {
                label: 'mandelbroot repacked width 11 (multi-row)',
                fragmentSource: buildOrbitFetchShader(MANDELBROT_FRAGMENT),
                upload: repackOrbit(orbitMandelbroot, 11),
            },
        ];

        for (const fetchCase of cases) {
            const result = await renderShader(page, {
                fragmentSource: fetchCase.fragmentSource,
                orbit: fetchCase.upload,
                targetWidth: fetchCase.upload.length,
                targetHeight: 1,
                viewZoom: INITIAL_ZOOM,
                maxIterations: FETCH_MAX_ITERATIONS,
            });

            expect(result.error, `${fetchCase.label}: unexpected GL error`).toBe(0);

            const mismatchedIndexes: number[] = [];

            for (let n = 0; n < fetchCase.upload.length; n += 1) {
                const gotX = result.pixels[4 * n];
                const gotY = result.pixels[4 * n + 1];
                const expectedX = fetchCase.upload.texels[2 * n];
                const expectedY = fetchCase.upload.texels[2 * n + 1];

                if (
                    gotX === undefined ||
                    gotY === undefined ||
                    expectedX === undefined ||
                    expectedY === undefined ||
                    Math.abs(gotX - expectedX) > 1e-6 ||
                    Math.abs(gotY - expectedY) > 1e-6
                ) {
                    mismatchedIndexes.push(n);
                }
            }

            expect(
                mismatchedIndexes,
                `${fetchCase.label}: shader fetch disagrees with the CPU orbit`,
            ).toEqual([]);
        }
    });

    test('renders the same interior mask as mandelbroot-pertubation at the initial view (A/B)', async ({
        page,
    }) => {
        await page.goto('/');

        const size = 96;
        // Production iteration cap at the initial zoom (maxIterationsForZoom(0.75) = 160).
        const maxIterations = FETCH_MAX_ITERATIONS;
        const orbitMandelclaude = computeMandelclaudeOrbit(
            createMandelclaudeAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            maxIterations,
        );
        const orbitMandelbroot = computeMandelbrootOrbit(
            createMandelbrootAnchor(INITIAL_ANCHOR_X, INITIAL_ANCHOR_Y),
            INITIAL_ZOOM,
            maxIterations,
        );

        const claudeResult = await renderShader(page, {
            fragmentSource: MANDELCLAUDE_FRAGMENT,
            orbit: serializeOrbit(orbitMandelclaude),
            targetWidth: size,
            targetHeight: size,
            viewZoom: INITIAL_ZOOM,
            maxIterations,
        });
        const brootResult = await renderShader(page, {
            fragmentSource: MANDELBROT_FRAGMENT,
            orbit: serializeOrbit(orbitMandelbroot),
            targetWidth: size,
            targetHeight: size,
            viewZoom: INITIAL_ZOOM,
            maxIterations,
        });

        expect(claudeResult.error, 'mandelclaude render: unexpected GL error').toBe(0);
        expect(brootResult.error, 'mandelbroot render: unexpected GL error').toBe(0);

        // mandelclaude writes the -1.0 interior sentinel; mandelbroot its interior colour.
        const claudeMask: boolean[] = [];
        const brootMask: boolean[] = [];

        for (let pixel = 0; pixel < size * size; pixel += 1) {
            const claudeR = claudeResult.pixels[4 * pixel];

            claudeMask.push(claudeR !== undefined && claudeR < 0);
            const brootR = brootResult.pixels[4 * pixel];
            const brootG = brootResult.pixels[4 * pixel + 1];
            const brootB = brootResult.pixels[4 * pixel + 2];

            brootMask.push(
                brootR !== undefined &&
                    brootG !== undefined &&
                    brootB !== undefined &&
                    Math.abs(brootR - 0.04) < 1e-4 &&
                    Math.abs(brootG - 0.05) < 1e-4 &&
                    Math.abs(brootB - 0.08) < 1e-4,
            );
        }

        const cpuMask = cpuInteriorMask(size);

        const agreementAB = maskAgreement(claudeMask, brootMask);
        const agreementClaudeCpu = maskAgreement(claudeMask, cpuMask);
        const agreementBrootCpu = maskAgreement(brootMask, cpuMask);

        console.log(
            `[#60 A/B] size=${size} maxIterations=${maxIterations} ` +
                `interior(claude)=${fractionTrue(claudeMask).toFixed(4)} ` +
                `interior(broot)=${fractionTrue(brootMask).toFixed(4)} ` +
                `interior(cpu)=${fractionTrue(cpuMask).toFixed(4)} ` +
                `agreementAB=${agreementAB.toFixed(4)} ` +
                `claudeVsCpu=${agreementClaudeCpu.toFixed(4)} ` +
                `brootVsCpu=${agreementBrootCpu.toFixed(4)}`,
        );

        for (const [label, mask] of [
            ['mandelclaude', claudeMask],
            ['mandelbroot', brootMask],
            ['cpu', cpuMask],
        ] as const) {
            const fraction = fractionTrue(mask);

            expect(fraction, `${label}: degenerate interior fraction`).toBeGreaterThan(0.05);
            expect(fraction, `${label}: degenerate interior fraction`).toBeLessThan(0.95);
        }

        expect(agreementAB, 'mandelclaude vs mandelbroot interior masks').toBeGreaterThan(0.99);
        expect(agreementClaudeCpu, 'mandelclaude vs CPU interior masks').toBeGreaterThan(0.99);
        expect(agreementBrootCpu, 'mandelbroot vs CPU interior masks').toBeGreaterThan(0.99);
    });
});
