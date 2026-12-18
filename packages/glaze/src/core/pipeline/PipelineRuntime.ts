import type {
    PassBlend,
    PassCadence,
    PassDescription,
    PassPointsDraw,
    PassRead,
    PassTarget,
    PipelineDescription,
    PipelineRuntimeOptions,
    ResourceDescription,
    ResourceFilter,
    ResourceFormat,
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

interface UniformShape {
    readonly arity: 1 | 2 | 3 | 4;
    readonly isInteger: boolean;
    readonly isSampler: boolean;
}

interface ActiveUniform extends UniformShape {
    readonly location: WebGLUniformLocation;
    readonly glType: number;
}

const ENGINE_BUILT_IN_UNIFORM_NAMES: Record<string, true> = {
    uResolution: true,
    uTargetResolution: true,
    uTime: true,
    uFrameDelta: true,
    uFrame: true,
    uViewCenter: true,
    uViewZoom: true,
    uPointerPosition: true,
    uPointerPreviousPosition: true,
    uPointerPressed: true,
    uPointerPresent: true,
};

function numericParameter(value: unknown): number | undefined {
    return typeof value === 'number' ? value : undefined;
}

function getArity(value: UniformValue): number {
    if (typeof value === 'number') {
        return 1;
    }

    if (Array.isArray(value)) {
        return value.length;
    }

    return 0;
}

function assertUniformValue(
    passId: string,
    name: string,
    arity: 1 | 2 | 3 | 4,
    value: UniformValue,
): void {
    const actualArity = getArity(value);

    if (actualArity !== arity) {
        throw new Error(
            `Uniform "${name}" in pass "${passId}" has arity ${arity}, but received ${actualArity || 'an unsupported value'}.`,
        );
    }

    const components = typeof value === 'number' ? [value] : value;

    for (const component of components) {
        if (typeof component !== 'number' || !Number.isFinite(component)) {
            throw new Error(
                `Uniform "${name}" in pass "${passId}" requires finite numeric components.`,
            );
        }
    }
}

function assertStoreUniformValues(
    passes: readonly CompiledPass[],
    uniforms: Uniforms,
    samplerNames: ReadonlySet<string>,
): void {
    for (const [name, value] of uniforms.entries()) {
        if (ENGINE_BUILT_IN_UNIFORM_NAMES[name] === true) {
            throw new Error(`Uniform "${name}" is a reserved built-in and cannot be stored.`);
        }

        if (samplerNames.has(name)) {
            throw new Error(`Uniform "${name}" is a pass sampler and cannot be stored.`);
        }

        for (const pass of passes) {
            const active = pass.program.activeUniforms.get(name);

            if (active && !active.isSampler) {
                assertUniformValue(pass.program.passId, name, active.arity, value);
            }
        }
    }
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
    readonly draw: PassPointsDraw | undefined;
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

/** Per-format GPU recipe: storage enums, resource kind, and accepted filters. */
interface ResourceFormatDescriptor {
    readonly internalFormat: (gl: WebGL2RenderingContext) => number;
    readonly uploadFormat: (gl: WebGL2RenderingContext) => number;
    readonly uploadType: (gl: WebGL2RenderingContext) => number;
    /** `render-target` gets a ping-pong framebuffer pair; `data-resource` a CPU-uploaded texture. */
    readonly kind: 'render-target' | 'data-resource';
    readonly filters: readonly ResourceFilter[];
    /** Whether rendering into this format requires the `EXT_color_buffer_float` extension. */
    readonly requiresColorBufferFloatExtension: boolean;
}

const RESOURCE_FORMAT_ENTRIES = {
    rgba8: {
        internalFormat: (gl) => gl.RGBA8,
        uploadFormat: (gl) => gl.RGBA,
        uploadType: (gl) => gl.UNSIGNED_BYTE,
        kind: 'render-target',
        filters: ['nearest', 'linear'],
        requiresColorBufferFloatExtension: false,
    },
    rgba16f: {
        internalFormat: (gl) => gl.RGBA16F,
        uploadFormat: (gl) => gl.RGBA,
        uploadType: (gl) => gl.FLOAT,
        kind: 'render-target',
        filters: ['nearest', 'linear'],
        requiresColorBufferFloatExtension: true,
    },
    rgba32f: {
        internalFormat: (gl) => gl.RGBA32F,
        uploadFormat: (gl) => gl.RGBA,
        uploadType: (gl) => gl.FLOAT,
        kind: 'render-target',
        // 32-bit float filtering is not guaranteed, so RGBA32F stays nearest-only like RG32F.
        filters: ['nearest'],
        requiresColorBufferFloatExtension: true,
    },
    rg32f: {
        internalFormat: (gl) => gl.RG32F,
        uploadFormat: (gl) => gl.RG,
        uploadType: (gl) => gl.FLOAT,
        kind: 'data-resource',
        // 32-bit float filtering is not guaranteed, so RG32F stays nearest-only.
        filters: ['nearest'],
        requiresColorBufferFloatExtension: false,
    },
} satisfies Record<ResourceFormat, ResourceFormatDescriptor>;

const RESOURCE_FORMAT_REGISTRY = new Map<string, ResourceFormatDescriptor>(
    Object.entries(RESOURCE_FORMAT_ENTRIES),
);

const DEFAULT_RESOURCE_FORMAT: ResourceFormat = 'rgba8';

const RESOURCE_FILTERS: Record<string, true> = { nearest: true, linear: true };
const RESOURCE_WRAPS: Record<string, true> = { repeat: true, clamp: true };

function getResourceFormat(format: string): ResourceFormatDescriptor | undefined {
    return RESOURCE_FORMAT_REGISTRY.get(format);
}

function assertColorBufferFloatSupported(
    gl: WebGL2RenderingContext,
    resources: readonly ResourceDescription[],
): void {
    const extensionRequiringResource = resources.find(
        (resource) =>
            getResourceFormat(resource.format ?? DEFAULT_RESOURCE_FORMAT)
                ?.requiresColorBufferFloatExtension === true,
    );

    if (extensionRequiringResource === undefined) {
        return;
    }

    if (
        typeof gl.getExtension !== 'function' ||
        gl.getExtension('EXT_color_buffer_float') === null
    ) {
        const format = extensionRequiringResource.format ?? DEFAULT_RESOURCE_FORMAT;

        throw new Error(
            `Resource "${extensionRequiringResource.id}" has format ${format.toUpperCase()}, which requires ` +
                'the EXT_color_buffer_float extension to render into a float framebuffer; ' +
                'the extension is unavailable on this WebGL2 context.',
        );
    }
}

function assertFloatBlendSupported(
    gl: WebGL2RenderingContext,
    resources: readonly ResourceDescription[],
    passes: readonly PassDescription[],
): void {
    const rgba32fResourceIds = new Set(
        resources
            .filter((resource) => (resource.format ?? DEFAULT_RESOURCE_FORMAT) === 'rgba32f')
            .map((resource) => resource.id),
    );
    const floatBlendPass = passes.find(
        (pass) =>
            pass.blend !== undefined &&
            pass.target !== 'screen' &&
            rgba32fResourceIds.has(pass.target.resource),
    );

    if (floatBlendPass === undefined) {
        return;
    }

    if (typeof gl.getExtension !== 'function' || gl.getExtension('EXT_float_blend') === null) {
        throw new Error(
            `Pass "${floatBlendPass.id}" uses blend "${floatBlendPass.blend}" on an RGBA32F target, which requires ` +
                'the EXT_float_blend extension; the extension is unavailable on this WebGL2 context.',
        );
    }
}

function assertValidResource(resource: ResourceDescription): void {
    if (resource.id.length === 0) {
        throw new Error('A resource must have a non-empty id.');
    }

    const format = resource.format ?? DEFAULT_RESOURCE_FORMAT;
    const descriptor = getResourceFormat(format);

    if (descriptor === undefined) {
        throw new Error(`Resource "${resource.id}" has an unknown format: "${format}".`);
    }

    if (resource.filter !== undefined && RESOURCE_FILTERS[resource.filter] !== true) {
        throw new Error(`Resource "${resource.id}" has an unknown filter: "${resource.filter}".`);
    }

    if (RESOURCE_WRAPS[resource.wrap] !== true) {
        throw new Error(`Resource "${resource.id}" has an unknown wrap: "${resource.wrap}".`);
    }

    const filter = resource.filter ?? 'nearest';

    if (!descriptor.filters.includes(filter)) {
        throw new Error(
            `Resource "${resource.id}" is ${format.toUpperCase()} and stays ${descriptor.filters.join('/')}-only; ${filter} filtering is rejected.`,
        );
    }

    if ('canvasMatched' in resource && resource.canvasMatched === true) {
        if ('width' in resource || 'height' in resource) {
            throw new Error(
                `Resource "${resource.id}" is canvas-matched and must not declare width/height.`,
            );
        }

        if (descriptor.kind !== 'render-target') {
            const renderTargetFormats = [...RESOURCE_FORMAT_REGISTRY]
                .filter(([, entry]) => entry.kind === 'render-target')
                .map(([formatName]) => formatName.toUpperCase())
                .join(', ');

            throw new Error(
                `Resource "${resource.id}" is canvas-matched and must use a render-target format (${renderTargetFormats}), not "${format.toUpperCase()}".`,
            );
        }

        return;
    }

    if (
        typeof resource.width !== 'number' ||
        !Number.isInteger(resource.width) ||
        resource.width <= 0 ||
        typeof resource.height !== 'number' ||
        !Number.isInteger(resource.height) ||
        resource.height <= 0
    ) {
        throw new Error(`Resource "${resource.id}" must have positive integer width and height.`);
    }
}

/** Resource with concrete texel dimensions, canvas-matched sizes taken from the drawing buffer. */
interface ResolvedResourceDescription {
    readonly id: string;
    readonly width: number;
    readonly height: number;
    readonly wrap: ResourceWrap;
    readonly filter: ResourceFilter;
    readonly format: ResourceFormatDescriptor;
    readonly canvasMatched: boolean;
}

function resolveResourceDescription(
    gl: WebGL2RenderingContext,
    resource: ResourceDescription,
): ResolvedResourceDescription {
    const format = resource.format ?? DEFAULT_RESOURCE_FORMAT;
    const descriptor = getResourceFormat(format);

    if (descriptor === undefined) {
        throw new Error(`Resource "${resource.id}" has an unknown format: "${format}".`);
    }

    const shared = {
        id: resource.id,
        wrap: resource.wrap,
        filter: resource.filter ?? ('nearest' as const),
        format: descriptor,
    };

    if ('canvasMatched' in resource && resource.canvasMatched === true) {
        const width = gl.drawingBufferWidth;
        const height = gl.drawingBufferHeight;

        if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
            throw new Error(
                `Canvas-matched resource "${resource.id}" requires a positive drawing buffer, got ${width}x${height}.`,
            );
        }

        return { ...shared, width, height, canvasMatched: true };
    }

    return { ...shared, width: resource.width, height: resource.height, canvasMatched: false };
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

function assertValidDraw(pass: PassDescription, resourceIds: ReadonlySet<string>): void {
    if (pass.draw === undefined) {
        return;
    }

    if (pass.draw.mode !== 'points') {
        throw new Error(`Pass "${pass.id}" declares an unknown draw mode.`);
    }

    if (!resourceIds.has(pass.draw.source)) {
        throw new Error(
            `Pass "${pass.id}" draws points from an unknown resource: "${pass.draw.source}".`,
        );
    }
}

function assertValidPipelineDescription(description: PipelineDescription): void {
    const resourceIds = collectResourceIds(description.resources ?? []);
    const dataIds = new Set(
        (description.resources ?? [])
            .filter(
                (resource) =>
                    getResourceFormat(resource.format ?? DEFAULT_RESOURCE_FORMAT)?.kind ===
                    'data-resource',
            )
            .map((resource) => resource.id),
    );

    assertUniquePassIds(description.passes);

    for (const pass of description.passes) {
        assertValidTarget(pass, resourceIds);
        assertValidReads(pass, resourceIds);
        assertValidDraw(pass, resourceIds);

        if (pass.target !== 'screen' && dataIds.has(pass.target.resource)) {
            throw new Error(
                `Pass "${pass.id}" cannot target data resource "${pass.target.resource}".`,
            );
        }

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
        }
    }
}

function resolveWrapMode(gl: WebGL2RenderingContext, wrap: ResourceWrap): number {
    return wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
}

function createTexture(
    gl: WebGL2RenderingContext,
    description: ResolvedResourceDescription,
): WebGLTexture {
    const { format } = description;
    const texture = gl.createTexture();

    if (!texture) {
        throw new Error(`Failed to create texture for resource "${description.id}".`);
    }

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        format.internalFormat(gl),
        description.width,
        description.height,
        0,
        format.uploadFormat(gl),
        format.uploadType(gl),
        null,
    );
    const filterMode = description.filter === 'linear' ? gl.LINEAR : gl.NEAREST;

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterMode);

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
    description: ResolvedResourceDescription,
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
    description: ResolvedResourceDescription,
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
 * Ping-pong pair of render-target textures and framebuffers for a pipeline resource. Passes always
 * read from `front` and write to `back` when feeding back into the same resource.
 */
