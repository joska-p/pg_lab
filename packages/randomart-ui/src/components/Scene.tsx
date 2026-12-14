import { GlazeCanvas } from '@repo/glaze/react/GlazeCanvas';

import { buildEffectChain } from '../renderer/effectChain';
import { useCompiledShader } from '../stores/artworkStore';
import { useActiveEffects } from '../stores/postProcessingStore';

export function Scene() {
    const { source } = useCompiledShader();
    const activeEffects = useActiveEffects();
    const pipeline = buildEffectChain(source, activeEffects);

    return <GlazeCanvas pipeline={pipeline} />;
}
