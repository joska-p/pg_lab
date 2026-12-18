import { vi } from 'vite-plus/test';

/**
 * Throwing-fault control at the mock seam. Fault names are seam methods, e.g. GL method names
 * (`texImage2D`), `requestAnimationFrame`, `requestAnimationFrame.callback`, `ResizeObserver`, or
 * `ResizeObserver.observe`.
 */
export interface FaultInjection {
    /** The next call to `name` throws `error` once. */
    onNextCall: (name: string, error?: Error) => void;
    /** Every call to `name` throws `error` until {@linkcode FaultInjection.clear}. */
    onEveryCall: (name: string, error?: Error) => void;
    /** Disarm every armed fault. */
    clear: () => void;
}

interface ArmedFault {
    readonly error: Error;
    readonly isPersistent: boolean;
}

export function createFaultInjection(): FaultInjection & { take: (name: string) => Error | null } {
    const armed = new Map<string, ArmedFault>();

    function arm(name: string, error: Error | undefined, isPersistent: boolean): void {
        armed.set(name, { error: error ?? new Error(`Injected fault: ${name}`), isPersistent });
    }

    return {
        onNextCall: (name, error) => arm(name, error, false),
        onEveryCall: (name, error) => arm(name, error, true),
        clear: () => {
            armed.clear();
        },
        take: (name) => {
            const fault = armed.get(name);

            if (!fault) {
                return null;
            }

            if (!fault.isPersistent) {
                armed.delete(name);
            }

            return fault.error;
        },
    };
}

export interface MockDraw {
    readonly shader: string;
    readonly targetTextureId: number | null;
    readonly textureUnitIds: ReadonlyMap<number, number>;
    readonly mode: number;
    readonly count: number;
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
    readonly size: number;
}

interface MockProgram {
    readonly id: number;
    fragmentSource: string;
    vertexSource: string;
    activeUniforms: MockActiveUniform[];
}

interface MockUniformLocation {
    readonly name: string;
}

/** One recorded GL invocation, including faulted attempts. */
export interface MockGlCall {
    readonly method: string;
    readonly args: readonly unknown[];
}

export interface MockWebGlOptions {
    readonly maxTextureUnits?: number;
    readonly framebufferStatus?: number;
    readonly hasColorBufferFloatExtension?: boolean;
    readonly hasFloatBlendExtension?: boolean;
}

export interface MockWebGl2 {
    /** Test boundary: implements only the WebGL2 surface consumed by glaze. */
    readonly gl: WebGL2RenderingContext;
    readonly draws: MockDraw[];
    readonly uniformUploads: MockUniformUpload[];
    readonly textureUploads: MockTextureUpload[];
    readonly deletions: {
        programs: number[];
        textures: number[];
        framebuffers: number[];
        vertexArrays: number[];
    };
    readonly calls: MockGlCall[];
    /** Inject throwing faults at GL call boundaries. */
    readonly faults: FaultInjection;
}

type GlImplementation = number | ((...args: never[]) => unknown);