class CompiledResource {
    width: number;
    height: number;
    readonly canvasMatched: boolean;
    private readonly description: ResolvedResourceDescription;
    private readonly gl: WebGL2RenderingContext;
    private front: ResourceTexture;
    private back: ResourceTexture;

    constructor(gl: WebGL2RenderingContext, description: ResolvedResourceDescription) {
        this.description = description;
        this.canvasMatched = description.canvasMatched;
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

    /** Allocates the replacement pair before destroying the old one; content is not preserved. */
    resize(width: number, height: number): void {
        const nextDescription = { ...this.description, width, height };
        const pair = createTexturePair(this.gl, nextDescription);

        destroyResourceTexture(this.gl, this.front);
        destroyResourceTexture(this.gl, this.back);
        this.front = pair.front;
        this.back = pair.back;
        this.width = width;
        this.height = height;
    }

    dispose(): void {
        destroyResourceTexture(this.gl, this.front);
        destroyResourceTexture(this.gl, this.back);
    }
}

/** Single CPU-uploaded data texture, sampler-readable only. */
class CompiledDataResource {
    width: number;
    height: number;
    private readonly gl: WebGL2RenderingContext;
    private readonly texture: WebGLTexture;
    private readonly format: ResourceFormatDescriptor;
    /** Retained CPU copy of the last upload; `rebuild()` re-uploads it after a context restore. */
    private data: Float32Array | null = null;

