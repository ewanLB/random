const { defineConfig, devices } = require('@playwright/test');

const port = 8766;

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    trace: 'retain-on-failure',
    // Only pwa.spec.js wants one; elsewhere it would answer requests a test means to intercept.
    serviceWorkers: 'block'
  },
  webServer: {
    command: 'node tests/server.js',
    url: `http://127.0.0.1:${port}/`,
    env: { PORT: String(port) },
    reuseExistingServer: !process.env.CI
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['iPhone 13'], viewport: { width: 375, height: 740 } } }
  ]
});
