import type {
    PassBlend,
    PassCadence,
    PassDescription,
    PassRead,
    PassTarget,
    PipelineDescription,
    PipelineRuntimeOptions,
    ResourceDescription,
    ResourceWrap,
} from './types.ts';
import type { UniformValue } from './Uniforms.ts';
import { Uniforms } from './Uniforms.ts';

// Fullscreen triangle without a vertex buffer: three vertices cover [-1, 1]^2.
const FULLSCREEN_VERTEX_SHADER = `#version 300 es
void main() {
    vec2 position = vec2(
        float((gl_VertexID & 1) << 2) - 1.0,
        float((gl_VertexID & 2) << 1) - 1.0
    );
    gl_Position = vec4(position, 0.0, 1.0);
}
`;

interface ActiveUniform {
    readonly location: WebGLUniformLocation;
    readonly glType: number;
}

interface SamplerBinding {
    readonly uniform: string;
    readonly unit: number;
}

interface ResourceTexture {
    readonly texture: WebGLTexture;
    readonly framebuffer: WebGLFramebuffer;
}

interface CompiledPass {
    readonly cadence: PassCadence;
    readonly program: CompiledPassProgram;
    readonly reads: readonly PassRead[];
    readonly target: PassTarget;
    readonly blend: PassBlend | undefined;
    readonly samplerBindings: readonly SamplerBinding[];
}

function passReadsTarget(pass: Pick<PassDescription, 'reads' | 'target'>): boolean {
    if (pass.target === 'screen') {
        return false;
    }
    const targetResource = pass.target.resource;
    return (pass.reads ?? []).some((read) => read.resource === targetResource);
}

function assertValidResource(resource: ResourceDescription): void {
    if (resource.id.length === 0) {
        throw new Error('A resource must have a non-empty id.');
    }

    if (
        !Number.isInteger(resource.width) ||
        resource.width <= 0 ||
        !Number.isInteger(resource.height) ||
        resource.height <= 0
    ) {
        throw new Error(`Resource "${resource.id}" must have positive integer width and height.`);
    }
}

function collectResourceIds(resources: readonly ResourceDescription[]): Set<string> {
    const resourceIds = new Set<string>();

    for (const resource of resources) {
        assertValidResource(resource);

        if (resourceIds.has(resource.id)) {
            throw new Error(`Resource "${resource.id}" is declared multiple times.`);
        }

        resourceIds.add(resource.id);
    }

    return resourceIds;
}

function assertUniquePassIds(passes: readonly PassDescription[]): void {
    const passIds = new Set<string>();

    for (const pass of passes) {
        if (pass.id.length === 0) {
            throw new Error('A pass must have a non-empty id.');
        }

        if (passIds.has(pass.id)) {
            throw new Error(`Pass "${pass.id}" is declared multiple times.`);
        }

        passIds.add(pass.id);
    }
}

function assertValidTarget(pass: PassDescription, resourceIds: ReadonlySet<string>): void {
    if (pass.target === 'screen') {
        return;
    }

    if (!resourceIds.has(pass.target.resource)) {
        throw new Error(
            `Pass "${pass.id}" targets an unknown resource: "${pass.target.resource}".`,
        );
    }
}

function assertValidReads(pass: PassDescription, resourceIds: ReadonlySet<string>): void {
    const uniformNames = new Set<string>();

    for (const read of pass.reads ?? []) {
        if (read.uniform.length === 0) {
            throw new Error(`Pass "${pass.id}" declares a read without a uniform name.`);
        }

        if (uniformNames.has(read.uniform)) {
            throw new Error(
                `Pass "${pass.id}" declares multiple reads for uniform "${read.uniform}".`,
            );
        }

        if (!resourceIds.has(read.resource)) {
            throw new Error(`Pass "${pass.id}" reads an unknown resource: "${read.resource}".`);
        }

        uniformNames.add(read.uniform);
    }
}

