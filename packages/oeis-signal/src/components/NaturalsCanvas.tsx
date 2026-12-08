import { useState } from 'react';

import { Canvas2D } from '../canvas/Canvas2D';
import { getSequence } from '../core/registry';
import { createPolylineViz } from '../viz/polyline';

export function NaturalsCanvas() {
    const [signal] = useState(() => getSequence('naturals').createSignal({ maxTerms: 1000 }));
    const [viz] = useState(() =>
        createPolylineViz({ maxTerms: 80, termsPerFrame: 1, xSpacing: 8, yScale: 2 }),
    );

    return (
        <Canvas2D
            onFrame={(target) => viz.render(signal, target)}
            style={{ background: 'black' }}
        />
    );
}
