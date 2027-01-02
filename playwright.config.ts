import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Con otro sufijo, `bun test` no las toma.
  testMatch: '*.e2e.ts',
  timeout: 60_000,
  // Generar el audio de un proyecto tarda con varias pruebas a la vez.
  expect: { timeout: 20_000 },
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  projects: [
    { name: 'movil', use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 }, hasTouch: true } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: { command: 'bun dev', url: 'http://localhost:4321', reuseExistingServer: true },
});