export function createMockWebGl2(options: MockWebGlOptions = {}): MockWebGl2 {
    const draws: MockDraw[] = [];
    const uniformUploads: MockUniformUpload[] = [];
    const textureUploads: MockTextureUpload[] = [];
    const calls: MockGlCall[] = [];
    const deletions = {
        programs: [] as number[],
        textures: [] as number[],
        framebuffers: [] as number[],
        vertexArrays: [] as number[],
    };
    const textureUnits = new Map<number, number>();
    const injection = createFaultInjection();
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
        LINEAR: 0x2601,
        REPEAT: 0x2901,
        CLAMP_TO_EDGE: 0x812f,
        RGBA8: 0x8058,
        RGBA16F: 0x881a,
        RGBA32F: 0x8814,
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
        BOOL_VEC2: 0x8b57,
        BOOL_VEC3: 0x8b58,
        BOOL_VEC4: 0x8b59,
        FLOAT_MAT2: 0x8b5a,
        FLOAT_MAT3: 0x8b5b,
        FLOAT_MAT4: 0x8b5c,
        SAMPLER_CUBE: 0x8b60,
        UNSIGNED_INT: 0x1405,
        UNKNOWN_TYPE: 0xffff,
        SAMPLER_2D: 0x8b5e,
        FRAMEBUFFER: 0x8d40,
        COLOR_ATTACHMENT0: 0x8ce0,
        FRAMEBUFFER_COMPLETE: 0x8cd5,
        TRIANGLES: 0x0004,
        POINTS: 0x0000,
        BLEND: 0x0be2,
        FUNC_ADD: 0x8006,
        MIN: 0x8007,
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

            case 'bvec2': {
                return constants.BOOL_VEC2;
            }

            case 'bvec3': {
                return constants.BOOL_VEC3;
            }

            case 'bvec4': {
                return constants.BOOL_VEC4;
            }

            case 'mat2': {
                return constants.FLOAT_MAT2;
            }

            case 'mat3': {
                return constants.FLOAT_MAT3;
            }

            case 'mat4': {
                return constants.FLOAT_MAT4;
            }

            case 'uint': {
                return constants.UNSIGNED_INT;
            }

            case 'samplerCube': {
                return constants.SAMPLER_CUBE;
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
        const declaration =
            /uniform\s+(?<glslType>\w+)\s+(?<name>\w+)\s*(?:\[\s*(?<arraySize>\d+)\s*\])?\s*;/gu;

        for (const match of fragmentSource.matchAll(declaration)) {
            const glslType = match.groups?.['glslType'];
            const name = match.groups?.['name'];
            const isArray = match.groups?.['arraySize'] !== undefined;
            const arraySize = match.groups?.['arraySize'] ? Number(match.groups?.['arraySize']) : 1;
            const type = glslType ? uniformTypeFor(glslType) : null;

            if (!name || !glslType) {
                continue;
            }

            const activeName = isArray ? `${name}[0]` : name;

            if (type === null) {
                // Unknown declared GLSL types still reach construction as an unsupported type.
                uniforms.push({ name: activeName, type: constants.UNKNOWN_TYPE, size: arraySize });
                continue;
            }

            uniforms.push({ name: activeName, type, size: arraySize });
        }

        return uniforms;
    }

    function recordUniform(location: MockUniformLocation, values: readonly number[]): void {
        uniformUploads.push({ name: location.name, values: [...values] });
    }

    const implementations: Record<string, GlImplementation> = {
        ...constants,
        drawingBufferWidth: 100,
        drawingBufferHeight: 100,
        isContextLost: () => false,
        getExtension: (name: string) => {
            if (name === 'EXT_color_buffer_float') {
                return (options.hasColorBufferFloatExtension ?? true) ? {} : null;
            }

            if (name === 'EXT_float_blend') {
                return (options.hasFloatBlendExtension ?? true) ? {} : null;
            }

            return null;
        },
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
            vertexSource: '',
            activeUniforms: [],
        }),
        attachShader: (program: MockProgram, shader: MockShader) => {
            if (shader.type === constants.FRAGMENT_SHADER) {
                program.fragmentSource = shader.source;
            }

            if (shader.type === constants.VERTEX_SHADER) {
                program.vertexSource = shader.source;
            }
        },
        linkProgram: (program: MockProgram) => {
            program.activeUniforms = [
                ...collectUniforms(program.vertexSource),
                ...collectUniforms(program.fragmentSource),
            ];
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
        blendEquation: () => {},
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
        drawArrays: (mode: number, _first: number, count: number) => {
            const targetTextureId = currentFramebuffer?.texture?.id ?? null;

            draws.push({
                shader: currentProgram?.fragmentSource ?? '',
                targetTextureId,
                textureUnitIds: new Map(textureUnits),
                mode,
                count,
            });
        },
    };

    // Every GL method passes through the seam: calls are recorded, then armed
    // faults throw before the mock body runs.
    const gl: Record<string, unknown> = {};

    for (const [name, implementation] of Object.entries(implementations)) {
        gl[name] =
            typeof implementation === 'function'
                ? (...args: never[]) => {
                      calls.push({ method: name, args });
                      const fault = injection.take(name);

                      if (fault) {
                          throw fault;
                      }

                      return implementation(...args);
                  }
                : implementation;
    }

    return {
        // Test boundary: this object implements only the WebGL2 surface consumed by glaze.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        gl: gl as unknown as WebGL2RenderingContext,
        draws,
        uniformUploads,
        textureUploads,
        deletions,
        calls,
        faults: injection,
    };
}