function assertValidPipelineDescription(description: PipelineDescription): void {
    const resourceIds = collectResourceIds(description.resources ?? []);
    const dataIds = new Set(
        (description.resources ?? []).filter((r) => r.format === 'rg32f').map((r) => r.id),
    );

    assertUniquePassIds(description.passes);

    for (const pass of description.passes) {
        assertValidTarget(pass, resourceIds);
        assertValidReads(pass, resourceIds);

        if (pass.blend !== undefined) {
            if (passReadsTarget(pass)) {
                throw new Error(
                    `Pass "${pass.id}" cannot use blend "${pass.blend}" on a feedback pass that reads its own target.`,
                );
            }
            if (pass.cadence === 'init') {
                throw new Error(
                    `Pass "${pass.id}" cannot use blend "${pass.blend}" with cadence "init".`,
                );
            }
            if (pass.target !== 'screen' && dataIds.has(pass.target.resource)) {
                throw new Error(
                    `Pass "${pass.id}" cannot target data resource "${pass.target.resource}".`,
                );
            }
        }
    }
}

function resolveWrapMode(gl: WebGL2RenderingContext, wrap: ResourceWrap): number {
    return wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
}

function createTexture(gl: WebGL2RenderingContext, description: ResourceDescription): WebGLTexture {
    const texture = gl.createTexture();
    if (!texture) {
        throw new Error(`Failed to create texture for resource "${description.id}".`);
    }

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        description.width,
        description.height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    const wrapMode = resolveWrapMode(gl, description.wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);

    return texture;
}

function createFramebuffer(
    gl: WebGL2RenderingContext,
    texture: WebGLTexture,
    resourceId: string,
): WebGLFramebuffer {
    const framebuffer = gl.createFramebuffer();
    if (!framebuffer) {
        throw new Error(`Failed to create framebuffer for resource "${resourceId}".`);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(framebuffer);
        throw new Error(`Incomplete framebuffer for resource "${resourceId}" (status ${status}).`);
    }

    return framebuffer;
}

function destroyResourceTexture(gl: WebGL2RenderingContext, resource: ResourceTexture): void {
    gl.deleteFramebuffer(resource.framebuffer);
    gl.deleteTexture(resource.texture);
}

function createResourceTexture(
    gl: WebGL2RenderingContext,
    description: ResourceDescription,
): ResourceTexture {
    const texture = createTexture(gl, description);
    try {
        return {
            texture,
            framebuffer: createFramebuffer(gl, texture, description.id),
        };
    } catch (error) {
        gl.deleteTexture(texture);
        throw error;
    }
}

function createTexturePair(
    gl: WebGL2RenderingContext,
    description: ResourceDescription,
): { readonly front: ResourceTexture; readonly back: ResourceTexture } {
    const front = createResourceTexture(gl, description);
    try {
        return { front, back: createResourceTexture(gl, description) };
    } catch (error) {
        destroyResourceTexture(gl, front);
        throw error;
    }
}

/**
 * Ping-pong pair of RGBA8 textures and framebuffers for a pipeline resource. Passes always read
 * from `front` and write to `back` when feeding back into the same resource.
 */
class CompiledResource {
    readonly width: number;
    readonly height: number;
    private readonly gl: WebGL2RenderingContext;
    private front: ResourceTexture;
    private back: ResourceTexture;

    constructor(gl: WebGL2RenderingContext, description: ResourceDescription) {
        this.gl = gl;
        this.width = description.width;
        this.height = description.height;

        const pair = createTexturePair(gl, description);
        this.front = pair.front;
        this.back = pair.back;
    }

    get readingTexture(): WebGLTexture {
        return this.front.texture;
    }

    targetFramebuffer(feedback: boolean): WebGLFramebuffer {
        return feedback ? this.back.framebuffer : this.front.framebuffer;
    }

    swap(): void {
        const previousFront = this.front;
        this.front = this.back;
        this.back = previousFront;
    }

    dispose(): void {
        destroyResourceTexture(this.gl, this.front);
        destroyResourceTexture(this.gl, this.back);
    }
}

/** Texture RG32F en lecture seule, alimentée depuis le CPU. */
class CompiledDataResource {
    private readonly gl: WebGL2RenderingContext;
    private readonly texture: WebGLTexture;

    constructor(gl: WebGL2RenderingContext, description: ResourceDescription) {
        this.gl = gl;
        const texture = gl.createTexture();
        if (!texture) {
            throw new Error(`Failed to create texture for resource "${description.id}".`);
        }
        this.texture = texture;

        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RG32F,
            description.width,
            description.height,
            0,
            gl.RG,
            gl.FLOAT,
            null,
        );
        // NEAREST obligatoire : le filtrage linéaire des floats 32 bits n'est pas garanti.
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const wrapMode = resolveWrapMode(gl, description.wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);
    }

    get readingTexture(): WebGLTexture {
        return this.texture;
    }

    /** Réalloue la texture à la taille demandée ; `data` contient width × height × 2 floats. */
    upload(data: Float32Array, width: number, height: number): void {
        if (data.length !== width * height * 2) {
            throw new Error(
                `Data length ${data.length} does not match ${width}×${height} RG texels.`,
            );
        }
        const { gl } = this;
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, width, height, 0, gl.RG, gl.FLOAT, data);
    }

    dispose(): void {
        this.gl.deleteTexture(this.texture);
    }
}

