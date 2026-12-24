import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e', timeout: 90_000, workers: 2, retries: 0, reporter: 'list',
  use: { baseURL: 'http://localhost:4199', launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
  webServer: [
    { command: 'npx vite build --mode e2e --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4199 --bypass-lock', port: 4199, timeout: 120_000, reuseExistingServer: true },
    { command: 'npx vite build && npx vite preview --port 4198 --bypass-lock', port: 4198, timeout: 120_000, reuseExistingServer: true },
  ],
});
