import { Checkbox } from '@repo/ui/components/Checkbox';
import { ControlSection } from '@repo/ui/components/ControlSection';

import { POST_PROCESS_EFFECTS } from '../../postProcessing/effects';
import { setEffectActive, useActiveEffects } from '../../stores/postProcessingStore';

/** Post-processing effects toggles (e.g. film grain, soft luminance clips). */
export function PostProcessSection() {
    const activeEffects = useActiveEffects();

    return (
        <ControlSection title="post-processing">
            {POST_PROCESS_EFFECTS.map((effect) => (
                <Checkbox
                    key={effect.id}
                    label={effect.label}
                    checked={activeEffects[effect.id] ?? false}
                    onCheckedChange={(checked) => {
                        setEffectActive(effect.id, checked);
                    }}
                />
            ))}
        </ControlSection>
    );
}
