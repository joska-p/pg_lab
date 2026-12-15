import { defineConfig } from '@playwright/test';

const DEV_SERVER_URL = 'http://localhost:5173/';

export default defineConfig({
    testDir: './e2e',
    testMatch: '*.e2e.ts',
    fullyParallel: false,
    workers: 1,
    timeout: 120_000,
    use: {
        baseURL: DEV_SERVER_URL,
        headless: true,
        launchOptions: {
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
    },
    webServer: {
        command: 'pnpm dev',
        url: DEV_SERVER_URL,
        reuseExistingServer: true,
        timeout: 120_000,
    },
});
