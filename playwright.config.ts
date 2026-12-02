import { defineConfig, devices } from '@playwright/test'
import { API_PORT } from './e2e/forms-env'

const port = 4173

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      // The built site with vercel.json's headers and rewrites, so every test runs under the real
      // Content Security Policy (scripts/serve-with-headers.mjs).
      command: `npm run build && node scripts/serve-with-headers.mjs --port ${port}`,
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // The forms' server (e2e/forms.spec.ts): the same build, with the api/ functions mounted.
      // It answers once the build above has written dist/.
      command: 'npx tsx e2e/api-server.ts',
      url: `http://localhost:${API_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
})
