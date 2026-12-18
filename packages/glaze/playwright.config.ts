import { env } from 'node:process';

import { defineConfig } from '@playwright/test';

import { GLAZE_DEV_SERVER_URL } from './e2e/harness';

// `vp run` strips Wayland/Ozone variables but keeps the host shell's DISPLAY, so
// ANGLE's SwiftShader EGL tries xcb_connect() and WebGL2 initialization fails.
const browserEnv: Record<string, string> = {};

for (const [key, value] of Object.entries(env)) {
    if (key !== 'DISPLAY' && value !== undefined) {
        browserEnv[key] = value;
    }
}

export default defineConfig({
    testDir: './e2e',
    testMatch: '*.e2e.ts',
    fullyParallel: true,
    use: {
        baseURL: GLAZE_DEV_SERVER_URL,
        headless: true,
        launchOptions: {
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
            env: browserEnv,
        },
    },
    webServer: [
        {
            command: 'pnpm dev',
            url: GLAZE_DEV_SERVER_URL,
            reuseExistingServer: true,
            timeout: 60_000,
        },
        {
            command: 'pnpm --filter @repo/art-canvas dev --port 5174',
            url: 'http://localhost:5174/',
            reuseExistingServer: true,
            timeout: 60_000,
        },
    ],
});