    constructor(gl: WebGL2RenderingContext, description: ResolvedResourceDescription) {
        this.gl = gl;
        this.format = description.format;
        this.width = description.width;
        this.height = description.height;
        this.texture = createTexture(gl, description);
    }

    get readingTexture(): WebGLTexture {
        return this.texture;
    }

    /** Reallocates the texture at the requested size; `data` holds width × height × 2 floats. */
    upload(data: Float32Array, width: number, height: number): void {
        if (data.length !== width * height * 2) {
            throw new Error(
                `Data length ${data.length} does not match ${width}×${height} RG texels.`,
            );
        }

        this.width = width;
        this.height = height;
        // Last upload wins: the retained copy feeds `rebuild()` after a context restore (C3).
        this.data = new Float32Array(data);
        this.uploadPixels(data);
    }

    /**
     * Takes over the retained CPU copy of the previous generation's texture (`rebuild()` swap). The
     * copy is re-uploaded lazily: on a freshly restored context the first upload is the retained
     * data, so a separate re-upload pass is unnecessary.
     */
    adoptRetained(previous: CompiledDataResource | undefined): void {
        this.data = previous?.data ?? null;

        if (this.data !== null) {
            this.uploadPixels(this.data);
        }
    }

    private uploadPixels(data: Float32Array): void {
        const { gl } = this;

        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            this.format.internalFormat(gl),
            this.width,
            this.height,
            0,
            this.format.uploadFormat(gl),
            this.format.uploadType(gl),
            data,
        );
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

function uniformShapeOfType(gl: WebGL2RenderingContext, glType: number): UniformShape | undefined {
    switch (glType) {
        case gl.FLOAT: {
            return { arity: 1, isInteger: false, isSampler: false };
        }

        case gl.FLOAT_VEC2: {
            return { arity: 2, isInteger: false, isSampler: false };
        }

        case gl.FLOAT_VEC3: {
            return { arity: 3, isInteger: false, isSampler: false };
        }

        case gl.FLOAT_VEC4: {
            return { arity: 4, isInteger: false, isSampler: false };
        }

        case gl.INT: {
            return { arity: 1, isInteger: true, isSampler: false };
        }

        case gl.INT_VEC2: {
            return { arity: 2, isInteger: true, isSampler: false };
        }

        case gl.INT_VEC3: {
            return { arity: 3, isInteger: true, isSampler: false };
        }

        case gl.INT_VEC4: {
            return { arity: 4, isInteger: true, isSampler: false };
        }

        case gl.BOOL: {
            return { arity: 1, isInteger: true, isSampler: false };
        }

        case gl.BOOL_VEC2: {
            return { arity: 2, isInteger: true, isSampler: false };
        }

        case gl.BOOL_VEC3: {
            return { arity: 3, isInteger: true, isSampler: false };
        }

        case gl.BOOL_VEC4: {
            return { arity: 4, isInteger: true, isSampler: false };
        }

        case gl.SAMPLER_2D: {
            return { arity: 1, isInteger: true, isSampler: true };
        }

        default: {
            return undefined;
        }
    }
}

function collectActiveUniforms(
    gl: WebGL2RenderingContext,
    program: WebGLProgram,
    passId: string,
): Map<string, ActiveUniform> {
    const activeUniforms = new Map<string, ActiveUniform>();
    const uniformCount = numericParameter(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)) ?? 0;

