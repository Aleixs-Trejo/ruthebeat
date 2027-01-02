import { defineConfig, devices } from '@playwright/test';

// Las capturas de la ayuda: `bun run capturas` las vuelve a generar en public/ayuda/.
export default defineConfig({
  testDir: 'capturas',
  testMatch: '*.capturas.ts',
  timeout: 300_000,
  expect: { timeout: 30_000 },
  workers: 1,
  use: {
    baseURL: 'http://localhost:4321',
    actionTimeout: 20_000,
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
    permissions: ['microphone', 'midi'],
  },
  projects: [
    { name: 'movil', use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 760 }, deviceScaleFactor: 2, hasTouch: true } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
  ],
  webServer: { command: 'bun dev', url: 'http://localhost:4321', reuseExistingServer: true },
});
