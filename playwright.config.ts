import { PlaywrightTestConfig, devices } from '@playwright/test'

const config: PlaywrightTestConfig = {
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['json', { outputFile: 'playwright-report.json' }]] : 'list',
  testDir: './test',
  use: {
    trace: 'on-first-retry',
    baseURL: 'http://localhost:3100',
  },
  timeout: 10_000,
  webServer: {
    command: 'npm run dev -- -p 3100',
    url: 'http://localhost:3100',
    cwd: './test',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], headless: true },
    },
  ],
}

export default config
