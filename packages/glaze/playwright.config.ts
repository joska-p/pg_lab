import { defineConfig } from '@playwright/test';

import { GLAZE_DEV_SERVER_URL } from './e2e/harness';

export default defineConfig({
    testDir: './e2e',
    testMatch: '*.e2e.ts',
    fullyParallel: true,
    use: {
        baseURL: GLAZE_DEV_SERVER_URL,
        headless: true,
        launchOptions: {
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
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