export interface FrameHarness {
    /**
     * Fault names: `requestAnimationFrame` (a request throws), `requestAnimationFrame.callback`
     * (the next delivered callback throws).
     */
    readonly faults: FaultInjection;
    readonly pendingCallbackCount: number;
    /** Deliver the oldest pending callback at `timestampMilliseconds`. */
    runNext: (timestampMilliseconds: number) => void;
}

export function installAnimationFrames(): FrameHarness {
    const callbacks = new Map<number, FrameRequestCallback>();
    const injection = createFaultInjection();
    let nextHandle = 1;

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        const fault = injection.take('requestAnimationFrame');

        if (fault) {
            throw fault;
        }

        const handle = nextHandle;

        nextHandle += 1;
        callbacks.set(handle, callback);

        return handle;
    });
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
        callbacks.delete(handle);
    });

    return {
        faults: injection,
        get pendingCallbackCount(): number {
            return callbacks.size;
        },
        runNext(timestampMilliseconds: number): void {
            const next = callbacks.entries().next().value;

            if (!next) {
                throw new Error('No animation frame is scheduled.');
            }

            const [handle, callback] = next;

            callbacks.delete(handle);
            const fault = injection.take('requestAnimationFrame.callback');

            if (fault) {
                throw fault;
            }

            callback(timestampMilliseconds);
        },
    };
}

export interface PointerEventOptions {
    readonly pointerId?: number;
    readonly button?: number;
    readonly clientX?: number;
    readonly clientY?: number;
    readonly isPrimary?: boolean;
}

export interface WheelEventOptions {
    readonly deltaY?: number;
    readonly clientX?: number;
    readonly clientY?: number;
}

/** Simulated pointer and wheel input dispatched on a target element. */
export interface PointerSimulation {
    press: (target: Element, options?: PointerEventOptions) => PointerEvent;
    move: (target: Element, options?: PointerEventOptions) => PointerEvent;
    release: (target: Element, options?: PointerEventOptions) => PointerEvent;
    /** Dispatches `pointercancel` with `button: -1`, as real cancellations do. */
    cancel: (target: Element, options?: PointerEventOptions) => PointerEvent;
    leave: (target: Element, options?: PointerEventOptions) => PointerEvent;
    /** Drops tracked capture and dispatches `lostpointercapture`. */
    loseCapture: (target: Element, pointerId?: number) => PointerEvent;
    wheel: (target: Element, options?: WheelEventOptions) => WheelEvent;
}

export interface ResizeObserverHarness {
    trigger: () => void;
    isObserved: () => boolean;
    isDisconnected: () => boolean;
}

export interface CanvasHarness {
    /**
     * Fault names: `ResizeObserver` (construction throws), `ResizeObserver.observe` (observe
     * throws), `ResizeObserver.callback` (the next delivered callback throws).
     */
    readonly faults: FaultInjection;
    readonly pointer: PointerSimulation;
    readonly observers: readonly ResizeObserverHarness[];
    setRect: (width: number, height: number) => void;
    /** Delivers a resize callback from every live observer. */
    triggerResize: () => void;
}

const DEFAULT_POINTER_ID = 1;

function dispatchPointer(
    target: Element,
    type: string,
    options: PointerEventOptions,
    overrides: PointerEventInit = {},
): PointerEvent {
    const event = new PointerEvent(type, {
        pointerId: options.pointerId ?? DEFAULT_POINTER_ID,
        button: options.button ?? 0,
        clientX: options.clientX ?? 0,
        clientY: options.clientY ?? 0,
        isPrimary: options.isPrimary ?? true,
        bubbles: true,
        cancelable: true,
        ...overrides,
    });

    target.dispatchEvent(event);

    return event;
}