    for (let index = 0; index < uniformCount; index += 1) {
        const info = gl.getActiveUniform(program, index);

        if (!info) {
            continue;
        }

        const isArray = info.size !== 1 || info.name.endsWith('[0]');
        const shape = isArray ? undefined : uniformShapeOfType(gl, info.type);

        if (!shape) {
            throw new Error(
                `Pass "${passId}" has unsupported active uniform "${info.name}" (type 0x${info.type.toString(16)}, size ${info.size}).`,
            );
        }

        const location = gl.getUniformLocation(program, info.name);

        if (!location) {
            continue;
        }

        activeUniforms.set(info.name, {
            location,
            glType: info.type,
            ...shape,
        });
    }

    return activeUniforms;
}

function uploadUniformValue(
    gl: WebGL2RenderingContext,
    uniform: ActiveUniform,
    value: UniformValue,
): void {
    const { location, isInteger } = uniform;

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
    readonly passId: string;
    readonly activeUniforms: Map<string, ActiveUniform>;
    private readonly gl: WebGL2RenderingContext;
    private readonly program: WebGLProgram;

    constructor(
        gl: WebGL2RenderingContext,
        passId: string,
        fragmentShaderSource: string,
        vertexShaderSource: string = FULLSCREEN_VERTEX_SHADER,
    ) {
        this.passId = passId;
        this.gl = gl;

        const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexShaderSource, passId);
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

        try {
            this.activeUniforms = collectActiveUniforms(gl, this.program, passId);
        } catch (error) {
            gl.deleteProgram(this.program);
            throw error;
        }
    }

