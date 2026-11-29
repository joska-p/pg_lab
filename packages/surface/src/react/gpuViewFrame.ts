import type { GpuSurface } from '../gpu/GpuSurface';
import type { Program } from '../gpu/Program';
import type { UniformValue } from '../gpu/types';

export interface GpuViewRenderArgs {
    surface: GpuSurface;
    program: Program;
    uniforms?: Record<string, UniformValue>;
}

/** Lifecycle events owned by the shell, not by callers. */
export type GpuViewFrameCause = 'mount' | 'swap' | 'reset' | 'restore' | 'external';

/** Live facts handed to the sampler once per Frame, after Surface resize and Clock update. */
export interface GpuViewFrameFacts {
    readonly surface: GpuSurface;
    readonly causes: ReadonlySet<GpuViewFrameCause>;
}

/** Commands the sampler may issue without owning draw state. */
export interface GpuViewFrameApi {
    invalidate(reason?: GpuViewFrameCause): void;
}

/**
 * What the caller wants drawn. `revision` is compared element-wise with `Object.is`; the Shell owns
 * geometry, program identity and lifecycle causes, so callers only declare semantic inputs.
 */
export interface GpuViewFramePlan {
    readonly revision: readonly unknown[];
    /** Evaluated only on a Frame that is actually drawn. */
    readonly uniforms?: () => Record<string, UniformValue>;
    /** Replaces the default `surface.renderProgram` pass for this Frame. */
    readonly render?: (args: GpuViewRenderArgs) => void;
}

export type GpuViewFrameSampler = (
    frame: GpuViewFrameFacts,
    api: GpuViewFrameApi,
) => GpuViewFramePlan | null;

interface SurfaceGeometry {
    readonly width: number;
    readonly height: number;
    readonly dpr: number;
}

/**
 * Opaque drawn-frame authority. Tests create and invalidate it, but never read or write its fields:
 * the observable outcome is whether `renderProgram`/`render` ran.
 */
export interface GpuViewFrameState {
    drawnProgram: Program | null;
    drawnRevision: readonly unknown[] | null;
    drawnGeometry: SurfaceGeometry | null;
    hasDrawn: boolean;
    causes: Set<GpuViewFrameCause>;
}

export interface GpuViewFrameParams {
    surface: GpuSurface;
    program: Program | null;
    state: GpuViewFrameState;
    /** Absent means an animated Scene: the Clock time is the revision. */
    sample?: GpuViewFrameSampler;
}

export function createGpuViewFrameState(): GpuViewFrameState {
    return {
        drawnProgram: null,
        drawnRevision: null,
        drawnGeometry: null,
        hasDrawn: false,
        causes: new Set<GpuViewFrameCause>(),
    };
}

/** Queue a one-shot redraw. N calls before a Frame coalesce into one draw. */
export function invalidateGpuViewFrame(
    state: GpuViewFrameState,
    reason: GpuViewFrameCause = 'external',
): void {
    state.causes.add(reason);
}

function geometryOf(surface: GpuSurface): SurfaceGeometry {
    return { width: surface.width, height: surface.height, dpr: surface.dpr };
}

function sameGeometry(a: SurfaceGeometry | null, b: SurfaceGeometry): boolean {
    return a !== null && a.width === b.width && a.height === b.height && a.dpr === b.dpr;
}

function sameRevision(a: readonly unknown[] | null, b: readonly unknown[]): boolean {
    if (a === null || a.length !== b.length) {
        return false;
    }

    return a.every((value, index) => Object.is(value, b[index]));
}

function animatedRevision(surface: GpuSurface): GpuViewFramePlan {
    return { revision: [surface.clock.time] };
}

/**
 * Pulls the caller's live inputs for this Frame, decides whether the drawn image is stale, and
 * commits only after a successful draw. `onFrame`-style work lives in `sample`, which runs on every
 * Frame; `uniforms` and `render` run only on a drawn Frame.
 */
export function runGpuViewFrame({ surface, program, state, sample }: GpuViewFrameParams): void {
    const api: GpuViewFrameApi = {
        invalidate: (reason = 'external') => {
            state.causes.add(reason);
        },
    };

    const plan = sample
        ? sample({ surface, causes: state.causes }, api)
        : animatedRevision(surface);

    if (!plan || !program) {
        return;
    }

    if (!Array.isArray(plan.revision)) {
        throw new TypeError('GpuView: frame revision must be an array');
    }

    const geometry = geometryOf(surface);
    const stale =
        !state.hasDrawn ||
        state.drawnProgram !== program ||
        state.causes.size > 0 ||
        !sameGeometry(state.drawnGeometry, geometry) ||
        !sameRevision(state.drawnRevision, plan.revision);

    if (!stale) {
        return;
    }

    const uniforms = plan.uniforms?.();

    if (plan.render) {
        plan.render({ surface, program, uniforms });
    } else {
        surface.renderProgram(program, uniforms);
    }

    state.drawnProgram = program;
    state.drawnRevision = [...plan.revision];
    state.drawnGeometry = geometry;
    state.hasDrawn = true;
    state.causes = new Set<GpuViewFrameCause>();
}