function compileShader(
    gl: WebGL2RenderingContext,
    shaderType: number,
    source: string,
    passId: string,
): WebGLShader {
    const shader = gl.createShader(shaderType);
    if (!shader) {
        throw new Error(`Failed to create shader for pass "${passId}".`);
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) ?? 'unknown error';
        gl.deleteShader(shader);
        throw new Error(`Shader compilation failed (${passId}): ${log}`);
    }

    return shader;
}

function linkProgram(
    gl: WebGL2RenderingContext,
    vertexShader: WebGLShader,
    fragmentShader: WebGLShader,
    passId: string,
): WebGLProgram {
    const program = gl.createProgram();
    if (!program) {
        throw new Error(`Failed to create WebGL program for pass "${passId}".`);
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program) ?? 'unknown error';
        gl.deleteProgram(program);
        throw new Error(`Program linking failed (${passId}): ${log}`);
    }

    return program;
}

function collectActiveUniforms(
    gl: WebGL2RenderingContext,
    program: WebGLProgram,
): Map<string, ActiveUniform> {
    const activeUniforms = new Map<string, ActiveUniform>();
    const countValue = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    const uniformCount = typeof countValue === 'number' ? countValue : 0;

    for (let index = 0; index < uniformCount; index += 1) {
        const info = gl.getActiveUniform(program, index);
        if (!info) {
            continue;
        }
        const location = gl.getUniformLocation(program, info.name);
        if (!location) {
            continue;
        }
        activeUniforms.set(info.name, {
            location,
            glType: info.type,
        });
    }

    return activeUniforms;
}

function isIntegerGlType(gl: WebGL2RenderingContext, glType: number): boolean {
    return (
        glType === gl.INT ||
        glType === gl.INT_VEC2 ||
        glType === gl.INT_VEC3 ||
        glType === gl.INT_VEC4 ||
        glType === gl.BOOL
    );
}

function uploadUniformValue(
    gl: WebGL2RenderingContext,
    uniform: ActiveUniform,
    value: UniformValue,
): void {
    const { location, glType } = uniform;
    const isInteger = isIntegerGlType(gl, glType);

    if (typeof value === 'number') {
        if (isInteger) {
            gl.uniform1i(location, Math.trunc(value));
        } else {
            gl.uniform1f(location, value);
        }
        return;
    }

    switch (value.length) {
        case 2: {
            if (isInteger) {
                gl.uniform2i(location, Math.trunc(value[0]), Math.trunc(value[1]));
            } else {
                gl.uniform2f(location, value[0], value[1]);
            }
            break;
        }
        case 3: {
            if (isInteger) {
                gl.uniform3i(
                    location,
                    Math.trunc(value[0]),
                    Math.trunc(value[1]),
                    Math.trunc(value[2]),
                );
            } else {
                gl.uniform3f(location, value[0], value[1], value[2]);
            }
            break;
        }
        case 4: {
            if (isInteger) {
                gl.uniform4i(
                    location,
                    Math.trunc(value[0]),
                    Math.trunc(value[1]),
                    Math.trunc(value[2]),
                    Math.trunc(value[3]),
                );
            } else {
                gl.uniform4f(location, value[0], value[1], value[2], value[3]);
            }
            break;
        }
    }
}

class CompiledPassProgram {
    private readonly gl: WebGL2RenderingContext;
    private readonly program: WebGLProgram;
    private readonly activeUniforms: Map<string, ActiveUniform>;

    constructor(gl: WebGL2RenderingContext, passId: string, fragmentShaderSource: string) {
        this.gl = gl;

        const vertexShader = compileShader(gl, gl.VERTEX_SHADER, FULLSCREEN_VERTEX_SHADER, passId);
        let fragmentShader: WebGLShader | null = null;

        try {
            fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource, passId);
            this.program = linkProgram(gl, vertexShader, fragmentShader, passId);
        } finally {
            gl.deleteShader(vertexShader);
            if (fragmentShader) {
                gl.deleteShader(fragmentShader);
            }
        }

