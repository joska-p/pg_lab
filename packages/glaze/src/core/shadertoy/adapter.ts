import type { FrameContext } from '../engine/types.ts';
import type {
    PassDescription,
    PipelineDescription,
    ResourceDescription,
} from '../pipeline/types.ts';
import type { UniformValue } from '../pipeline/Uniforms.ts';
import type { ShadertoyAdapter, ShadertoyAdapterOptions } from './types.ts';
import { wrapShadertoyFragment } from './wrap.ts';

const FRAME_RATE_WINDOW_SECONDS = 0.5;
const INITIAL_FRAME_RATE = 60;

function computeDateVector(now: Date): readonly [number, number, number, number] {
    const secondsOfDay =
        now.getHours() * 3600 +
        now.getMinutes() * 60 +
        now.getSeconds() +
        now.getMilliseconds() / 1000;

    return [now.getFullYear(), now.getMonth(), now.getDate(), secondsOfDay];
}

/**
 * Adapte un shader Shadertoy minimal (mainImage + uniforms temporels et résolution) vers une
 * description de pipeline glaze.
 *
 * Quand `effects` est fourni, le shader source dessine dans une ressource intermédiaire `main` et
 * chaque effet lit `u_source` depuis cette ressource ; la dernière passe dessine à l'écran. Quand
 * aucun effet n'est présent, le shader source dessine directement à l'écran (comportement
 * single-pass historique).
 */
export function createShadertoyAdapter(options: ShadertoyAdapterOptions): ShadertoyAdapter {
    const { fragmentShader, width, height, passId = 'shadertoy-main', effects = [] } = options;

    const hasEffects = effects.length > 0;

    const resources: ResourceDescription[] = [];
    if (hasEffects) {
        if (width === undefined || height === undefined) {
            throw new Error(
                'createShadertoyAdapter: width and height are required when post-processing effects are enabled.',
            );
        }
        resources.push({ id: 'main', width, height, wrap: 'clamp' });
    }

    const passes: PassDescription[] = [];

    // Source pass: renders the Shadertoy shader. With effects it draws into the intermediate
    // `main` resource; without effects it draws straight to the screen.
    const sourceTarget: 'screen' | { readonly resource: string } = hasEffects
        ? { resource: 'main' }
        : 'screen';
    passes.push({
        id: passId,
        cadence: 'frame',
        fragmentShader: wrapShadertoyFragment(fragmentShader),
        target: sourceTarget,
    });

    // Post-processing passes: each reads `main` (the previous result) and writes back into it;
    // the last one draws to the screen.
    effects.forEach((effect, index) => {
        const isLast = index === effects.length - 1;
        const target: 'screen' | { readonly resource: string } = isLast
            ? 'screen'
            : {
                  resource: 'main',
              };
        passes.push({
            id: `effect-${effect.id}`,
            cadence: 'frame',
            fragmentShader: effect.fragmentShader,
            reads: [{ uniform: 'u_source', resource: 'main' }],
            target,
        });
    });

    const description: PipelineDescription = {
        resources: hasEffects ? resources : undefined,
        passes,
    };

    let accumulatedWindowSeconds = 0;
    let framesInWindow = 0;
    let currentFrameRate = INITIAL_FRAME_RATE;

    function updateFrameRate(deltaSeconds: number): number {
        if (deltaSeconds <= 0) {
            return currentFrameRate;
        }
        accumulatedWindowSeconds += deltaSeconds;
        framesInWindow += 1;

        if (accumulatedWindowSeconds >= FRAME_RATE_WINDOW_SECONDS) {
            currentFrameRate = framesInWindow / accumulatedWindowSeconds;
            accumulatedWindowSeconds = 0;
            framesInWindow = 0;
        }

        return currentFrameRate;
    }

    function frameUniforms(context: FrameContext): Record<string, UniformValue> {
        const frameRate = updateFrameRate(context.deltaSeconds);

        return {
            iResolution: [context.width, context.height, 1],
            iTime: context.elapsedSeconds,
            iTimeDelta: context.deltaSeconds,
            iFrameRate: frameRate,
            iFrame: context.frameIndex,
            iDate: computeDateVector(new Date()),
        };
    }

    function reset(): void {
        accumulatedWindowSeconds = 0;
        framesInWindow = 0;
        currentFrameRate = INITIAL_FRAME_RATE;
    }

    return {
        description,
        frameUniforms,
        reset,
    };
}