    draw(
        values: ReadonlyMap<string, UniformValue>,
        samplerBindings: readonly SamplerBinding[],
        mode: 'triangles' | 'points',
        count: number,
    ): void {
        this.gl.useProgram(this.program);

        for (const [name, value] of values) {
            const target = this.activeUniforms.get(name);

            if (target && !target.isSampler) {
                uploadUniformValue(this.gl, target, value);
            }
        }

        for (const binding of samplerBindings) {
            const target = this.activeUniforms.get(binding.uniform);

            if (target) {
                this.gl.uniform1i(target.location, binding.unit);
            }
        }

        this.gl.drawArrays(mode === 'points' ? this.gl.POINTS : this.gl.TRIANGLES, 0, count);
    }

    dispose(): void {
        this.gl.deleteProgram(this.program);
    }
}

function assertExactSamplerReads(pass: PassDescription, program: CompiledPassProgram): void {
    const reads = pass.reads ?? [];
    const readNames = new Set<string>();

    for (const read of reads) {
        const active = program.activeUniforms.get(read.uniform);

        if (!active || !active.isSampler) {
            throw new Error(
                `Pass "${pass.id}" read "${read.uniform}" is not an active sampler2D uniform.`,
            );
        }

        readNames.add(read.uniform);
    }

    for (const [name, active] of program.activeUniforms) {
        if (active.isSampler && !readNames.has(name)) {
            throw new Error(
                `Pass "${pass.id}" active sampler2D "${name}" must occur exactly once in reads.`,
            );
        }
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
    /** `undefined` only while construction has not reached the VAO creation yet. */
    private vertexArray: WebGLVertexArrayObject | undefined;
    private readonly passes: CompiledPass[] = [];
    private readonly resources = new Map<string, CompiledResource | CompiledDataResource>();
    private readonly description: PipelineDescription;
    private readonly onInvalidate: (() => void) | undefined;
    private readonly unsubscribeUniforms: () => void;
    private needsInit = true;
    private disposed = false;

    constructor(options: PipelineRuntimeOptions) {
        assertValidPipelineDescription(options.description);

        this.gl = options.gl;
        this.description = options.description;
        this.uniforms = options.uniforms ?? new Uniforms();
        this.onInvalidate = options.onInvalidate;

        try {
            this.compileGpuResources();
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

    /**
     * Re-executes the constructor's compile path in place after a context restore (I1): real GLSL
     * recompilation, fresh VAO/textures/framebuffers, canvas-matched resources resolved against the
     * current drawing buffer, retained CPU copies of data resources re-uploaded (last wins, C3),
     * and init passes re-armed (Reseed, C4). The `uniforms.onChange` subscription is kept. A failed
     * rebuild releases everything it allocated; on a restored context the previous generation was
     * already invalid, so the caller turns the error into a `'context-loss'` fault.
     */
    rebuild(): void {
        if (this.disposed) {
            return;
        }

        const previousVertexArray = this.vertexArray;
        const previousPasses = this.passes.splice(0);
        // Both generations are built in description order, so positions align with ids. The
        // previous generation's data resources carry the retained CPU copies (C3).
        const descriptionResources = this.description.resources ?? [];
        const previousResources = [...this.resources.values()];
        const previousDataResources = new Map<string, CompiledDataResource>();

        for (const [index, resource] of previousResources.entries()) {
            if (resource instanceof CompiledDataResource) {
                const id = descriptionResources[index]?.id;

                if (id !== undefined) {
                    previousDataResources.set(id, resource);
                }
            }
        }

        this.resources.clear();

        try {
            this.compileGpuResources(previousDataResources);
        } catch (error) {
            // The rebuild released its own partial state; drop the dead previous generation too.
            for (const pass of previousPasses) {
                pass.program.dispose();
            }

            for (const resource of previousResources) {
                resource.dispose();
            }

            if (previousVertexArray !== undefined) {
                this.gl.deleteVertexArray(previousVertexArray);
            }

            throw error;
        }

        for (const pass of previousPasses) {
            pass.program.dispose();
        }

        for (const resource of previousResources) {
            resource.dispose();
        }

        if (previousVertexArray !== undefined) {
            this.gl.deleteVertexArray(previousVertexArray);
        }

        this.needsInit = true;
        this.onInvalidate?.();
    }

    /**
     * The constructor compile path: one VAO, compiled resources, and compiled passes for the stored
     * description. Shared verbatim by the constructor and `rebuild()`, which hands over the
     * previous generation's data resources so their retained CPU copies survive the swap (C3).
     */
    private compileGpuResources(
        previousDataResources?: ReadonlyMap<string, CompiledDataResource>,
    ): void {
        const resources = this.description.resources ?? [];

        // VAO first: a failed extension assertion must still roll it back (construction contract).
        this.vertexArray = createVertexArray(this.gl);
        assertColorBufferFloatSupported(this.gl, resources);
        assertFloatBlendSupported(this.gl, resources, this.description.passes);
        this.resources.clear();

        try {
            for (const resource of resources) {
                const resolved = resolveResourceDescription(this.gl, resource);

                if (resolved.format.kind === 'data-resource') {
                    const compiled = new CompiledDataResource(this.gl, resolved);

                    compiled.adoptRetained(previousDataResources?.get(resource.id));
                    this.resources.set(resource.id, compiled);
                } else {
                    this.resources.set(resource.id, new CompiledResource(this.gl, resolved));
                }
            }

            this.compilePasses(this.description.passes);
        } catch (error) {
            this.releaseGpuResources();
            throw error;
        }
    }

    render(
        ticksDue: number,
        environment: Record<string, UniformValue> = {},
        frameUniformNames: Iterable<string> = [],
    ): void {
        if (this.disposed) {
            return;
        }

        if (!Number.isFinite(ticksDue) || !Number.isInteger(ticksDue) || ticksDue < 0) {
            throw new Error(
                `PipelineRuntime.render requires a finite nonnegative integer ticksDue, got ${String(ticksDue)}.`,
            );
        }

        let renderError: Error | null = null;

        try {
            // Always set once construction succeeded; the guard only satisfies the type.
            if (this.vertexArray === undefined) {
                throw new Error('PipelineRuntime GPU resources are not compiled.');
            }

            this.gl.bindVertexArray(this.vertexArray);
            const values = this.preflight(environment, frameUniformNames);

            if (this.needsInit) {
                this.executeInitPasses(values);
                this.needsInit = false;
            }

            this.executeFrameAndTickPasses(ticksDue, values);
        } catch (error) {
            renderError = error instanceof Error ? error : new Error(String(error));
        }

        const cleanupErrors: Error[] = [];
        const cleanupSteps = [
            () => this.gl.bindVertexArray(null),
            () => this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null),
            () => this.gl.disable(this.gl.BLEND),
        ];

        for (const cleanup of cleanupSteps) {
            try {
                cleanup();
            } catch (error) {
                cleanupErrors.push(error instanceof Error ? error : new Error(String(error)));
            }
        }

        if (renderError && cleanupErrors.length > 0) {
            throw new AggregateError(
                [renderError, ...cleanupErrors],
                'PipelineRuntime rendering and cleanup failed.',
            );
        }

        if (renderError) {
            throw renderError;
        }

        if (cleanupErrors.length > 0) {
            throw new AggregateError(cleanupErrors, 'PipelineRuntime cleanup failed.');
        }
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

        if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
            throw new Error(
                `uploadResource("${id}") requires positive integer dimensions, got ${width}x${height}.`,
            );
        }

        if (!(data instanceof Float32Array) || data.length !== width * height * 2) {
            throw new Error(
                `uploadResource("${id}") requires a Float32Array of exactly width * height * 2 (${width * height * 2}) floats.`,
            );
        }

        const resource = this.resources.get(id);

        if (!(resource instanceof CompiledDataResource)) {
            throw new Error(`Resource "${id}" is not a data resource.`);
        }

        resource.upload(data, width, height);
        this.onInvalidate?.();
    }

    /**
     * Reallocates canvas-matched resources from the current drawing buffer; content is not
     * preserved.
     */
    resizeCanvasMatchedResources(): boolean {
        if (this.disposed) {
            return false;
        }

        const width = this.gl.drawingBufferWidth;
        const height = this.gl.drawingBufferHeight;
        let needsResize = false;

        for (const resource of this.resources.values()) {
            if (
                resource instanceof CompiledResource &&
                resource.canvasMatched &&
                (resource.width !== width || resource.height !== height)
            ) {
                needsResize = true;
                break;
            }
        }

        if (!needsResize) {
            return false;
        }

        if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
            throw new Error(
                `Canvas-matched resources require a positive drawing buffer, got ${width}x${height}.`,
            );
        }

        for (const resource of this.resources.values()) {
            if (
                resource instanceof CompiledResource &&
                resource.canvasMatched &&
                (resource.width !== width || resource.height !== height)
            ) {
                resource.resize(width, height);
            }
        }

        this.needsInit = true;
        this.onInvalidate?.();

        return true;
    }

    private preflight(
        environment: Record<string, UniformValue>,
        frameUniformNames: Iterable<string>,
    ): Map<CompiledPass, ReadonlyMap<string, UniformValue>> {
        for (const name of frameUniformNames) {
            if (ENGINE_BUILT_IN_UNIFORM_NAMES[name] === true) {
                throw new Error(`frameUniforms cannot override reserved built-in "${name}".`);
            }
        }

        const samplerNames = new Set(
            this.passes.flatMap((pass) => pass.samplerBindings.map((binding) => binding.uniform)),
        );

        assertStoreUniformValues(this.passes, this.uniforms, samplerNames);
        this.assertEnvironmentCollisions(environment, samplerNames);

        const valuesByPass = new Map<CompiledPass, ReadonlyMap<string, UniformValue>>();

        for (const pass of this.passes) {
            valuesByPass.set(pass, this.resolvePassValues(pass, environment));
        }

        return valuesByPass;
    }

    private assertEnvironmentCollisions(
        environment: Record<string, UniformValue>,
        samplerNames: ReadonlySet<string>,
    ): void {
        for (const name of Object.keys(environment)) {
            if (name === 'uTargetResolution') {
                throw new Error('Uniform "uTargetResolution" is supplied per pass by the runtime.');
            }

            if (this.uniforms.get(name) !== undefined) {
                throw new Error(
                    `Uniform "${name}" is both in the Uniforms store and in the frame environment. ` +
                        'Frame values must come from frameUniforms, not from Uniforms.',
                );
            }

            if (samplerNames.has(name)) {
                throw new Error(`Uniform "${name}" is a pass sampler and cannot be supplied.`);
            }
        }
    }

    private resolvePassValues(
        pass: CompiledPass,
        environment: Record<string, UniformValue>,
    ): ReadonlyMap<string, UniformValue> {
        const values = new Map<string, UniformValue>();

        for (const [name, active] of pass.program.activeUniforms) {
            if (active.isSampler) {
                continue;
            }

            let value: UniformValue;

            if (name === 'uTargetResolution') {
                value = this.resolutionOfTarget(pass.target);
            } else {
                const supplied = Object.hasOwn(environment, name)
                    ? environment[name]
                    : this.uniforms.get(name);

                if (supplied === undefined) {
                    throw new Error(
                        `Active uniform "${name}" in pass "${pass.program.passId}" receives no value.`,
                    );
                }

                value = supplied;
            }

            assertUniformValue(pass.program.passId, name, active.arity, value);
            values.set(name, value);
        }

        return values;
    }

    private resolutionOfTarget(target: PassTarget): readonly [number, number] {
        if (target === 'screen') {
            return [this.gl.drawingBufferWidth, this.gl.drawingBufferHeight];
        }

        const resource = this.requireResource(target.resource);

        return [resource.width, resource.height];
    }

    private compilePasses(passes: readonly PassDescription[]): void {
        const maxTextureUnitsValue = numericParameter(
            this.gl.getParameter(this.gl.MAX_TEXTURE_IMAGE_UNITS),
        );
        const maxTextureUnits =
            maxTextureUnitsValue !== undefined && maxTextureUnitsValue > 0
                ? maxTextureUnitsValue
                : Infinity;

        for (const pass of passes) {
            const reads = pass.reads ?? [];

            if (reads.length > maxTextureUnits) {
                throw new Error(
                    `Pass "${pass.id}" reads ${reads.length} textures, exceeding MAX_TEXTURE_IMAGE_UNITS (${maxTextureUnits}).`,
                );
            }

            const program = new CompiledPassProgram(
                this.gl,
                pass.id,
                pass.fragmentShader,
                pass.draw?.vertexShader,
            );

            try {
                assertExactSamplerReads(pass, program);
            } catch (error) {
                program.dispose();
                throw error;
            }

            this.passes.push({
                cadence: pass.cadence,
                program,
                draw: pass.draw,
                reads,
                target: pass.target,
                blend: pass.blend,
                samplerBindings: reads.map((read, unit) => ({ uniform: read.uniform, unit })),
            });
        }

        const samplerNames = new Set(
            passes.flatMap((pass) => (pass.reads ?? []).map((read) => read.uniform)),
        );

        assertStoreUniformValues(this.passes, this.uniforms, samplerNames);
    }

    private executeInitPasses(values: Map<CompiledPass, ReadonlyMap<string, UniformValue>>): void {
        for (const pass of this.passes) {
            if (pass.cadence === 'init') {
                this.executePass(pass, values);
            }
        }
    }

    private executeFrameAndTickPasses(
        ticksDue: number,
        values: Map<CompiledPass, ReadonlyMap<string, UniformValue>>,
    ): void {
        for (const pass of this.passes) {
            if (pass.cadence === 'frame') {
                this.executePass(pass, values);
            } else if (pass.cadence === 'tick') {
                for (let tick = 0; tick < ticksDue; tick += 1) {
                    this.executePass(pass, values);
                }
            }
        }
    }

    private executePass(
        pass: CompiledPass,
        values: Map<CompiledPass, ReadonlyMap<string, UniformValue>>,
    ): void {
        const feedback = passReadsTarget(pass);

        this.bindTarget(pass.target, feedback);
        this.bindReadTextures(pass.reads);
        this.applyBlendState(pass.blend);
        const passValues = values.get(pass);

        if (!passValues) {
            throw new Error(`Missing preflight values for pass "${pass.program.passId}".`);
        }

        if (pass.draw?.mode === 'points') {
            const source = this.requireReadableResource(pass.draw.source);

            pass.program.draw(
                passValues,
                pass.samplerBindings,
                'points',
                source.width * source.height,
            );
        } else {
            pass.program.draw(passValues, pass.samplerBindings, 'triangles', 3);
        }

        this.swapFeedback(pass.target, feedback);
    }

    private applyBlendState(blend: PassBlend | undefined): void {
        if (blend === 'alpha') {
            this.gl.enable(this.gl.BLEND);
            this.gl.blendEquation(this.gl.FUNC_ADD);
            this.gl.blendFuncSeparate(
                this.gl.SRC_ALPHA,
                this.gl.ONE_MINUS_SRC_ALPHA,
                this.gl.ONE,
                this.gl.ONE_MINUS_SRC_ALPHA,
            );

            return;
        }

        if (blend === 'additive' || blend === 'min') {
            this.gl.enable(this.gl.BLEND);
            this.gl.blendEquation(blend === 'min' ? this.gl.MIN : this.gl.FUNC_ADD);
            this.gl.blendFuncSeparate(this.gl.ONE, this.gl.ONE, this.gl.ONE, this.gl.ONE);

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

        // `undefined` while construction failed before the VAO existed (extension assertions run
        // first inside the compile path).
        const vertexArray = this.vertexArray;

        if (vertexArray !== undefined) {
            this.vertexArray = undefined;
            this.gl.deleteVertexArray(vertexArray);
        }
    }
}