        this.activeUniforms = collectActiveUniforms(gl, this.program);
    }

    draw(
        uniforms: Uniforms,
        environment: Record<string, UniformValue>,
        samplerBindings: readonly SamplerBinding[],
    ): void {
        this.gl.useProgram(this.program);

        for (const [name, value] of uniforms.entries()) {
            const target = this.activeUniforms.get(name);
            if (target) {
                uploadUniformValue(this.gl, target, value);
            }
        }

        for (const [name, value] of Object.entries(environment)) {
            const target = this.activeUniforms.get(name);
            if (target) {
                uploadUniformValue(this.gl, target, value);
            }
        }

        for (const binding of samplerBindings) {
            const target = this.activeUniforms.get(binding.uniform);
            if (target) {
                this.gl.uniform1i(target.location, binding.unit);
            }
        }

        this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    }

    dispose(): void {
        this.gl.deleteProgram(this.program);
    }
}

function createVertexArray(gl: WebGL2RenderingContext): WebGLVertexArrayObject {
    const vertexArray = gl.createVertexArray();
    if (!vertexArray) {
        throw new Error('Failed to create WebGL2 VertexArrayObject.');
    }
    return vertexArray;
}

/**
 * Executes a `PipelineDescription` on a WebGL2 context while enforcing pass order, cadence (`init`,
 * `tick`, `frame`), texture-unit bindings, and ping-pong feedback swaps.
 */
export class PipelineRuntime {
    readonly uniforms: Uniforms;
    private readonly gl: WebGL2RenderingContext;
    private readonly vertexArray: WebGLVertexArrayObject;
    private readonly passes: CompiledPass[] = [];
    private readonly resources = new Map<string, CompiledResource | CompiledDataResource>();
    private readonly onInvalidate: (() => void) | undefined;
    private readonly unsubscribeUniforms: () => void;
    private needsInit = true;
    private disposed = false;

    constructor(options: PipelineRuntimeOptions) {
        assertValidPipelineDescription(options.description);

        this.gl = options.gl;
        this.uniforms = options.uniforms ?? new Uniforms();
        this.onInvalidate = options.onInvalidate;
        this.vertexArray = createVertexArray(this.gl);

        try {
            this.compileResources(options.description.resources ?? []);
            this.compilePasses(options.description.passes);
        } catch (error) {
            this.releaseGpuResources();
            throw error;
        }

        this.unsubscribeUniforms = this.uniforms.onChange(() => {
            this.onInvalidate?.();
        });
    }

    get isDisposed(): boolean {
        return this.disposed;
    }

    /** Re-arms `init` passes for the next frame and requests a render. */
    reset(): void {
        if (this.disposed) {
            return;
        }
        this.needsInit = true;
        this.onInvalidate?.();
    }

    render(ticksDue: number, environment: Record<string, UniformValue> = {}): void {
        if (this.disposed) {
            return;
        }

        for (const name of Object.keys(environment)) {
            if (this.uniforms.get(name) !== undefined) {
                throw new Error(
                    `Uniform "${name}" is both in the Uniforms store and in the frame environment. ` +
                        'Frame values must come from frameUniforms, not from Uniforms.',
                );
            }
        }

        this.gl.bindVertexArray(this.vertexArray);

        if (this.needsInit) {
            this.executeInitPasses(environment);
            this.needsInit = false;
        }

        this.executeFrameAndTickPasses(ticksDue, environment);

        this.gl.bindVertexArray(null);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
        this.gl.disable(this.gl.BLEND);
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        const errors: Error[] = [];
        for (const step of [this.unsubscribeUniforms, () => this.releaseGpuResources()]) {
            try {
                step();
            } catch (error) {
                errors.push(error instanceof Error ? error : new Error(String(error)));
            }
        }
        if (errors.length > 0) {
            throw new AggregateError(errors, 'PipelineRuntime disposal failed.');
        }
    }

    uploadResource(id: string, data: Float32Array, width: number, height: number): void {
        if (this.disposed) {
            return;
        }
        const resource = this.resources.get(id);
        if (!(resource instanceof CompiledDataResource)) {
            throw new Error(`Resource "${id}" is not a data resource.`);
        }
        resource.upload(data, width, height);
        this.onInvalidate?.();
    }

