import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const systemChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const channel = existsSync(systemChrome) ? 'chrome' : undefined

export default defineConfig({
  testDir: './e2e',
  testMatch: 'smoke.spec.ts',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  reporter: 'list',
  timeout: 20_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    ...(channel ? { channel } : {}),
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