const DEFAULT_CANVAS_RECT = { width: 200, height: 100 };

export function installCanvas(
    gl: WebGL2RenderingContext | null,
    rect: { width: number; height: number } = DEFAULT_CANVAS_RECT,
): CanvasHarness {
    let width = rect.width;
    let height = rect.height;
    const resizeObservers: ResizeObserverHarness[] = [];
    const injection = createFaultInjection();
    const capturedPointers = new WeakMap<Element, Set<number>>();

    function captureSetFor(element: Element): Set<number> {
        let captured = capturedPointers.get(element);

        if (!captured) {
            captured = new Set<number>();
            capturedPointers.set(element, captured);
        }

        return captured;
    }

    function trackCapture(this: HTMLCanvasElement, pointerId: number): void {
        captureSetFor(this).add(pointerId);
    }

    function hasCapture(this: HTMLCanvasElement, pointerId: number): boolean {
        return captureSetFor(this).has(pointerId);
    }

    function releaseCapture(this: HTMLCanvasElement, pointerId: number): void {
        captureSetFor(this).delete(pointerId);
    }

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: width,
        bottom: height,
        width,
        height,
        toJSON: () => ({}),
    }));
    Object.defineProperties(HTMLCanvasElement.prototype, {
        setPointerCapture: { configurable: true, value: trackCapture },
        hasPointerCapture: { configurable: true, value: hasCapture },
        releasePointerCapture: { configurable: true, value: releaseCapture },
    });

    function createMockResizeObserver(callback: ResizeObserverCallback): ResizeObserver {
        const fault = injection.take('ResizeObserver');

        if (fault) {
            throw fault;
        }

        const observedTargets = new Set<Element>();
        let isDisconnected = false;
        const observer: ResizeObserver = {
            observe: (target) => {
                const observeFault = injection.take('ResizeObserver.observe');

                if (observeFault) {
                    throw observeFault;
                }

                observedTargets.add(target);
                isDisconnected = false;
            },
            unobserve: (target) => {
                observedTargets.delete(target);
            },
            disconnect: () => {
                observedTargets.clear();
                isDisconnected = true;
            },
        };

        resizeObservers.push({
            trigger: () => {
                if (observedTargets.size === 0) {
                    return;
                }

                const callbackFault = injection.take('ResizeObserver.callback');

                if (callbackFault) {
                    throw callbackFault;
                }

                // Test boundary: jsdom has no ResizeObserver implementation.
                callback([], observer);
            },
            isObserved: () => observedTargets.size > 0,
            isDisconnected: () => isDisconnected,
        });

        return observer;
    }

    vi.stubGlobal('ResizeObserver', createMockResizeObserver);

    const pointer: PointerSimulation = {
        press: (target, options = {}) => dispatchPointer(target, 'pointerdown', options),
        move: (target, options = {}) => dispatchPointer(target, 'pointermove', options),
        release: (target, options = {}) => dispatchPointer(target, 'pointerup', options),
        cancel: (target, options = {}) =>
            dispatchPointer(target, 'pointercancel', { ...options, button: -1 }),
        leave: (target, options = {}) => dispatchPointer(target, 'pointerleave', options),
        loseCapture: (target, pointerId = DEFAULT_POINTER_ID) => {
            captureSetFor(target).delete(pointerId);

            return dispatchPointer(target, 'lostpointercapture', { pointerId });
        },
        wheel: (target, options = {}) => {
            const event = new WheelEvent('wheel', {
                deltaY: options.deltaY ?? 0,
                clientX: options.clientX ?? 0,
                clientY: options.clientY ?? 0,
                bubbles: true,
                cancelable: true,
            });

            target.dispatchEvent(event);

            return event;
        },
    };

    return {
        faults: injection,
        pointer,
        get observers(): readonly ResizeObserverHarness[] {
            return resizeObservers;
        },
        setRect(nextWidth: number, nextHeight: number): void {
            width = nextWidth;
            height = nextHeight;
        },
        triggerResize(): void {
            for (const observer of resizeObservers) {
                observer.trigger();
            }
        },
    };
}
