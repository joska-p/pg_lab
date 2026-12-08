import stylex from '@stylexjs/unplugin/vite';
import react from '@vitejs/plugin-react';
import { Features } from 'lightningcss';
import { defineConfig, lazyPlugins } from 'vite-plus';

interface DefineAppConfigOptions {
    base?: string;
}

export function defineAppConfig({ base }: DefineAppConfigOptions = {}) {
    return defineConfig({
        base,
        plugins: lazyPlugins(() => [
            stylex({
                useCSSLayers: true,
                lightningcssOptions: {
                    exclude: Features.LightDark,
                },
            }),
            react({ compiler: true }),
        ]),
    });
}
