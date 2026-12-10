export interface MockDraw {
    readonly shader: string;
    readonly targetTextureId: number | null;
    readonly textureUnitIds: ReadonlyMap<number, number>;
}

export interface MockUniformUpload {
    readonly name: string;
    readonly values: readonly number[];
}

interface MockTextureUpload {
    readonly internalFormat: number;
    readonly width: number;
    readonly height: number;
    readonly format: number;
    readonly type: number;
    readonly data: ArrayBufferView | null;
}

interface MockTexture {
    readonly id: number;
}

interface MockFramebuffer {
    readonly id: number;
    texture: MockTexture | null;
}

interface MockShader {
    readonly type: number;
    source: string;
}

interface MockActiveUniform {
    readonly name: string;
    readonly type: number;
}

interface MockProgram {
    readonly id: number;
    fragmentSource: string;
    activeUniforms: MockActiveUniform[];
}

interface MockUniformLocation {
    readonly name: string;
}

export interface MockWebGlOptions {
    readonly maxTextureUnits?: number;
    readonly framebufferStatus?: number;
}

export function createMockWebGl2(options: MockWebGlOptions = {}) {
    const draws: MockDraw[] = [];
    const uniformUploads: MockUniformUpload[] = [];
    const textureUploads: MockTextureUpload[] = [];
    const deletions = {
        programs: [] as number[],
        textures: [] as number[],
        framebuffers: [] as number[],
        vertexArrays: [] as number[],
    };
    const textureUnits = new Map<number, number>();
    let nextTextureId = 1;
    let nextFramebufferId = 1;
    let nextProgramId = 1;
    let activeTextureUnit = 0;
    let currentProgram: MockProgram | null = null;
    let currentFramebuffer: MockFramebuffer | null = null;

    const constants = {
        VERTEX_SHADER: 0x8b31,
        FRAGMENT_SHADER: 0x8b30,
        COMPILE_STATUS: 0x8b81,
        LINK_STATUS: 0x8b82,
        ACTIVE_UNIFORMS: 0x8b86,
        MAX_TEXTURE_IMAGE_UNITS: 0x8872,
        TEXTURE_2D: 0x0de1,
        TEXTURE0: 0x84c0,
        TEXTURE_MIN_FILTER: 0x2801,
        TEXTURE_MAG_FILTER: 0x2800,
        TEXTURE_WRAP_S: 0x2802,
        TEXTURE_WRAP_T: 0x2803,
        NEAREST: 0x2600,
        REPEAT: 0x2901,
        CLAMP_TO_EDGE: 0x812f,
        RGBA8: 0x8058,
        RGBA: 0x1908,
        UNSIGNED_BYTE: 0x1401,
        RG32F: 0x8230,
        RG: 0x8227,
        FLOAT: 0x1406,
        FLOAT_VEC2: 0x8b50,
        FLOAT_VEC3: 0x8b51,
        FLOAT_VEC4: 0x8b52,
        INT: 0x1404,
        INT_VEC2: 0x8b53,
        INT_VEC3: 0x8b54,
        INT_VEC4: 0x8b55,
        BOOL: 0x8b56,
        SAMPLER_2D: 0x8b5e,
        FRAMEBUFFER: 0x8d40,
        COLOR_ATTACHMENT0: 0x8ce0,
        FRAMEBUFFER_COMPLETE: 0x8cd5,
        TRIANGLES: 0x0004,
        BLEND: 0x0be2,
        SRC_ALPHA: 0x0302,
        ONE_MINUS_SRC_ALPHA: 0x0303,
        ONE: 1,
    };

    function uniformTypeFor(glslType: string): number | null {
        switch (glslType) {
            case 'float': {
                return constants.FLOAT;
            }
            case 'vec2': {
                return constants.FLOAT_VEC2;
            }
            case 'vec3': {
                return constants.FLOAT_VEC3;
            }
            case 'vec4': {
                return constants.FLOAT_VEC4;
            }
            case 'int': {
                return constants.INT;
            }
            case 'ivec2': {
                return constants.INT_VEC2;
            }
            case 'ivec3': {
                return constants.INT_VEC3;
            }
            case 'ivec4': {
                return constants.INT_VEC4;
            }
            case 'bool': {
                return constants.BOOL;
            }
            case 'sampler2D': {
                return constants.SAMPLER_2D;
            }
            default: {
                return null;
            }
        }
    }

    function collectUniforms(fragmentSource: string): MockActiveUniform[] {
        const uniforms: MockActiveUniform[] = [];
        const declaration = /uniform\s+(float|vec[234]|int|ivec[234]|bool|sampler2D)\s+(\w+)\s*;/g;
        for (const match of fragmentSource.matchAll(declaration)) {
            const glslType = match[1];
            const name = match[2];
            const type = glslType ? uniformTypeFor(glslType) : null;
            if (!name || type === null) {
                continue;
            }
            uniforms.push({ name, type });
        }
        return uniforms;
    }

    function recordUniform(location: MockUniformLocation, values: readonly number[]): void {
        uniformUploads.push({ name: location.name, values: [...values] });
    }

    const gl = {
        ...constants,
        drawingBufferWidth: 100,
        drawingBufferHeight: 100,
        createVertexArray: () => ({ id: 1 }),
        bindVertexArray: () => {},
        deleteVertexArray: (vertexArray: { id: number }) => {
            deletions.vertexArrays.push(vertexArray.id);
        },
        createTexture: (): MockTexture => ({ id: nextTextureId++ }),
        bindTexture: (_target: number, texture: MockTexture | null) => {
            if (texture) {
                textureUnits.set(activeTextureUnit, texture.id);
            } else {
                textureUnits.delete(activeTextureUnit);
            }
        },
        texImage2D: (
            _target: number,
            _level: number,
            internalFormat: number,
            width: number,
            height: number,
            _border: number,
            format: number,
            type: number,
            data: ArrayBufferView | null,
        ) => {
            textureUploads.push({ internalFormat, width, height, format, type, data });
        },
        texParameteri: (_target: number, _pname: number, _value: number) => {},
        deleteTexture: (texture: MockTexture) => {
            deletions.textures.push(texture.id);
        },
        createFramebuffer: (): MockFramebuffer => ({ id: nextFramebufferId++, texture: null }),
        bindFramebuffer: (_target: number, framebuffer: MockFramebuffer | null) => {
            currentFramebuffer = framebuffer;
        },
        framebufferTexture2D: (
            _target: number,
            _attachment: number,
            _textureTarget: number,
            texture: MockTexture,
        ) => {
            if (currentFramebuffer) {
                currentFramebuffer.texture = texture;
            }
        },
        checkFramebufferStatus: () => options.framebufferStatus ?? constants.FRAMEBUFFER_COMPLETE,
        deleteFramebuffer: (framebuffer: MockFramebuffer) => {
            deletions.framebuffers.push(framebuffer.id);
        },
        createShader: (type: number): MockShader => ({ type, source: '' }),
        shaderSource: (shader: MockShader, source: string) => {
            shader.source = source;
        },
        compileShader: () => {},
        getShaderParameter: (shader: MockShader) => !shader.source.includes('compile-error'),
        getShaderInfoLog: () => 'mock shader compilation error',
        deleteShader: () => {},
        createProgram: (): MockProgram => ({
            id: nextProgramId++,
            fragmentSource: '',
            activeUniforms: [],
        }),
        attachShader: (program: MockProgram, shader: MockShader) => {
            if (shader.type === constants.FRAGMENT_SHADER) {
                program.fragmentSource = shader.source;
            }
        },
        linkProgram: (program: MockProgram) => {
            program.activeUniforms = collectUniforms(program.fragmentSource);
        },
        getProgramParameter: (program: MockProgram, pname: number) => {
            if (pname === constants.LINK_STATUS) {
                return !program.fragmentSource.includes('link-error');
            }
            if (pname === constants.ACTIVE_UNIFORMS) {
                return program.activeUniforms.length;
            }
            return 0;
        },
        getProgramInfoLog: () => 'mock program linking error',
        deleteProgram: (program: MockProgram) => {
            deletions.programs.push(program.id);
        },
        getActiveUniform: (program: MockProgram, index: number) =>
            program.activeUniforms[index] ?? null,
        getUniformLocation: (_program: MockProgram, name: string): MockUniformLocation => ({
            name,
        }),
        getParameter: () => options.maxTextureUnits ?? 16,
        useProgram: (program: MockProgram) => {
            currentProgram = program;
        },
        activeTexture: (unit: number) => {
            activeTextureUnit = unit - constants.TEXTURE0;
        },
        viewport: () => {},
        enable: () => {},
        disable: () => {},
        blendFuncSeparate: () => {},
        uniform1f: (location: MockUniformLocation, x: number) => recordUniform(location, [x]),
        uniform2f: (location: MockUniformLocation, x: number, y: number) =>
            recordUniform(location, [x, y]),
        uniform3f: (location: MockUniformLocation, x: number, y: number, z: number) =>
            recordUniform(location, [x, y, z]),
        uniform4f: (location: MockUniformLocation, x: number, y: number, z: number, w: number) =>
            recordUniform(location, [x, y, z, w]),
        uniform1i: (location: MockUniformLocation, x: number) => recordUniform(location, [x]),
        uniform2i: (location: MockUniformLocation, x: number, y: number) =>
            recordUniform(location, [x, y]),
        uniform3i: (location: MockUniformLocation, x: number, y: number, z: number) =>
            recordUniform(location, [x, y, z]),
        uniform4i: (location: MockUniformLocation, x: number, y: number, z: number, w: number) =>
            recordUniform(location, [x, y, z, w]),
        drawArrays: () => {
            const targetTextureId = currentFramebuffer?.texture?.id ?? null;
            draws.push({
                shader: currentProgram?.fragmentSource ?? '',
                targetTextureId,
                textureUnitIds: new Map(textureUnits),
            });
        },
    };

    return {
        // Test boundary: this object implements only the WebGL2 surface consumed by glaze.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        gl: gl as unknown as WebGL2RenderingContext,
        draws,
        uniformUploads,
        textureUploads,
        deletions,
    };
}