    private compileResources(resources: readonly ResourceDescription[]): void {
        for (const resource of resources) {
            this.resources.set(
                resource.id,
                resource.format === 'rg32f'
                    ? new CompiledDataResource(this.gl, resource)
                    : new CompiledResource(this.gl, resource),
            );
        }
    }

    private compilePasses(passes: readonly PassDescription[]): void {
        const maxTextureUnitsParam = this.gl.getParameter(this.gl.MAX_TEXTURE_IMAGE_UNITS);
        const maxTextureUnits =
            typeof maxTextureUnitsParam === 'number' && maxTextureUnitsParam > 0
                ? maxTextureUnitsParam
                : Infinity;

        for (const pass of passes) {
            const reads = pass.reads ?? [];
            if (reads.length > maxTextureUnits) {
                throw new Error(
                    `Pass "${pass.id}" reads ${reads.length} textures, exceeding MAX_TEXTURE_IMAGE_UNITS (${maxTextureUnits}).`,
                );
            }

            this.passes.push({
                cadence: pass.cadence,
                program: new CompiledPassProgram(this.gl, pass.id, pass.fragmentShader),
                reads,
                target: pass.target,
                blend: pass.blend,
                samplerBindings: reads.map((read, unit) => ({ uniform: read.uniform, unit })),
            });
        }
    }

    private executeInitPasses(environment: Record<string, UniformValue>): void {
        for (const pass of this.passes) {
            if (pass.cadence === 'init') {
                this.executePass(pass, environment);
            }
        }
    }

    private executeFrameAndTickPasses(
        ticksDue: number,
        environment: Record<string, UniformValue>,
    ): void {
        for (const pass of this.passes) {
            if (pass.cadence === 'frame') {
                this.executePass(pass, environment);
            } else if (pass.cadence === 'tick') {
                for (let tick = 0; tick < ticksDue; tick += 1) {
                    this.executePass(pass, environment);
                }
            }
        }
    }

    private executePass(pass: CompiledPass, environment: Record<string, UniformValue>): void {
        const feedback = passReadsTarget(pass);

        this.bindTarget(pass.target, feedback);
        this.bindReadTextures(pass.reads);
        this.applyBlendState(pass.blend);
        pass.program.draw(this.uniforms, environment, pass.samplerBindings);
        this.swapFeedback(pass.target, feedback);
    }

    private applyBlendState(blend: PassBlend | undefined): void {
        if (blend === 'alpha') {
            this.gl.enable(this.gl.BLEND);
            this.gl.blendFuncSeparate(
                this.gl.SRC_ALPHA,
                this.gl.ONE_MINUS_SRC_ALPHA,
                this.gl.ONE,
                this.gl.ONE_MINUS_SRC_ALPHA,
            );
            return;
        }
        this.gl.disable(this.gl.BLEND);
    }

    private bindTarget(target: PassTarget, feedback: boolean): void {
        if (target === 'screen') {
            this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
            this.gl.viewport(0, 0, this.gl.drawingBufferWidth, this.gl.drawingBufferHeight);
            return;
        }

        const resource = this.requireResource(target.resource);
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, resource.targetFramebuffer(feedback));
        this.gl.viewport(0, 0, resource.width, resource.height);
    }

    private bindReadTextures(reads: readonly PassRead[]): void {
        for (const [unit, read] of reads.entries()) {
            const resource = this.requireReadableResource(read.resource);
            this.gl.activeTexture(this.gl.TEXTURE0 + unit);
            this.gl.bindTexture(this.gl.TEXTURE_2D, resource.readingTexture);
        }
    }

    private swapFeedback(target: PassTarget, feedback: boolean): void {
        if (target === 'screen' || !feedback) {
            return;
        }
        this.requireResource(target.resource).swap();
    }

    private requireResource(id: string): CompiledResource {
        const resource = this.resources.get(id);
        if (!(resource instanceof CompiledResource)) {
            throw new Error(`Unknown or non-targetable resource: "${id}".`);
        }
        return resource;
    }

    private requireReadableResource(id: string): CompiledResource | CompiledDataResource {
        const resource = this.resources.get(id);
        if (!resource) {
            throw new Error(`Unknown resource: "${id}".`);
        }
        return resource;
    }

    private releaseGpuResources(): void {
        for (const pass of this.passes) {
            pass.program.dispose();
        }
        this.passes.length = 0;

        for (const resource of this.resources.values()) {
            resource.dispose();
        }
        this.resources.clear();

        this.gl.deleteVertexArray(this.vertexArray);
    }
}
