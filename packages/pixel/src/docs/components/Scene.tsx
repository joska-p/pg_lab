import { useEffect } from 'react';

import { loadDemoImage } from '../imageLoader';
import {
    useActiveEndPointId,
    useSourceData,
    setSourceData,
    setParamValues,
    useParamValues,
} from '../stores/appStore';
import { EndpointView } from './views/EndpointView';

const CANVAS_SIZE = 200;

function handleParamChange(id: string, key: string, value: number) {
    setParamValues({ [`${id}:${key}`]: value });
}

function Scene() {
    const activeEndpointId = useActiveEndPointId();
    const sourceData = useSourceData();
    const paramValues = useParamValues();

    useEffect(() => {
        let cancelled = false;

        async function run() {
            const image = await loadDemoImage(CANVAS_SIZE);

            if (!cancelled && image) {
                setSourceData(image);
            }
        }

        void run();

        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <EndpointView
            activeEndpoint={activeEndpointId}
            sourceData={sourceData}
            paramValues={paramValues}
            onParamChange={handleParamChange}
        />
    );
}

export { Scene };
