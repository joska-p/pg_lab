import { compileProgram, VERTEX_SHADER_SOURCE } from './compileProgram';
import { setUniforms } from './setUniforms';
import type { CompiledShaderProgram, UniformEntry, UniformValue } from './types';

/** Called once when the program is destroyed — lets an owner stop tracking it. */
export type ProgramDestroyHook = (program: Program) => void;

/** A compiled program; call `destroy()` to release GPU resources. */
export class Program {
    readonly #gl: WebGL2RenderingContext;
    readonly #fragmentSource: string;
    readonly #vertexSource: string;
    readonly #onDestroy: ProgramDestroyHook | undefined;
    #compiled: CompiledShaderProgram;
    #vao: WebGLVertexArrayObject | null;
    #destroyed = false;

    constructor(
        gl: WebGL2RenderingContext,
        fragmentSource: string,
        vertexSource: string = VERTEX_SHADER_SOURCE,
        onDestroy?: ProgramDestroyHook,
    ) {
        this.#gl = gl;
        this.#fragmentSource = fragmentSource;
        this.#vertexSource = vertexSource;
        this.#onDestroy = onDestroy;
        this.#compiled = compileProgram(gl, fragmentSource, vertexSource);
        this.#vao = gl.createVertexArray();
    }

    get program(): WebGLProgram {
        return this.#compiled.program;
    }

    get uniforms(): Map<string, UniformEntry> {
        return this.#compiled.uniforms;
    }

    use(): void {
        this.#gl.useProgram(this.#compiled.program);
        this.#gl.bindVertexArray(this.#vao);
    }

    setUniforms(values: Record<string, UniformValue>): void {
        this.#gl.useProgram(this.#compiled.program);
        setUniforms(this.#gl, this.#compiled.uniforms, values);
    }

    render(width: number, height: number): void {
        this.#gl.useProgram(this.#compiled.program);
        this.#gl.bindVertexArray(this.#vao);
        this.#gl.viewport(0, 0, width, height);
        this.#gl.drawArrays(this.#gl.TRIANGLES, 0, 3);
    }

    reinitialize(): void {
        if (this.#destroyed) {
            return;
        }

        this.#gl.deleteProgram(this.#compiled.program);

        if (this.#vao) {
            this.#gl.deleteVertexArray(this.#vao);
        }

        this.#compiled = compileProgram(this.#gl, this.#fragmentSource, this.#vertexSource);
        this.#vao = this.#gl.createVertexArray();
    }

    destroy(): void {
        if (this.#destroyed) {
            return;
        }

        this.#destroyed = true;
        this.#gl.deleteProgram(this.#compiled.program);

        if (this.#vao) {
            this.#gl.deleteVertexArray(this.#vao);
        }

        this.#vao = null;
        this.#onDestroy?.(this);
    }
}
